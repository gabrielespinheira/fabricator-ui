import * as React from "react"
import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { cn } from "cn"
import { Image, Linking, Pressable, View } from "react-native"

import {
  type CitationSource,
  getCitationGroup,
  getSourceInitial,
  getSourceSite,
} from "@/registry/fabricator/shared/lib/citation-model"
import { Button } from "@/registry/native/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Citation, as the website's. A phone has no hover, so pressing a mark opens
// its preview in a popover; Open in the preview goes to the source. The
// preview takes its sources as props, since the popover draws in a portal.

/** Rows the list shows before "Show N more". */
const VISIBLE_SOURCES = 5

class CitationContextError extends Error {
  constructor(part: string) {
    super(`${part} must be inside CitationProvider.`)
    this.name = "CitationContextError"
  }
}

type CitationContextValue = {
  sources: readonly CitationSource[]
  isLoading: boolean
  isListOpen: boolean
  setListOpen: (isOpen: boolean) => void
}

const CitationContext = React.createContext<CitationContextValue | null>(null)

function useCitations(part: string) {
  const context = React.use(CitationContext)
  if (!context) throw new CitationContextError(part)
  return context
}

/** Gives marks, the trigger and the list their sources. */
function CitationProvider({
  sources,
  loading = false,
  defaultListOpen = false,
  children,
}: {
  /** In citation order: mark 1 is the first. */
  sources: readonly CitationSource[]
  /** Marks have arrived before their sources. */
  loading?: boolean
  /** Shows the source list from the start. */
  defaultListOpen?: boolean
  children: React.ReactNode
}) {
  const [isListOpen, setListOpen] = React.useState(defaultListOpen)
  const value = React.useMemo(
    () => ({ sources, isLoading: loading, isListOpen, setListOpen }),
    [sources, loading, isListOpen]
  )
  return <CitationContext value={value}>{children}</CitationContext>
}

