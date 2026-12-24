"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/styles/base-fabricator/ui/syntax-highlight"

export type SourceState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; code: string }

class SourceRequestError extends Error {
  constructor(slug: string, status: number) {
    super(`The example for "${slug}" failed to load (${status}).`)
    this.name = "SourceRequestError"
  }
}

// One request per example for the page's life: a card's hover starts it, the
// dialog reads it, and reopening a component shows its code at once.
const sources = new Map<string, Promise<string>>()

function requestSource(slug: string) {
  const cached = sources.get(slug)
  if (cached) return cached
  const request = fetch(`/components/source/${slug}`).then(async (response) => {
    if (!response.ok) throw new SourceRequestError(slug, response.status)
    return response.text()
  })
  // A failed request is forgotten, so trying again requests it again.
  request.catch(() => sources.delete(slug))
  sources.set(slug, request)
  return request
}

/** Starts loading an example's code before its dialog asks for it. */
export function prefetchExampleSource(slug: string) {
  requestSource(slug).catch(() => {})
}

/** The docs example or showcase behind a component, as the CLI writes it. */
export function useExampleSource(
  slug: string,
  isEnabled: boolean
): SourceState & { retry: () => void } {
  const [attempt, setAttempt] = React.useState(0)
  const [state, setState] = React.useState<SourceState>({ status: "loading" })

  React.useEffect(() => {
    if (!isEnabled) return
    let isCurrent = true
    setState({ status: "loading" })
    requestSource(slug)
      .then((code) => {
        if (isCurrent) setState({ status: "ready", code })
      })
      .catch((error: unknown) => {
        if (!isCurrent) return
        console.error(error)
        setState({ status: "error" })
      })
    return () => {
      isCurrent = false
    }
  }, [slug, isEnabled, attempt])

  const retry = React.useCallback(() => setAttempt((count) => count + 1), [])
  return { ...state, retry }
}

/**
 * Code on the stage: no header of its own (the stage's bar holds the copy
 * button), its gutter on the stage's inset, scrolling under the bar.
 */
export function CodeView({ code }: { code: string }) {
  return (
    <SyntaxHighlight
      code={code}
      language="tsx"
      className="size-full rounded-none bg-transparent shadow-none ring-0"
    >
      <SyntaxHighlightContent
        showLineNumbers
        aria-label="Example code"
        className="min-h-0 flex-1 overflow-auto pt-16 pb-6 [&_[data-slot=syntax-highlight-line]]:ps-5 [&_[data-slot=syntax-highlight-line]]:pe-6"
      />
    </SyntaxHighlight>
  )
}

/**
 * The code's box while it loads: one quiet block, shown only once the wait
 * passes 300ms (DESIGN.md, Loading).
 */
export function CodeLoading() {
  return (
    <div
      role="status"
      aria-label="Loading the code"
      aria-busy="true"
      className="flex size-full p-5 pt-16"
    >
      <Skeleton className="size-full animate-in rounded-xl delay-300 duration-300 fade-in-0 fill-mode-both" />
    </div>
  )
}

export function CodeError({
  docsHref,
  onRetry,
}: {
  docsHref: string
  onRetry: () => void
}) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-[13px] text-muted-foreground">
        The code didn&apos;t load. Try again, or read it on the docs page.
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<a href={docsHref} />}
        >
          Open the docs
        </Button>
      </div>
    </div>
  )
}
