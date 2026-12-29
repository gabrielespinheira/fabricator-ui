"use client"

import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"

const EXAMPLES = {
  "thread-actions": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/thread-actions").then(
        (m) => m.ThreadActions
      ),
    { ssr: false }
  ),
  "thread-activity": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/thread-activity").then(
        (m) => m.ThreadActivity
      ),
    { ssr: false }
  ),
  "thread-requests": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/thread-requests").then(
        (m) => m.ThreadRequests
      ),
    { ssr: false }
  ),
  "thread-tools": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/thread-tools").then(
        (m) => m.ThreadTools
      ),
    { ssr: false }
  ),
  "thread-days": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/thread-days").then(
        (m) => m.ThreadDays
      ),
    { ssr: false }
  ),
  "chain-of-thought-results": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/chain-of-thought-results").then(
        (m) => m.ChainOfThoughtResults
      ),
    { ssr: false }
  ),
  "chain-of-thought-faces": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/chain-of-thought-faces").then(
        (m) => m.ChainOfThoughtFaces
      ),
    { ssr: false }
  ),
  "markdown-code": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/markdown-code").then(
        (m) => m.MarkdownCode
      ),
    { ssr: false }
  ),
  "markdown-document": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/markdown-document").then(
        (m) => m.MarkdownDocument
      ),
    { ssr: false }
  ),
  "chat-input-accept": dynamic(
    () =>
      import("@/examples/__styles__/base-fabricator/chat-input-accept").then(
        (m) => m.ChatInputAccept
      ),
    { ssr: false }
  ),
}

export function Lab() {
  const name = useSearchParams().get("name") as keyof typeof EXAMPLES
  const Example = EXAMPLES[name]
  return (
    <main className="flex min-h-dvh justify-center bg-background p-4 sm:p-8">
      <h1 className="sr-only">{name}</h1>
      {Example ? <Example /> : null}
    </main>
  )
}
