"use client"

// Citation: where a reply's claims come from. A small numbered mark sits in
// the line, tinted rather than blue link text; hovering or focusing it
// previews the source, and pressing it opens the source list with its row
// lit. Three or more marks in a row fold into "2 +2", whose preview pages
// through them. Under the reply, a quiet button with a favicon stack opens
// the numbered list. Markdown turns `[^1]`, `[1]` and `【1】` into marks
// through `components.cite`.
import * as React from "react"
import { FileTypeIcon } from "@fabricator-ui/icons/files"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import {
  type CitationSource,
  getCitationGroup,
  getSourceInitial,
  getSourceSite,
} from "@/registry/bases/__base__/lib/citation-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { CitationHoverCard } from "@/registry/bases/__base__/ui/citation-hover-card"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The mark and its card are drawn by the base's hover card, so their
// classes travel as strings. One cva() each, where the build reaches the
// placeholder.
const citationClassName = cva("cn-citation")
const citationPreviewClassName = cva("cn-citation-preview")

/** How long a row stays lit after its mark is pressed. */
const ACTIVE_ROW_MS = 1500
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
  listId: string
  isListOpen: boolean
  setListOpen: (isOpen: boolean) => void
  /** The row its mark lit, counting from 1. */
  activeIndex: number | null
  /** Opens the list and lights the row for a mark. */
  select: (index: number) => void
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
  const listId = React.useId()
  const [isListOpen, setListOpen] = React.useState(defaultListOpen)
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (activeIndex === null) return
    const timeout = window.setTimeout(() => setActiveIndex(null), ACTIVE_ROW_MS)
    return () => window.clearTimeout(timeout)
  }, [activeIndex])

  const select = React.useCallback((index: number) => {
    setListOpen(true)
    setActiveIndex(index)
  }, [])

  const value = React.useMemo(
    () => ({
      sources,
      isLoading: loading,
      listId,
      isListOpen,
      setListOpen,
      activeIndex,
      select,
    }),
    [sources, loading, listId, isListOpen, activeIndex, select]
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
      <FileTypeIcon
        name={source.title}
        kind="file"
        aria-hidden
        className={cn("cn-citation-favicon-file", className)}
      />
    )
  }
  if (source.faviconUrl && !hasFailed) {
    return (
      <img
        src={source.faviconUrl}
        alt=""
        loading="lazy"
        decoding="async"
        data-slot="citation-favicon"
        className={cn("cn-citation-favicon", className)}
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      data-slot="citation-favicon"
      className={cn(
        "cn-citation-favicon cn-citation-favicon-letter",
        className
      )}
    >
      {getSourceInitial(source)}
    </span>
  )
}

function getMarkLabel(index: number, source?: CitationSource) {
  if (!source) return `Source ${index}, unavailable`
  return `Source ${index}: ${source.title}`
}

/**
 * What a mark previews: one source, or a run of them with arrows between.
 * A mark whose source isn't in the list says so.
 */
