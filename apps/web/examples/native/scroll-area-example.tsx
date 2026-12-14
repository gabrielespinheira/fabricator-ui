import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Scroll, ScrollArea } from "@/registry/native/ui/scroll-area"
import { Text } from "@/registry/native/ui/text"

const TAGS = Array.from(
  { length: 50 },
  (_, index) => `v1.2.0-beta.${50 - index}`
)

const palettes = [
  {
    name: "Persimmon",
    colors: ["#FFE4BA", "#FFB568", "#F57037", "#C03927", "#71202B"],
  },
  {
    name: "Lagoon",
    colors: ["#D8F7D6", "#85DFC2", "#2AB1A1", "#127983", "#153753"],
  },
  {
    name: "Wisteria",
    colors: ["#F5DAFC", "#CEADFA", "#9B7CF5", "#6842C4", "#30265F"],
  },
  {
    name: "Moss",
    colors: ["#F3F4BF", "#C0D673", "#82AA57", "#447152", "#1C4438"],
  },
  {
    name: "Berry",
    colors: ["#FFDDDC", "#FEA6A7", "#E76480", "#A52862", "#47163A"],
  },
]

function ScrollAreaExample() {
  return (
    <ExampleWrapper>
      <Example title="Vertical" className="items-stretch">
        <Scroll fade smooth className="h-72 rounded-md border border-border">
          <View className="gap-2 p-4">
            <Text className="font-medium">Tags</Text>
            {TAGS.map((tag) => (
              <Text key={tag}>{tag}</Text>
            ))}
          </View>
        </Scroll>
      </Example>
      <Example title="Horizontal" className="items-stretch">
        <Scroll
          horizontal
          fade="blur"
          className="rounded-xl bg-surface-3 shadow-surface-3"
        >
          <View className="flex-row gap-4 p-4">
            {palettes.map(({ name, colors }) => (
              <View key={name} className="shrink-0 gap-2">
                <View className="h-40 w-32 overflow-hidden rounded-md">
                  {colors.map((color) => (
                    <View
                      key={color}
                      className="flex-1"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </View>
                <Text className="text-sm font-medium">{name}</Text>
              </View>
            ))}
          </View>
        </Scroll>
      </Example>
      <Example
        title="On a card, with its colour for the fade"
        className="items-stretch"
      >
        <Scroll className="h-40 bg-card" fade scrollbar={false}>
          {TAGS.map((tag) => (
            <Text key={tag}>{tag}</Text>
          ))}
        </Scroll>
      </Example>
      <Example title="Plain text scrolls too" className="items-stretch">
        <ScrollArea className="h-24">
          Bare text in the area needs no wrapper of its own.
        </ScrollArea>
      </Example>
    </ExampleWrapper>
  )
}

export { ScrollAreaExample }
