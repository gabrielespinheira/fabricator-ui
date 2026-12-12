"use client"

import * as React from "react"
import { parseAsStringLiteral, useQueryState } from "nuqs"

import {
  DOCS_PLATFORM_LABELS,
  DOCS_PLATFORMS,
  DOCS_VARIANTS_ID,
  DOCS_VARIANTS_SCRIPT,
  PLATFORM_PARAM,
  resolveDocsPlatform,
  type DocsPlatform,
} from "@/lib/component-page"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"

const subscribeToNothing = () => () => {}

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

type PlatformContent = {
  platforms: DocsPlatform[]
  reactContent?: React.ReactNode
  nativeContent?: React.ReactNode
}

function PlatformTabs({
  platforms,
  reactContent,
  nativeContent,
  requested,
  onChange,
}: PlatformContent & {
  requested: DocsPlatform | null
  onChange?: (platform: DocsPlatform | null) => void
}) {
  const { platform, missing } = resolveDocsPlatform(requested, platforms)
  const note = getNote(platforms, missing)
  // The static page cannot read the query. Until hydration, the inline
  // script and CSS choose the visible panel. Then Base UI owns visibility.
  const isServerHtml = React.useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true
  )

  return (
    <Tabs
      id={DOCS_VARIANTS_ID}
      data-platforms={platforms.join(" ")}
      data-docs-platform={isServerHtml ? platforms[0] : platform}
      suppressHydrationWarning
      className="-mt-2 w-full flex-1 gap-6"
      value={platform}
      onValueChange={(value) => {
        const next = platforms.find((option) => option === value)
        if (next) onChange?.(next === platforms[0] ? null : next)
      }}
    >
      {isServerHtml && (
        <script dangerouslySetInnerHTML={{ __html: DOCS_VARIANTS_SCRIPT }} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <TabsList aria-label="Platform">
          {DOCS_PLATFORMS.map((option) => (
            <TabsTrigger
              key={option}
              value={option}
              disabled={!platforms.includes(option)}
            >
              {DOCS_PLATFORM_LABELS[option]}
            </TabsTrigger>
          ))}
        </TabsList>
        {note && <p className="text-[13px] text-muted-foreground">{note}</p>}
      </div>
      {platforms.map((option) => (
        <TabsContent
          keepMounted
          key={option}
          value={option}
          data-platform-block={option}
          className="w-full"
          {...(isServerHtml && {
            hidden: false,
            className:
              option === "react"
                ? "in-data-[docs-platform=react-native]:hidden"
                : "in-data-[docs-platform=react]:hidden",
          })}
        >
          <div className="typeset w-full *:data-[slot=alert]:first:mt-0">
            {option === "react" ? reactContent : nativeContent}
          </div>
        </TabsContent>
      ))}
    </Tabs>
  )
}

export function DocsPlatformOptions(props: PlatformContent) {
  const [requested, setRequested] = useQueryState(
    PLATFORM_PARAM,
    platformParser
  )
  return (
    <PlatformTabs
      {...props}
      requested={requested}
      onChange={(next) => void setRequested(next)}
    />
  )
}

export function DocsPlatformOptionsFallback(props: PlatformContent) {
  return <PlatformTabs {...props} requested={null} />
}
