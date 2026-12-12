"use client"

import * as React from "react"

import { DemoColumn, DemoFrame } from "@/components/foundations/demo-frame"
import { TYPE_SCALE } from "@/registry/fabricator/type-scale"

// Class names are written out in full so Tailwind generates them.
const WEIGHTS = [
  {
    utility: "weight-normal",
    value: "wght 400 · opsz 14",
    className: "weight-normal",
  },
  {
    utility: "weight-medium",
    value: "wght 500 · opsz 16",
    className: "weight-medium",
  },
  {
    utility: "weight-semibold",
    value: "wght 600 · opsz 18",
    className: "weight-semibold",
  },
  {
    utility: "weight-bold",
    value: "wght 700 · opsz 25",
    className: "weight-bold",
  },
]

/** The four weight utilities. */
export function TypographyWeights() {
  return (
    <DemoFrame className="flex-col items-stretch gap-0 p-0 sm:p-0">
      {WEIGHTS.map(({ utility, value, className }) => (
        <div
          key={utility}
          className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b px-4 py-4 last:border-b-0 sm:px-6"
        >
          <span className={`text-[22px] text-foreground ${className}`}>
            Team settings
          </span>
          <span className="flex shrink-0 flex-col items-end">
            <code className="text-[12px] text-foreground">{utility}</code>
            <span className="text-xs text-muted-foreground">{value}</span>
          </span>
        </div>
      ))}
    </DemoFrame>
  )
}

const ROLES = [
  {
    role: "page",
    sample: "Team settings",
    className: "type-page font-heading font-semibold tracking-[-0.02em]",
  },
  {
    role: "title",
    sample: "Invite members",
    className: "type-title font-heading font-semibold tracking-[-0.015em]",
  },
  {
    role: "subtitle",
    sample: "Access level",
    className: "type-subtitle font-heading font-semibold tracking-[-0.01em]",
  },
  {
    role: "lead",
    sample: "Choose who can edit this space.",
    className: "type-lead",
  },
  {
    role: "body",
    sample: "Editors can create and share projects.",
    className: "type-body",
  },
  {
    role: "label",
    sample: "Email address",
    className: "type-label font-medium",
  },
  { role: "input", sample: "alex@example.com", className: "type-input" },
  {
    role: "helper",
    sample: "Use a work address.",
    className: "type-helper text-muted-foreground",
  },
  {
    role: "action",
    sample: "Send invitation",
    className: "type-action font-medium",
  },
  {
    role: "caption",
    sample: "Updated 2 minutes ago",
    className: "type-caption text-muted-foreground",
  },
  { role: "mark", sample: "Pending", className: "type-mark font-medium" },
  {
    role: "metric",
    sample: "2,048",
    className: "type-metric font-semibold tabular-nums",
  },
] as const

/** Keep the labels and the live samples on the same density. */
export function TypographyRoles() {
  return (
    <DemoFrame
      data-density="default"
      className="flex-col items-stretch gap-0 p-0 sm:p-0"
    >
      {ROLES.map(({ role, sample, className }) => (
        <div
          key={role}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-3 last:border-b-0 sm:px-6"
        >
          <span className={`min-w-0 wrap-anywhere ${className}`}>{sample}</span>
          <span className="ms-auto flex items-baseline gap-3 text-xs text-muted-foreground">
            <code>{role}</code>
            <span className="text-end tabular-nums">
              {TYPE_SCALE[role][1].join("/")}
            </span>
          </span>
        </div>
      ))}
    </DemoFrame>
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
                ? "flex min-h-9 items-center rounded-lg px-3 py-1 text-start type-label weight-normal text-muted-foreground transition-[font-weight,font-variation-settings,color] duration-move ease-move outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring aria-pressed:weight-semibold aria-pressed:text-foreground"
                : "flex min-h-9 items-center rounded-lg px-3 py-1 text-start type-label font-normal text-muted-foreground outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring aria-pressed:font-semibold aria-pressed:text-foreground"
            }
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

/** Weight as state: a jump next to a weight utility transition. */
export function TypographyWeightState() {
  return (
    <DemoFrame
      className="items-start"
      caption="Click the rows. Weight marks persistent state such as checked or selected. Hover changes colour."
    >
      <DemoColumn label="font-semibold" note="Snaps to the new weight">
        <WeightList animated={false} />
      </DemoColumn>
      <DemoColumn
        label="weight-semibold"
        note="Transitions wght and opsz together"
      >
        <WeightList animated />
      </DemoColumn>
    </DemoFrame>
  )
}