function CitationPreview({ indexes }: { indexes: readonly number[] }) {
  const { sources, isLoading } = useCitations("CitationPreview")
  const [page, setPage] = React.useState(0)
  const index = indexes[page]
  const source = index === undefined ? undefined : sources[index - 1]
  const site = source ? getSourceSite(source) : undefined

  return (
    <div data-slot="citation-preview" className="cn-citation-preview-body">
      {indexes.length > 1 && (
        <div className="cn-citation-preview-pager">
          <span className="cn-citation-preview-count">
            {page + 1} of {indexes.length}
          </span>
          <button
            type="button"
            aria-label="Previous source"
            disabled={page === 0}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-xs" }),
              "cn-citation-preview-page"
            )}
            onClick={() => setPage(page - 1)}
          >
            <IconPlaceholder
              lucide="ChevronLeftIcon"
              tabler="IconChevronLeft"
              hugeicons="ArrowLeft01Icon"
              phosphor="CaretLeftIcon"
              remixicon="RiArrowLeftSLine"
              className="rtl:-scale-x-100"
            />
          </button>
          <button
            type="button"
            aria-label="Next source"
            disabled={page === indexes.length - 1}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-xs" }),
              "cn-citation-preview-page"
            )}
            onClick={() => setPage(page + 1)}
          >
            <IconPlaceholder
              lucide="ChevronRightIcon"
              tabler="IconChevronRight"
              hugeicons="ArrowRight01Icon"
              phosphor="CaretRightIcon"
              remixicon="RiArrowRightSLine"
              className="rtl:-scale-x-100"
            />
          </button>
        </div>
      )}
      {source ? (
        <>
          <div className="cn-citation-preview-site">
            <CitationFavicon source={source} />
            <span className="cn-citation-preview-site-name">
              {site ?? source.title}
            </span>
          </div>
          <p className="cn-citation-preview-title">{source.title}</p>
          {source.snippet && (
            <p className="cn-citation-preview-snippet">{source.snippet}</p>
          )}
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "cn-citation-preview-open"
              )}
            >
              Open
              <IconPlaceholder
                lucide="ArrowUpRightIcon"
                tabler="IconArrowUpRight"
                hugeicons="ArrowUpRight01Icon"
                phosphor="ArrowUpRightIcon"
                remixicon="RiArrowRightUpLine"
                aria-hidden="true"
              />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </>
      ) : isLoading ? (
        <div className="cn-citation-preview-loading" aria-busy="true">
          <Skeleton className="cn-citation-preview-skeleton-site" />
          <Skeleton className="cn-citation-preview-skeleton-title" />
          <Skeleton className="cn-citation-preview-skeleton-snippet" />
          <Skeleton className="cn-citation-preview-skeleton-open" />
          <span className="sr-only">Loading source</span>
        </div>
      ) : (
        <>
          <p className="cn-citation-preview-title">Source unavailable</p>
          <p className="cn-citation-preview-snippet">
            The reply cited it, but it isn&apos;t in this conversation.
          </p>
        </>
      )}
    </div>
  )
}

/** One mark: its number in a tinted pill, previewing the source. */
function Citation({ index }: { index: number }) {
  const { sources, isLoading, listId, select } = useCitations("Citation")
  const source = sources[index - 1]
  return (
    <CitationHoverCard
      mark={{
        label:
          isLoading && !source
            ? `Source ${index}, loading`
            : getMarkLabel(index, source),
        href: `#${listId}-${index}`,
        className: citationClassName(),
        data: {
          "data-state": source ? "ready" : isLoading ? "loading" : "missing",
        },
        onSelect: () => select(index),
        children: index,
      }}
      previewClassName={citationPreviewClassName()}
    >
      <CitationPreview indexes={[index]} />
    </CitationHoverCard>
  )
}

/**
 * Marks in a row. One or two show as they are; three or more fold into the
 * first and "+N", one mark whose preview pages through them all.
 */
function CitationGroup({ indexes }: { indexes: number[] }) {
  const { sources, isLoading, listId, select } = useCitations("CitationGroup")
  const { shown, hidden } = getCitationGroup(indexes)
  const [first] = shown
  if (hidden.length === 0 || first === undefined) {
    return (
      <span data-slot="citation-group" className="cn-citation-group">
        {shown.map((index, place) => (
          <Citation key={`${place}-${index}`} index={index} />
        ))}
      </span>
    )
  }
  return (
    <span data-slot="citation-group" className="cn-citation-group">
      <CitationHoverCard
        mark={{
          href: `#${listId}-${first}`,
          className: citationClassName(),
          data: {
            "data-state": sources[first - 1]
              ? "ready"
              : isLoading
                ? "loading"
                : "missing",
            "data-folded": true,
          },
          onSelect: () => select(first),
          // Named by its content, "Sources 2, 5, 6 and 7", with "+3" left
          // out, so the name holds what's visible.
          children: (
            <>
              <span className="sr-only">Sources </span>
              {first}
              <span aria-hidden="true">+{hidden.length}</span>
              <span className="sr-only">
                , {hidden.slice(0, -1).join(", ")}
                {hidden.length > 1 ? " and " : ""}
                {hidden.at(-1)}
              </span>
            </>
          ),
        }}
        previewClassName={citationPreviewClassName()}
      >
        <CitationPreview indexes={indexes} />
      </CitationHoverCard>
    </span>
  )
}

