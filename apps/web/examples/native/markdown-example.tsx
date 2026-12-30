import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Markdown,
  type MarkdownCodeProps,
  type MarkdownComponents,
} from "@/registry/native/ui/markdown"
import { Text } from "@/registry/native/ui/text"

const notes = `## Release notes

Fabricator **0.6** brings a *Markdown* preview and an editor that writes it back. Read the [changelog](https://fabricator.sharphaw.com/docs/changelog) for the rest.

- Headings, lists and \`inline code\`
- Tables and task lists
  - Nested items keep their place

> Unedited files save byte for byte.

\`\`\`ts
import { Markdown } from "@/components/ui/markdown"
\`\`\`

- [x] Parser
- [ ] Native editor
`

const sizes = `### Weekly sync

Review the *editor* with **design** on Friday.

1. Typography
2. Keyboard bar
`

const table = `| Item | Owner | Status |
| :--- | :---: | ---: |
| Markdown preview | Gabs | Shipped |
| Native editor | Acme Inc | In review |
| Android view | gabs@fabricator.dev | Planned |

---

<details>raw HTML stays as its source</details>
`

const links = `Questions go to [the team](mailto:gabs@fabricator.dev), or read [the docs](https://fabricator.sharphaw.com/docs).`

// A link through the app's own handling: here it only shows where it goes.
const components: MarkdownComponents = {
  a: ({ href, children }) => (
    <Text className="font-medium text-primary-text">
      {children}
      <Text className="text-muted-foreground">{` (${href})`}</Text>
    </Text>
  ),
}

const reply = `The timeout comes from \`tool.call\`, which never sees an abort signal. **Three changes** fix it:

1. Create an \`AbortController\` per task.
2. Abort it after \`task.timeoutMs\`.
3. Clear the timer in a \`finally\`.

See the [runner docs](https://example.com) for the retry policy.`

// A few characters at a time, as tokens arrive from a model.
const CHUNK = 6

function MarkdownStreaming() {
  const [run, setRun] = React.useState(0)
  const [length, setLength] = React.useState(0)

  React.useEffect(() => {
    setLength(0)
    const timer = setInterval(() => {
      setLength((value) => {
        if (value + CHUNK >= reply.length) clearInterval(timer)
        return Math.min(value + CHUNK, reply.length)
      })
    }, 40)
    return () => clearInterval(timer)
  }, [run])

  const isDone = length >= reply.length

  return (
    <View className="min-h-64 gap-4 self-stretch">
      <Markdown size="sm" streaming={!isDone}>
        {reply.slice(0, length)}
      </Markdown>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!isDone}
        onPress={() => setRun((value) => value + 1)}
      >
        Stream again
      </Button>
    </View>
  )
}

// A language the app draws itself. The block shows as code until it's whole,
// so a chart cut in half never draws, and one it can't read stays code too.

type Bar = { label: string; value: number }

function readBars(code: string): Bar[] | undefined {
  try {
    const bars: unknown = JSON.parse(code)
    return Array.isArray(bars) ? (bars as Bar[]) : undefined
  } catch {
    return undefined
  }
}

function BarsBlock({ code, streaming }: MarkdownCodeProps) {
  const bars = streaming ? undefined : readBars(code)
  if (!bars) return <Text className="font-mono text-sm">{code}</Text>
  const top = Math.max(...bars.map((bar) => bar.value))
  return (
    <View className="gap-2 rounded-xl bg-muted p-4">
      {bars.map(({ label, value }) => (
        <View key={label} className="flex-row items-center gap-3">
          <Text className="w-16 text-sm text-muted-foreground">{label}</Text>
          <View className="flex-1">
            <View
              className="h-2 rounded-full bg-primary"
              style={{ width: `${(value / top) * 100}%` }}
            />
          </View>
          <Text className="text-sm text-foreground tabular-nums">
            {value} ms
          </Text>
        </View>
      ))}
    </View>
  )
}

const CODE_COMPONENTS = { code: { bars: BarsBlock } }

const CODE_TEXT = `The new endpoint halves the slowest requests:

\`\`\`bars
[
  { "label": "Before", "value": 480 },
  { "label": "After", "value": 210 }
]
\`\`\`

| Route | Before | After |
| ----- | -----: | ----: |
| \`/cart\` | 480 ms | 210 ms |
| \`/checkout\` | 390 ms | 240 ms |

[![The Fabricator icon](https://fabricator.sharphaw.com/android-chrome-192x192.png)](https://fabricator.sharphaw.com)

Any other language still draws as code:

\`\`\`ts
const total = lines.reduce((sum, line) => sum + line.price, 0)
\`\`\`
`

function MarkdownExample() {
  return (
    <ExampleWrapper>
      <Example title="Default">
        <Markdown>{notes}</Markdown>
      </Example>
      <Example title="Size sm">
        <Markdown size="sm">{sizes}</Markdown>
      </Example>
      <Example title="Size lg">
        <Markdown size="lg">{sizes}</Markdown>
      </Example>
      <Example title="Tables, dividers and raw Markdown">
        <Markdown>{table}</Markdown>
      </Example>
      <Example title="Streaming">
        <MarkdownStreaming />
      </Example>
      <Example title="Custom links">
        <Markdown components={components}>{links}</Markdown>
      </Example>
      <Example title="Your own code blocks">
        <Markdown components={CODE_COMPONENTS}>{CODE_TEXT}</Markdown>
      </Example>
    </ExampleWrapper>
  )
}

export { MarkdownExample }
