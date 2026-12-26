import * as React from "react"

import { CopyIcon } from "@/lib/site-icons"
import { DemoColumn, DemoFrame } from "@/components/foundations/demo-frame"
import {
  RADIUS_ROLE_VARS,
  RADIUS_SIZES,
  type RadiusSize,
  toRadiusVars,
} from "@/registry/fabricator/radius"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/styles/base-fabricator/ui/input-group"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

const SIZES: Record<RadiusSize, { label: string; note: string }> = {
  small: { label: "Small", note: "3px controls, 6px containers" },
  medium: { label: "Medium", note: "9px controls, 14px containers" },
  large: { label: "Large", note: "11px controls, 17px containers" },
  xlarge: { label: "Extra large", note: "13px controls, 20px containers" },
}

// A card's radius: the size's inputs and the role formulas again, so the
// roles resolve here rather than at the page's root, whatever radius the site
// is set to.
export function getRadiusStyle(size: RadiusSize) {
  return Object.fromEntries(
    Object.entries({
      ...toRadiusVars(size),
      ...RADIUS_ROLE_VARS,
    }).map(([name, value]) => [`--${name}`, value])
  ) as React.CSSProperties
}

function SizeColumn({ size }: { size: RadiusSize }) {
  const { label, note } = SIZES[size]
  return (
    <DemoColumn label={label} note={note} className="w-full max-w-72">
      <div
        style={getRadiusStyle(size)}
        className="flex flex-col gap-(--density-12) rounded-(--radius-card) bg-surface-2 p-(--density-16) shadow-surface-2"
      >
        <Tabs defaultValue="monthly">
          <TabsList className="w-full">
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="yearly">Yearly</TabsTrigger>
          </TabsList>
        </Tabs>
        <InputGroup>
          <InputGroupInput
            defaultValue="fabricator.app/r/9f2"
            aria-label={`Share link (${label})`}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Copy link">
              <CopyIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <div className="flex flex-col gap-1 rounded-(--radius-surface) bg-surface-3 p-1 shadow-surface-3">
          <div className="flex h-(--density-36) items-center rounded-(--radius-nested) bg-hover px-(--density-8) text-(length:--density-text-13) text-foreground">
            Duplicate
          </div>
          <div className="flex h-(--density-36) items-center rounded-(--radius-nested) px-(--density-8) text-(length:--density-text-13) text-muted-foreground">
            Move to folder
          </div>
        </div>
        <div className="flex items-center gap-(--density-8)">
          <Button>Save</Button>
          <Button variant="outline">Cancel</Button>
          <Badge variant="secondary">New</Badge>
        </div>
      </div>
    </DemoColumn>
  )
}

/** The same controls at each size, side by side. */
export function RadiusCompare() {
  return (
    <DemoFrame
      className="grid justify-items-center gap-y-10 sm:grid-cols-2"
      caption="Each card sets its size's variables. Corners are squircles in Chromium browsers and Electron, and round elsewhere."
    >
      {RADIUS_SIZES.map((size) => (
        <SizeColumn key={size} size={size} />
      ))}
    </DemoFrame>
  )
}

/** Concentric layers: a popup's rows sit 4px inside it. */
export function ShapeDemo() {
  return (
    <DemoFrame caption="The menu is rounded-(--radius-surface) with 4px of padding, so its rows take rounded-(--radius-nested): the surface's corner minus 4px.">
      <div className="flex w-56 flex-col gap-1 rounded-(--radius-surface) bg-surface-3 p-1 shadow-surface-3">
        <div className="flex h-(--density-36) items-center rounded-(--radius-nested) bg-hover px-(--density-12) text-(length:--density-text-13) text-foreground">
          Nested row
        </div>
        <div className="flex h-(--density-36) items-center rounded-(--radius-nested) px-(--density-12) text-(length:--density-text-13) text-muted-foreground">
          Inside the surface
        </div>
      </div>
    </DemoFrame>
  )
}
