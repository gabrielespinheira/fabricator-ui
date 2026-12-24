"use client"

import {
  CitationGroup,
  CitationList,
  CitationProvider,
  Citations,
  type CitationSource,
} from "@/styles/base-fabricator/ui/citation"
import { Message, MessageContent } from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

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
]

const REPLY = `Animate only the rows that were just appended [1], and keep the disclosure's button in the tab order as the list grows [2]. Exits should run shorter than entrances, around two thirds of the time [3].`

// Stable, so the reply doesn't redraw its marks on every render.
const components = { cite: CitationGroup }

export function MessageResponseCitations() {
  return (
    <CitationProvider sources={SOURCES}>
      <div className="w-full max-w-xl py-10">
        <Message>
          <MessageContent>
            <MessageResponse components={components}>{REPLY}</MessageResponse>
            <Citations className="-ms-2 self-start" />
            <CitationList />
          </MessageContent>
        </Message>
      </div>
    </CitationProvider>
  )
}
