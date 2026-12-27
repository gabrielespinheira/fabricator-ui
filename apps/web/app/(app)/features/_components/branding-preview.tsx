"use client"

import * as React from "react"

import {
  ChartColumnIcon,
  CreditCardIcon,
  HouseIcon,
  UsersIcon,
} from "@/lib/site-icons"
import { cn } from "@/lib/utils"
import { LookBar } from "@/components/fabricator/look/look-bar"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import { Label } from "@/styles/base-fabricator/ui/label"
import { Progress } from "@/styles/base-fabricator/ui/progress"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

import { PreviewStage } from "./preview-stage"

const TABS = ["Overview", "Usage", "Billing"]

const NAV = [
  { label: "Home", icon: HouseIcon },
  { label: "Usage", icon: ChartColumnIcon },
  { label: "Members", icon: UsersIcon },
  { label: "Billing", icon: CreditCardIcon },
]

// How long the stand-in save takes, so the button shows the spinner.
const SAVE_MS = 1400

function SaveButton() {
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    if (!isSaving) return
    const timer = window.setTimeout(() => setIsSaving(false), SAVE_MS)
    return () => window.clearTimeout(timer)
  }, [isSaving])

  return (
    <Button loading={isSaving} onClick={() => setIsSaving(true)}>
      Save changes
    </Button>
  )
}

// A small workspace with something for each setting to change: fills for the
// colour, a sidebar for the surface, icons, controls that move, a spinner.
function Scene() {
  return (
    <div className="flex overflow-hidden rounded-(--radius-panel) bg-background text-foreground shadow-surface-5">
      <nav
        aria-label="Workspace"
        className="hidden w-40 shrink-0 flex-col gap-0.5 bg-sidebar p-(--density-8) shadow-surface-2 sm:flex"
      >
        <span className="flex h-(--density-36) items-center gap-(--density-8) px-(--density-8) text-[14px] font-medium">
          <span className="flex size-5 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">
            N
          </span>
          Northwind
        </span>
        {NAV.map(({ label, icon: Icon }) => (
          <span
            key={label}
            className={cn(
              "flex h-(--density-36) items-center gap-(--density-8) rounded-(--radius-nested) px-(--density-8) text-[14px] [&_svg]:size-(--density-icon-16)",
              label === "Billing"
                ? "bg-active text-foreground"
                : "text-muted-foreground"
            )}
          >
            <Icon />
            {label}
          </span>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-(--density-12) p-(--density-16)">
        <div className="flex items-center justify-between gap-(--density-8)">
          <span className="text-[16px] font-semibold">Billing</span>
          <Badge>Pro plan</Badge>
        </div>
        <Tabs defaultValue="Billing">
          <TabsList aria-label="Billing sections">
            {TABS.map((option) => (
              <TabsTrigger key={option} value={option}>
                {option}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-(--density-12) rounded-(--radius-card) bg-surface-3 p-(--density-16) shadow-surface-3">
          <div className="flex flex-col gap-(--density-6)">
            <div className="flex items-baseline justify-between text-[14px]">
              <span className="text-muted-foreground">Seats used</span>
              <span className="tabular-nums">18 of 25</span>
            </div>
            <Progress value={72} aria-label="Seats used" />
          </div>
          <div className="flex items-center justify-between gap-(--density-8)">
            <Label htmlFor="feature-branding-reports">Weekly reports</Label>
            <Switch id="feature-branding-reports" defaultChecked />
          </div>
          <div className="flex items-center gap-(--density-8)">
            <Checkbox id="feature-branding-invoices" defaultChecked />
            <Label htmlFor="feature-branding-invoices">
              Email invoices to finance
            </Label>
          </div>
        </div>
        <div className="flex justify-end gap-(--density-8)">
          <Button variant="outline">Cancel</Button>
          <SaveButton />
        </div>
      </div>
    </div>
  )
}

export function BrandingPreview() {
  return (
    <PreviewStage
      className="flex-col items-stretch justify-start gap-6"
      caption="Every setting is the site's, so the rest of the page changes with it."
    >
      <LookBar className="mx-auto" />
      <Scene />
    </PreviewStage>
  )
}
