"use client"

import * as React from "react"

import {
  CitationGroup,
  CitationList,
  CitationProvider,
  Citations,
  type CitationSource,
} from "@/styles/base-fabricator/ui/citation"
import { Markdown } from "@/styles/base-fabricator/ui/markdown"

const SITES = [
  [
    "MDN Web Docs",
    "https://developer.mozilla.org/en-US/docs/Web/Accessibility",
  ],
  ["WAI-ARIA Authoring Practices", "https://www.w3.org/WAI/ARIA/apg/"],
  ["React Aria", "https://react-spectrum.adobe.com/react-aria/"],
  ["Base UI", "https://base-ui.com/react/overview"],
  ["Radix Primitives", "https://www.radix-ui.com/primitives"],
  ["Open UI", "https://open-ui.org/"],
  ["web.dev", "https://web.dev/learn/accessibility"],
  ["Inclusive Components", "https://inclusive-components.design/"],
  ["WebAIM", "https://webaim.org/techniques/keyboard/"],
] as const

const MANY: CitationSource[] = SITES.map(([title, url], place) => ({
  id: `source-${place + 1}`,
  title,
  url,
  snippet: "Toolbars keep one tab stop and move between items with arrow keys.",
}))

const components = { cite: CitationGroup }

function State({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col items-start gap-(--density-gap-8)">
      <h3 className="type-xs font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

export function CitationStates() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-32)">
      <State title="Grouped">
        <CitationProvider sources={MANY}>
          <Markdown size="sm" components={components}>
            {
              "Both libraries ship a roving tab index for toolbars [2][5][6][7]."
            }
          </Markdown>
        </CitationProvider>
      </State>
      <State title="Loading">
        <CitationProvider sources={[]} loading>
          <Markdown size="sm" components={components}>
            {"Base UI's menu returns focus to the trigger on close [1]."}
          </Markdown>
          <Citations className="-ms-2" />
        </CitationProvider>
      </State>
      <State title="Missing source">
        <CitationProvider sources={MANY.slice(0, 2)}>
          <Markdown size="sm" components={components}>
            {"The draft cites a page that was removed [7]."}
          </Markdown>
        </CitationProvider>
      </State>
      <State title="Many sources">
        <CitationProvider sources={MANY} defaultListOpen>
          <Citations className="-ms-2" />
          <CitationList />
        </CitationProvider>
      </State>
    </div>
  )
}
