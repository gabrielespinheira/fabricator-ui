import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  CitationGroup,
  CitationList,
  CitationProvider,
  Citations,
  type CitationSource,
} from "@/registry/native/ui/citation"
import { Markdown } from "@/registry/native/ui/markdown"

const sources: CitationSource[] = [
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

const reply = `Animate only the rows that were just appended [1] and keep the disclosure's button in the tab order as the list grows [2]. Exits should run shorter than entrances [3][4].`

const components = { cite: CitationGroup }

function CitationExample() {
  return (
    <ExampleWrapper>
      <Example title="Default">
        <CitationProvider sources={sources} defaultListOpen>
          <View className="gap-2 self-stretch">
            <Markdown size="sm" components={components}>
              {reply}
            </Markdown>
            <Citations />
            <CitationList />
          </View>
        </CitationProvider>
      </Example>
      <Example title="Grouped and missing">
        <CitationProvider sources={sources.slice(0, 3)}>
          <View className="gap-2 self-stretch">
            <Markdown size="sm" components={components}>
              {
                "Both libraries ship a roving tab index [1][2][3]. A removed page [7]."
              }
            </Markdown>
          </View>
        </CitationProvider>
      </Example>
      <Example title="Loading">
        <CitationProvider sources={[]} loading>
          <View className="gap-2 self-stretch">
            <Markdown size="sm" components={components}>
              {"Base UI's menu returns focus to the trigger on close [1]."}
            </Markdown>
            <Citations />
          </View>
        </CitationProvider>
      </Example>
    </ExampleWrapper>
  )
}

export { CitationExample }
