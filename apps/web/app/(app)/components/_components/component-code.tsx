"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/styles/base-fabricator/ui/syntax-highlight"

type SourceState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; code: string }

class SourceRequestError extends Error {
  constructor(slug: string, status: number) {
    super(`The example for "${slug}" failed to load (${status}).`)
    this.name = "SourceRequestError"
  }
}

/** The docs example behind a card, fetched when its Code tab first opens. */
function useExampleSource(slug: string, attempt: number): SourceState {
  const [state, setState] = React.useState<SourceState>({ status: "loading" })

  React.useEffect(() => {
    const controller = new AbortController()
    setState({ status: "loading" })
    fetch(`/components/source/${slug}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new SourceRequestError(slug, response.status)
        setState({ status: "ready", code: await response.text() })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        console.error(error)
        setState({ status: "error" })
      })
    return () => controller.abort()
  }, [slug, attempt])

  return state
}

export function CodeView({
  code,
  filename,
}: {
  code: string
  filename: string
}) {
  return (
    <SyntaxHighlight
      code={code}
      filename={filename}
      className="size-full rounded-none bg-transparent shadow-none ring-0"
    >
      <SyntaxHighlightHeader className="border-border/40">
        <SyntaxHighlightIcon />
        <SyntaxHighlightTitle />
        <SyntaxHighlightCopy />
      </SyntaxHighlightHeader>
      <SyntaxHighlightContent
        showLineNumbers
        className="min-h-0 flex-1 overflow-auto"
      />
    </SyntaxHighlight>
  )
}

export function ExampleCode({
  slug,
  filename,
  docsHref,
}: {
  slug: string
  filename: string
  docsHref: string
}) {
  const [attempt, setAttempt] = React.useState(0)
  const source = useExampleSource(slug, attempt)

  if (source.status === "loading") {
    return (
      <div
        role="status"
        aria-label="Loading the code"
        className="flex flex-col gap-2.5 p-5"
      >
        {[72, 48, 64, 88, 40, 56, 80].map((width, index) => (
          <Skeleton
            key={index}
            className="h-3 rounded-full"
            style={{ width: `${width}%` }}
          />
        ))}
      </div>
    )
  }

  if (source.status === "error") {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-[13px] text-muted-foreground">
          The code didn&apos;t load. Try again, or read it on the docs page.
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAttempt(attempt + 1)}
          >
            Try again
          </Button>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<a href={docsHref} />}
          >
            Open docs
          </Button>
        </div>
      </div>
    )
  }

  return <CodeView code={source.code} filename={filename} />
}
