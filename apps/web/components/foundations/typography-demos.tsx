"use client"

import * as React from "react"

import { useSiteSetting } from "@/lib/site-settings"
import { TYPEFACE_FAMILIES } from "@/lib/site-typefaces"
import { DemoColumn, DemoFrame } from "@/components/foundations/demo-frame"
import { DENSITIES, type DensityName } from "@/registry/fabricator/density"
import {
  TYPE_SCALE,
  TYPE_TRACKING,
  type TypeStyle,
} from "@/registry/fabricator/type-scale"
import { type Typeface, TYPEFACE_OPTIONS } from "@/registry/fabricator/typeface"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"
import { Text } from "@/styles/base-fabricator/ui/text"

const SAMPLES: { style: TypeStyle; sample: string; use: string }[] = [
  { style: "h1", sample: "Team settings", use: "Page titles, metrics" },
  { style: "h2", sample: "Members and access", use: "Section titles" },
  { style: "h3", sample: "Invite your team", use: "Dialog and sheet titles" },
  { style: "h4", sample: "Access level", use: "Card and group titles" },
  { style: "h5", sample: "Notifications", use: "List and form headings" },
  { style: "h6", sample: "Recent activity", use: "Small headings" },
  {
    style: "lg",
    sample: "Choose who can edit this space.",
    use: "Introductions",
  },
  {
    style: "base",
    sample: "Editors can create, share and archive projects.",
    use: "Body, labels, fields, buttons",
  },
  {
    style: "sm",
    sample: "Use the address your team signs in with.",
    use: "Descriptions, captions",
  },
  { style: "xs", sample: "Updated 2 minutes ago", use: "Badges, fine print" },
]

const DENSITY_TABS: { value: DensityName; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Default" },
  { value: "spacious", label: "Spacious" },
]

function formatTracking(style: TypeStyle) {
  const em = TYPE_TRACKING[style]
  return em === 0 ? "0" : `${String(em).replace("-", "−")}em`
}

/**
 * Every style at one density, starting at the site's. The rows are live
 * text, so the Font setting redraws them too.
 */
