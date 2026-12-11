"use client"

import * as React from "react"
import { parseAsStringLiteral, useQueryState } from "nuqs"

import {
  DOCS_BASE_LABELS,
  DOCS_BASES,
  DOCS_PLATFORM_LABELS,
  DOCS_PLATFORMS,
  DOCS_VARIANTS_ID,
  DOCS_VARIANTS_SCRIPT,
  PLATFORM_PARAM,
  resolveDocsPlatform,
  type DocsBase,
  type DocsPlatform,
} from "@/lib/component-page"
import { useDocsBase } from "@/hooks/use-docs-base"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const subscribeToNothing = () => () => {}

/**
 * Sets the shown platform from ?platform= before paint on a page's first
 * load. React never runs a script it renders on the client, and warns, so the
 * script is in the server HTML only; after a client navigation
 * DocsPlatformOptions sets the platform instead.
 */
export function DocsVariantsScript() {
  const isServerHtml = React.useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true
  )
  if (!isServerHtml) return null
  return <script dangerouslySetInnerHTML={{ __html: DOCS_VARIANTS_SCRIPT }} />
}

const platformParser = parseAsStringLiteral(DOCS_PLATFORMS).withOptions({
  history: "replace",
  scroll: false,
})

function getNote(platforms: DocsPlatform[], missing: DocsPlatform | null) {
  const absent = DOCS_PLATFORMS.find(
    (platform) => !platforms.includes(platform)
  )
  if (!absent) return null
  const note = `Not on ${DOCS_PLATFORM_LABELS[absent]} yet.`
  return missing
    ? `${note} Showing ${DOCS_PLATFORM_LABELS[platforms[0]]}.`
    : note
}

function PlatformToggle({
  platforms,
  platform,
  onPlatformChange,
}: {
  platforms: DocsPlatform[]
  platform: DocsPlatform
  onPlatformChange?: (platform: DocsPlatform) => void
}) {
  return (
    <ToggleGroup
      aria-label="Platform"
      variant="outline"
      size="sm"
      value={[platform]}
      onValueChange={(value) => {
        const next = DOCS_PLATFORMS.find((option) => option === value[0])
        if (next) onPlatformChange?.(next)
      }}
    >
      {DOCS_PLATFORMS.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          disabled={!platforms.includes(option)}
        >
          {DOCS_PLATFORM_LABELS[option]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function BaseToggle({
  base,
  onBaseChange,
}: {
  base: DocsBase
  onBaseChange?: (base: DocsBase) => void
}) {
  return (
    <ToggleGroup
      aria-label="Base"
      variant="outline"
      size="sm"
      value={[base]}
      onValueChange={(value) => {
        const next = DOCS_BASES.find((option) => option === value[0])
        if (next) onBaseChange?.(next)
      }}
    >
      {DOCS_BASES.map((option) => (
        <ToggleGroupItem key={option} value={option}>
          {DOCS_BASE_LABELS[option]}
          {option === "ui-sdk" && (
            <span className="text-[11px] text-muted-foreground">Beta</span>
          )}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** Picks the base the React previews render on, through ?base=. */
function DocsBaseOptions() {
  const [base, setBase] = useDocsBase()
  return <BaseToggle base={base} onBaseChange={(next) => void setBase(next)} />
}

/**
 * Picks a component page's platform through ?platform=. The page's halves
 * are both in the HTML; this sets which one shows, before paint.
 */
export function DocsPlatformOptions({
  platforms,
}: {
  platforms: DocsPlatform[]
}) {
  const [requested, setRequested] = useQueryState(
    PLATFORM_PARAM,
    platformParser
  )
  const { platform, missing } = resolveDocsPlatform(requested, platforms)
  const note = getNote(platforms, missing)

  React.useLayoutEffect(() => {
    const variants = document.getElementById(DOCS_VARIANTS_ID)
    if (variants) variants.dataset.docsPlatform = platform
  }, [platform])

  return (
    <div className="flex flex-wrap items-center gap-3">
      <PlatformToggle
        platforms={platforms}
        platform={platform}
        onPlatformChange={(next) => {
          // The first platform is the page's default and leaves the URL bare.
          void setRequested(next === platforms[0] ? null : next)
        }}
      />
      {platform === "react" && <DocsBaseOptions />}
      {note && <p className="text-[13px] text-muted-foreground">{note}</p>}
    </div>
  )
}

/** The options as the static HTML has them, until the URL is read. */
export function DocsPlatformOptionsFallback({
  platforms,
}: {
  platforms: DocsPlatform[]
}) {
  const note = getNote(platforms, null)
  return (
    <div className="flex flex-wrap items-center gap-3">
      <PlatformToggle platforms={platforms} platform={platforms[0]} />
      {platforms[0] === "react" && <BaseToggle base="base" />}
      {note && <p className="text-[13px] text-muted-foreground">{note}</p>}
    </div>
  )
}
