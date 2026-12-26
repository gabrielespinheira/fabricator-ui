"use client"

import {
  CitationGroup,
  CitationList,
  CitationProvider,
  Citations,
  type CitationSource,
} from "@/styles/base-fabricator/ui/citation"
import { Markdown } from "@/styles/base-fabricator/ui/markdown"

const SOURCES: CitationSource[] = [
  {
    id: "mdn",
    title: "Animating list insertions with the View Transition API",
    url: "https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API",
    snippet:
      "Give each new item a view-transition-name and only the inserted nodes animate; the rest keep their place.",
  },
  {
    id: "apg",
    title: "Disclosure (Show/Hide) Pattern",
    url: "https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/",
    snippet:
      "A disclosure is a button that controls the visibility of a section of content.",
  },
  {
    id: "hig",
    title: "Motion: duration and easing",
    url: "https://developer.apple.com/design/human-interface-guidelines/motion",
    snippet:
      "Make exits a little quicker than entrances, so the interface feels responsive.",
  },
  {
    id: "guide",
    title: "motion-guidelines.pdf",
    page: 12,
    snippet: "Exits run at about two thirds of the entrance's duration.",
  },
]

const REPLY = `Animate only the rows that were just appended [1] and keep the disclosure's button in the tab order as the list grows [2]. Exits should run shorter than entrances, around two thirds of the time [3][4].`

// Stable, so Markdown doesn't redraw its marks on every render.
const components = { cite: CitationGroup }

export function CitationDemo() {
  return (
    <CitationProvider sources={SOURCES}>
      <div className="flex w-full max-w-md flex-col items-start gap-(--density-gap-8)">
        <Markdown size="sm" components={components}>
          {REPLY}
        </Markdown>
        <Citations className="-ms-2" />
        <CitationList />
      </div>
    </CitationProvider>
  )
}