export function TypographyScale() {
  const [siteDensity] = useSiteSetting("density")
  const [density, setDensity] = React.useState<DensityName | null>(null)
  const current = density ?? siteDensity
  const rung = DENSITIES[current].typeRung

  return (
    <figure className="not-typeset my-6 flex flex-col overflow-hidden rounded-xl border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <Tabs
          value={current}
          onValueChange={(value) => setDensity(value as DensityName)}
        >
          <TabsList aria-label="Density">
            {DENSITY_TABS.map(({ value, label }) => (
              <TabsTrigger key={value} value={value}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <span className="text-[13px] text-muted-foreground">
          Size / line height in px
        </span>
      </div>
      <div data-density={current} className="flex flex-col text-foreground">
        {SAMPLES.map(({ style, sample, use }) => {
          const [size, leading] = TYPE_SCALE[style][rung]
          return (
            <div
              key={style}
              className="grid grid-cols-1 items-baseline gap-x-6 gap-y-1 border-b px-4 py-4 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_11rem] sm:px-6"
            >
              <Text variant={style} render={<p />} className="min-w-0">
                {sample}
              </Text>
              <span className="flex items-baseline justify-between gap-3 text-[13px] leading-5 sm:justify-end">
                <span className="text-muted-foreground sm:hidden">{use}</span>
                <span className="flex items-baseline gap-3">
                  <code className="font-mono text-[12px] text-foreground">
                    {style}
                  </code>
                  <span className="text-foreground tabular-nums">
                    {size}/{leading}
                  </span>
                </span>
              </span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

/** The style table with tracking and use, for the page's prose. */
export function TypographyScaleTable() {
  return (
    <div className="not-typeset my-6 overflow-x-auto rounded-xl border">
      <table className="w-full text-start text-[14px] leading-5">
        <thead className="bg-muted/50 text-[13px] text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 text-start font-medium">Style</th>
            <th className="px-3 py-2.5 text-end font-medium">Compact</th>
            <th className="px-3 py-2.5 text-end font-medium">Default</th>
            <th className="px-3 py-2.5 text-end font-medium">
              Spacious, phone
            </th>
            <th className="px-3 py-2.5 text-end font-medium">Tracking</th>
            <th className="px-4 py-2.5 text-start font-medium">Use</th>
          </tr>
        </thead>
        <tbody className="text-foreground">
          {SAMPLES.map(({ style, use }) => (
            <tr key={style} className="border-t">
              <td className="px-4 py-2.5">
                <code className="font-mono text-[13px]">{style}</code>
              </td>
              {[0, 1, 2].map((rung) => (
                <td key={rung} className="px-3 py-2.5 text-end tabular-nums">
                  {TYPE_SCALE[style][rung].join("/")}
                </td>
              ))}
              <td className="px-3 py-2.5 text-end tabular-nums">
                {formatTracking(style)}
              </td>
              <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
                {use}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const FONT_NOTES: Record<Typeface, string> = {
  inter: "The default. Neutral, with tall lowercase for small sizes.",
  geist: "Geometric and narrow. Reads modern at display sizes.",
  "sf-pro": "Apple's system font, tracked by the system. Inter elsewhere.",
  "noto-sans": "Humanist and open, with the widest language coverage.",
}

/** The four typefaces side by side, each at the scale and site density. */
export function TypographyFonts() {
  const [density] = useSiteSetting("density")
  const [font, setFont] = useSiteSetting("font")

  return (
    <div className="not-typeset my-6 grid gap-3 sm:grid-cols-2">
      {TYPEFACE_OPTIONS.map(({ value, label }) => {
        const isCurrent = value === font
        return (
          <button
            key={value}
            type="button"
            aria-label={`Use ${label} on this site`}
            aria-pressed={isCurrent}
            onClick={() => setFont(value)}
            className="group/font flex flex-col items-start gap-4 rounded-xl border bg-background p-5 text-start text-foreground transition-[border-color,box-shadow] duration-feedback ease-feedback outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-focus-ring aria-pressed:border-foreground/60 aria-pressed:bg-muted/40"
          >
            <span className="flex w-full items-baseline justify-between gap-3 text-[13px]">
              <span className="font-medium">{label}</span>
              <span className="text-muted-foreground">
                {isCurrent ? "In use" : "Use on this site"}
              </span>
            </span>
            <span
              data-density={density}
              className="flex flex-col gap-1.5"
              style={
                {
                  fontFamily: TYPEFACE_FAMILIES[value],
                  "--font-heading": TYPEFACE_FAMILIES[value],
                  "--font-tracking": value === "sf-pro" ? "0" : "1",
                } as React.CSSProperties
              }
            >
              <Text variant="h3" render={<span />}>
                Quarterly review
              </Text>
              <Text variant="base" render={<span />}>
                Revenue grew 18% to $2.4M, ahead of the plan for every region.
              </Text>
              <Text variant="sm" tone="muted" tabular render={<span />}>
                0123456789 · Updated 2 min ago
              </Text>
            </span>
            <span className="text-[13px] leading-5 text-muted-foreground">
              {FONT_NOTES[value]}
            </span>
          </button>
        )
      })}
    </div>
  )
}

const OPTIONS = ["Spring animations", "Fluid hover", "Thin scrollbars"]

function WeightList({ animated }: { animated: boolean }) {
  const [checked, setChecked] = React.useState<string[]>([OPTIONS[0]])
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-surface-3 p-1 shadow-surface-3">
      {OPTIONS.map((option) => {
        const on = checked.includes(option)
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() =>
              setChecked((current) =>
                on
                  ? current.filter((item) => item !== option)
                  : [...current, option]
              )
            }
            className={
              animated
                ? "flex min-h-9 items-center rounded-lg px-3 py-1 text-start type-base font-normal text-muted-foreground transition-[font-weight,color] duration-move ease-move outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring aria-pressed:font-semibold aria-pressed:text-foreground"
                : "flex min-h-9 items-center rounded-lg px-3 py-1 text-start type-base font-normal text-muted-foreground outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring aria-pressed:font-semibold aria-pressed:text-foreground"
            }
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

/** Weight as state: a jump next to a weight transition. */
export function TypographyWeightState() {
  return (
    <DemoFrame
      className="items-start"
      caption="Click the rows. Weight marks persistent state such as checked or selected. Hover changes colour."
    >
      <DemoColumn label="Without a transition" note="Snaps to the new weight">
        <WeightList animated={false} />
      </DemoColumn>
      <DemoColumn
        label="transition-[font-weight]"
        note="Eases through the variable font's weights"
      >
        <WeightList animated />
      </DemoColumn>
    </DemoFrame>
  )
}
