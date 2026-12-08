import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  ContextWindow,
  type ContextCategory,
} from "@/registry/native/ui/context-window"

const INITIAL: ContextCategory[] = [
  { id: "system", label: "System prompt", tokens: 3_100 },
  { id: "tools", label: "Tools", tokens: 9_600 },
  {
    id: "files",
    label: "Files",
    tokens: 31_500,
    items: [
      { id: "agent", label: "src/agent.ts", tokens: 6_200 },
      { id: "trace", label: "logs/trace.jsonl", tokens: 25_300 },
    ],
  },
  {
    id: "conversation",
    label: "Conversation",
    tokens: 65_500,
    estimated: true,
  },
  { id: "memory", label: "Memory", tokens: 2_700 },
]

const FULL: ContextCategory[] = [
  { id: "system", label: "System prompt", tokens: 3_100 },
  { id: "tools", label: "Tools", tokens: 9_600 },
  { id: "files", label: "Files", tokens: 58_000 },
  { id: "conversation", label: "Conversation", tokens: 122_700 },
]

function ContextWindowDemo() {
  const [categories, setCategories] = React.useState(INITIAL)
  const [isCompacting, setCompacting] = React.useState(false)

  React.useEffect(() => {
    if (!isCompacting) return
    // A stand-in for the request: the conversation comes back summarised.
    const timeout = setTimeout(() => {
      setCategories((current) =>
        current.map((category) =>
          category.id === "conversation"
            ? { ...category, tokens: 8_400, estimated: false }
            : category
        )
      )
      setCompacting(false)
    }, 2000)
    return () => clearTimeout(timeout)
  }, [isCompacting])

  return (
    <ContextWindow
      model="claude-opus-5-5"
      limit={200_000}
      categories={categories}
      compacting={isCompacting}
      onRemoveItem={(categoryId, item) =>
        setCategories((current) =>
          current.map((category) =>
            category.id === categoryId
              ? {
                  ...category,
                  tokens: category.tokens - item.tokens,
                  items: category.items?.filter(
                    (entry) => entry.id !== item.id
                  ),
                }
              : category
          )
        )
      }
      onClear={() => setCategories(INITIAL.slice(0, 2))}
      onCompact={() => setCompacting(true)}
      onCancelCompact={() => setCompacting(false)}
    />
  )
}

function ContextWindowExample() {
  return (
    <ExampleWrapper>
      <Example title="Default">
        <ContextWindowDemo />
      </Example>
      <Example title="Nearly full">
        <ContextWindow
          model="claude-opus-5-5"
          limit={200_000}
          categories={FULL}
          onClear={() => {}}
          onCompact={() => {}}
        />
      </Example>
      <Example title="Compacting">
        <ContextWindow
          model="claude-opus-5-5"
          limit={200_000}
          categories={FULL}
          compacting
          onCancelCompact={() => {}}
        />
      </Example>
      <Example title="Unknown size and loading">
        <View className="gap-6 self-stretch">
          <ContextWindow
            model="local-model"
            categories={[
              {
                id: "all",
                label: "Conversation",
                tokens: 48_000,
                estimated: true,
              },
            ]}
          />
          <ContextWindow
            model="claude-opus-5-5"
            limit={200_000}
            categories={[]}
            loading
          />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ContextWindowExample }
