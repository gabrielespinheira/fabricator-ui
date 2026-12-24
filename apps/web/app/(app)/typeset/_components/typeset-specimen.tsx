import type { DensityName } from "@/registry/fabricator/density"
import {
  HEADING_FACE_STYLES,
  TYPE_SCALE,
  type TypeStyle,
} from "@/registry/fabricator/type-scale"
import type { Typeface } from "@/registry/fabricator/typeface"
import { Text } from "@/styles/base-fabricator/ui/text"

import { getTypefaceLabel, type Pairing } from "../_lib/typeset"

// What each style is for, in words a product would use.
const SAMPLES: { style: TypeStyle; text: string }[] = [
  { style: "h1", text: "Revenue grew 18% this quarter" },
  { style: "h2", text: "Invite your team" },
  { style: "h3", text: "Payment methods" },
  { style: "h4", text: "Recent activity" },
  { style: "h5", text: "Notifications" },
  { style: "h6", text: "Billing address" },
  { style: "lg", text: "Everything your team ships, in one place." },
  {
    style: "base",
    text: "Your invoice for March is ready. It covers 12 seats and the 40 GB of storage you added on the 14th.",
  },
  { style: "sm", text: "Updated 2 minutes ago by Maya Chen" },
  { style: "xs", text: "EUR · excl. VAT" },
]

const RUNGS = { compact: 0, default: 1, spacious: 2 } as const

const CHARACTERS = [
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "abcdefghijklmnopqrstuvwxyz",
  "0123456789 (€$%&@?!)",
]

function isHeadingFace(style: TypeStyle) {
  return HEADING_FACE_STYLES.some((heading) => heading === style)
}

function Face({
  isHeading,
  typeface,
}: {
  isHeading: boolean
  typeface: Typeface
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-muted-foreground">
          {isHeading ? "Headings" : "Text"}
        </span>
        <span>{getTypefaceLabel(typeface)}</span>
      </div>
      <span
        aria-hidden="true"
        className={
          isHeading
            ? "font-heading text-6xl leading-none font-semibold tracking-[calc(var(--font-heading-tracking,1)*-0.02em)]"
            : "text-6xl leading-none"
        }
      >
        Aa
      </span>
      <p
        className={
          isHeading
            ? "flex flex-col font-heading text-sm leading-relaxed font-semibold wrap-anywhere"
            : "flex flex-col text-sm leading-relaxed wrap-anywhere"
        }
      >
        {CHARACTERS.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
    </div>
  )
}

/** The pairing's two faces, then every text style in the face it uses. */
export function TypesetSpecimen({
  pairing,
  density,
}: {
  pairing: Pairing
  density: DensityName
}) {
  const rung = RUNGS[density]

  return (
    <div className="flex flex-col gap-12">
      <div className="grid gap-8 sm:grid-cols-2">
        <Face isHeading typeface={pairing.heading} />
        <Face isHeading={false} typeface={pairing.body} />
      </div>
      <dl className="flex flex-col gap-6">
        {SAMPLES.map(({ style, text }) => {
          const [size, lineHeight] = TYPE_SCALE[style][rung]
          const face = isHeadingFace(style) ? pairing.heading : pairing.body
          return (
            <div
              key={style}
              className="grid gap-x-6 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline"
            >
              <dt className="flex items-baseline gap-2 text-[13px] text-muted-foreground tabular-nums sm:flex-col sm:gap-0.5">
                <span className="font-mono text-foreground">{style}</span>
                <span>
                  {size}/{lineHeight} · {getTypefaceLabel(face)}
                </span>
              </dt>
              <dd className="min-w-0">
                <Text variant={style} render={<p />}>
                  {text}
                </Text>
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