/** A source's icon: its favicon when the app passes one, else a letter tile. */
function CitationFavicon({
  source,
  className,
}: {
  source: CitationSource
  className?: string
}) {
  const [hasFailed, setFailed] = React.useState(false)
  if (source.url === undefined) {
    return (
      <View
        aria-hidden
        importantForAccessibility="no"
        className={cn("cn-citation-favicon-file", className)}
      >
        <FileTypeIcon name={source.title} kind="file" size={16} />
      </View>
    )
  }
  if (source.faviconUrl && !hasFailed) {
    return (
      <Image
        source={{ uri: source.faviconUrl }}
        accessibilityIgnoresInvertColors
        data-slot="citation-favicon"
        className={cn("cn-citation-favicon", className)}
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <View
      aria-hidden
      importantForAccessibility="no"
      data-slot="citation-favicon"
      className={cn(
        "cn-citation-favicon cn-citation-favicon-letter",
        className
      )}
    >
      <Text className="cn-citation-favicon-text">
        {getSourceInitial(source)}
      </Text>
    </View>
  )
}

function getMarkLabel(indexes: readonly number[], source?: CitationSource) {
  if (indexes.length > 1) {
    return `Sources ${indexes.slice(0, -1).join(", ")} and ${indexes.at(-1)}`
  }
  if (!source) return `Source ${indexes[0]}, unavailable`
  return `Source ${indexes[0]}: ${source.title}`
}

/** What a mark previews: one source, or a run of them with arrows between. */
function CitationPreview({
  indexes,
  sources,
  isLoading,
}: {
  indexes: readonly number[]
  sources: readonly CitationSource[]
  isLoading: boolean
}) {
  const [page, setPage] = React.useState(0)
  const source = sources[(indexes[page] ?? 0) - 1]
  const site = source ? getSourceSite(source) : undefined
  const url = source?.url

  return (
    <View data-slot="citation-preview" className="cn-citation-preview-body">
      {indexes.length > 1 && (
        <View className="cn-citation-preview-pager">
          <Text className="cn-citation-preview-count">
            {page + 1} of {indexes.length}
          </Text>
          <Button
            variant="ghost"
            size="icon-xs"
            accessibilityLabel="Previous source"
            className="cn-citation-preview-page"
            disabled={page === 0}
            onPress={() => setPage(page - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            accessibilityLabel="Next source"
            className="cn-citation-preview-page"
            disabled={page === indexes.length - 1}
            onPress={() => setPage(page + 1)}
          >
            <ChevronRightIcon />
          </Button>
        </View>
      )}
      {source ? (
        <>
          <View className="cn-citation-preview-site">
            <CitationFavicon source={source} />
            <Text numberOfLines={1} className="cn-citation-preview-site-name">
              {site ?? source.title}
            </Text>
          </View>
          <Text numberOfLines={2} className="cn-citation-preview-title">
            {source.title}
          </Text>
          {source.snippet && (
            <Text numberOfLines={3} className="cn-citation-preview-snippet">
              {source.snippet}
            </Text>
          )}
          {url && (
            <Button
              variant="outline"
              size="xs"
              className="cn-citation-preview-open"
              onPress={() => void Linking.openURL(url)}
            >
              <Text>Open</Text>
              <ArrowUpRightIcon />
            </Button>
          )}
        </>
      ) : isLoading ? (
        <View
          aria-busy
          accessibilityLabel="Loading source"
          className="cn-citation-preview-loading"
        >
          <Skeleton className="cn-citation-preview-skeleton-site" />
          <Skeleton className="cn-citation-preview-skeleton-title" />
          <Skeleton className="cn-citation-preview-skeleton-snippet" />
          <Skeleton className="cn-citation-preview-skeleton-open" />
        </View>
      ) : (
        <>
          <Text className="cn-citation-preview-title">Source unavailable</Text>
          <Text className="cn-citation-preview-snippet">
            The reply cited it, but it isn&apos;t in this conversation.
          </Text>
        </>
      )}
    </View>
  )
}

function CitationMark({
  indexes,
  label,
  state,
  isFolded,
  children,
}: {
  indexes: readonly number[]
  label: string
  state: "ready" | "loading" | "missing"
  isFolded?: boolean
  children: React.ReactNode
}) {
  const { sources, isLoading } = useCitations("Citation")
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Pressable
          role="link"
          accessibilityLabel={label}
          data-slot="citation"
          data-state={state}
          data-folded={isFolded === true}
          className="cn-citation"
        >
          <Text className="cn-citation-text">{children}</Text>
        </Pressable>
      </PopoverTrigger>
      <PopoverContent side="top" className="cn-citation-preview">
        <CitationPreview
          indexes={indexes}
          sources={sources}
          isLoading={isLoading}
        />
      </PopoverContent>
    </Popover>
  )
}

/** One mark: its number in a tinted pill, previewing the source on press. */
function Citation({ index }: { index: number }) {
  const { sources, isLoading } = useCitations("Citation")
  const source = sources[index - 1]
  return (
    <CitationMark
      indexes={[index]}
      label={
        isLoading && !source
          ? `Source ${index}, loading`
          : getMarkLabel([index], source)
      }
      state={source ? "ready" : isLoading ? "loading" : "missing"}
    >
      {index}
    </CitationMark>
  )
}

/**
 * Marks in a row. One or two show as they are; three or more fold into the
 * first and "+N", one mark whose preview pages through them all.
 */
function CitationGroup({ indexes }: { indexes: number[] }) {
  const { sources, isLoading } = useCitations("CitationGroup")
  const { shown, hidden } = getCitationGroup(indexes)
  if (hidden.length === 0) {
    return (
      <Text data-slot="citation-group" className="cn-citation-group">
        {shown.map((index, place) => (
          <Citation key={`${place}-${index}`} index={index} />
        ))}
      </Text>
    )
  }
  const first = indexes[0]!
  return (
    <Text data-slot="citation-group" className="cn-citation-group">
      <CitationMark
        indexes={indexes}
        label={getMarkLabel(indexes)}
        state={sources[first - 1] ? "ready" : isLoading ? "loading" : "missing"}
        isFolded
      >
        {`${first} +${hidden.length}`}
      </CitationMark>
    </Text>
  )
}

/** Under the reply: a favicon stack and "4 sources", opening the list. */
function Citations({ className }: { className?: string }) {
  const { sources, isLoading, isListOpen, setListOpen } =
    useCitations("Citations")
  if (isLoading && sources.length === 0) {
    return (
      // The button it turns into, so the row under it stays where it is.
      <Button
        variant="ghost"
        size="sm"
        disabled
        role="status"
        data-slot="citations"
        className={cn("cn-citations disabled:opacity-100", className)}
      >
        <View className="cn-citations-stack">
          <Skeleton className="cn-citations-skeleton" />
          <Skeleton className="cn-citations-skeleton" />
        </View>
        <Text className="cn-citations-label">Finding sources</Text>
      </Button>
    )
  }
  if (sources.length === 0) return null
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-expanded={isListOpen}
      data-slot="citations"
      className={cn("cn-citations", className)}
      onPress={() => setListOpen(!isListOpen)}
    >
      <View className="cn-citations-stack">
        {sources.slice(0, 3).map((source) => (
          <CitationFavicon
            key={source.id}
            source={source}
            className="cn-citations-favicon"
          />
        ))}
      </View>
      <Text>
        {sources.length} {sources.length === 1 ? "source" : "sources"}
      </Text>
    </Button>
  )
}

/** The numbered sources, shown while the trigger is open. */
function CitationList({ className }: { className?: string }) {
  const { sources, isListOpen } = useCitations("CitationList")
  const [isExpanded, setExpanded] = React.useState(false)
  if (!isListOpen || sources.length === 0) return null
  const visible = isExpanded ? sources : sources.slice(0, VISIBLE_SOURCES)
  const hiddenCount = sources.length - visible.length
  return (
    <View data-slot="citation-list" className="cn-citation-list-wrap">
      <View
        role="list"
        aria-label="Sources"
        className={cn("cn-citation-list", className)}
      >
        {visible.map((source, place) => {
          const site = getSourceSite(source)
          const url = source.url
          return (
            <Pressable
              key={source.id}
              role={url ? "link" : undefined}
              disabled={!url}
              data-slot="citation-list-item"
              className="cn-citation-list-item cn-citation-list-link"
              onPress={url ? () => void Linking.openURL(url) : undefined}
            >
              <Text className="cn-citation-list-index">{place + 1}</Text>
              <CitationFavicon source={source} />
              <Text numberOfLines={1} className="cn-citation-list-title">
                {source.title}
              </Text>
              {site && (
                <Text numberOfLines={1} className="cn-citation-list-site">
                  {site}
                </Text>
              )}
            </Pressable>
          )
        })}
      </View>
      {hiddenCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="cn-citation-list-more"
          onPress={() => setExpanded(true)}
        >
          <TextStyle className="cn-citation-list-more-text">
            <Text>Show {hiddenCount} more</Text>
          </TextStyle>
        </Button>
      )}
    </View>
  )
}

export {
  Citation,
  CitationContextError,
  CitationFavicon,
  CitationGroup,
  CitationList,
  CitationPreview,
  CitationProvider,
  Citations,
  type CitationSource,
}