/** Under the reply: a favicon stack and "4 sources", opening the list. */
function Citations({ className, ...props }: React.ComponentProps<"button">) {
  const { sources, isLoading, listId, isListOpen, setListOpen } =
    useCitations("Citations")
  if (isLoading && sources.length === 0) {
    return (
      // The button it turns into, so the row under it stays where it is.
      <div
        role="status"
        data-slot="citations"
        data-state="loading"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "cn-citations pointer-events-none",
          className
        )}
      >
        <span className="cn-citations-stack" aria-hidden="true">
          <Skeleton className="cn-citations-skeleton" />
          <Skeleton className="cn-citations-skeleton" />
        </span>
        <span className="cn-citations-label">Finding sources</span>
      </div>
    )
  }
  if (sources.length === 0) return null
  return (
    <button
      type="button"
      aria-expanded={isListOpen}
      aria-controls={listId}
      data-slot="citations"
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "cn-citations",
        className
      )}
      onClick={() => setListOpen(!isListOpen)}
      {...props}
    >
      <span className="cn-citations-stack" aria-hidden="true">
        {sources.slice(0, 3).map((source) => (
          <CitationFavicon
            key={source.id}
            source={source}
            className="cn-citations-favicon"
          />
        ))}
      </span>
      <span className="cn-citations-label">
        {sources.length} {sources.length === 1 ? "source" : "sources"}
      </span>
    </button>
  )
}

function CitationListRow({
  source,
  index,
  isActive,
}: {
  source: CitationSource
  index: number
  isActive: boolean
}) {
  const { listId } = useCitations("CitationList")
  const rowRef = React.useRef<HTMLLIElement>(null)
  const site = getSourceSite(source)

  React.useEffect(() => {
    if (!isActive) return
    const row = rowRef.current
    row?.scrollIntoView({ block: "nearest", behavior: getScrollBehavior(row) })
  }, [isActive])

  const content = (
    <>
      <span className="cn-citation-list-index">{index}</span>
      <CitationFavicon source={source} />
      <span className="cn-citation-list-title">{source.title}</span>
      {site && <span className="cn-citation-list-site">{site}</span>}
    </>
  )

  return (
    <li
      ref={rowRef}
      id={`${listId}-${index}`}
      data-slot="citation-list-item"
      data-active={isActive || undefined}
      className="cn-citation-list-item"
    >
      {source.url ? (
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="cn-citation-list-link"
        >
          {content}
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <span className="cn-citation-list-link">{content}</span>
      )}
    </li>
  )
}

/** The numbered sources, shown while the trigger is open. */
function CitationList({ className, ...props }: React.ComponentProps<"ol">) {
  const { sources, listId, isListOpen, activeIndex } =
    useCitations("CitationList")
  const [isExpanded, setExpanded] = React.useState(false)
  if (!isListOpen || sources.length === 0) return null
  // A lit row past the fifth shows the rest.
  const isShowingAll =
    isExpanded || (activeIndex !== null && activeIndex > VISIBLE_SOURCES)
  const visible = isShowingAll ? sources : sources.slice(0, VISIBLE_SOURCES)
  const hiddenCount = sources.length - visible.length
  return (
    <div data-slot="citation-list" className="cn-citation-list-wrap">
      <ol
        id={listId}
        aria-label="Sources"
        className={cn("cn-citation-list", className)}
        {...props}
      >
        {visible.map((source, place) => (
          <CitationListRow
            key={source.id}
            source={source}
            index={place + 1}
            isActive={activeIndex === place + 1}
          />
        ))}
      </ol>
      {hiddenCount > 0 && (
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "cn-citation-list-more"
          )}
          onClick={() => setExpanded(true)}
        >
          Show {hiddenCount} more
        </button>
      )}
    </div>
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
