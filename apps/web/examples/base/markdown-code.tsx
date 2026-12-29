import {
  Markdown,
  type MarkdownCodeProps,
} from "@/styles/base-fabricator/ui/markdown"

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
  if (!bars) {
    return <pre className="font-mono type-code whitespace-pre-wrap">{code}</pre>
  }
  const top = Math.max(...bars.map((bar) => bar.value))
  return (
    <dl className="flex flex-col gap-(--density-8) rounded-(--radius-surface) bg-muted p-(--density-16) text-(length:--type-sm-size)">
      {bars.map(({ label, value }) => (
        <div
          key={label}
          className="grid grid-cols-[5rem_1fr_3rem] items-center gap-(--density-12)"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <div
            aria-hidden
            className="h-2 rounded-full bg-primary"
            style={{ width: `${(value / top) * 100}%` }}
          />
          <dd className="text-end tabular-nums">{value} ms</dd>
        </div>
      ))}
    </dl>
  )
}

const COMPONENTS = { code: { bars: BarsBlock } }

const TEXT = `The new endpoint halves the slowest requests:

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

Any other language still draws as code:

\`\`\`ts
const total = lines.reduce((sum, line) => sum + line.price, 0)
\`\`\`
`

export function MarkdownCode() {
  return (
    <Markdown components={COMPONENTS} className="w-full max-w-xl">
      {TEXT}
    </Markdown>
  )
}
