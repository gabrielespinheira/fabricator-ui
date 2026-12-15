"use client"

import * as React from "react"
import Link from "next/link"

import { ArrowRightIcon } from "@/lib/site-icons"
import { Segmented } from "@/components/fabricator/site-settings"
import { Label } from "@/styles/base-fabricator/ui/label"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { ShellPreviewFrame } from "@/app/(app)/(create)/create/_components/shell-preview-frame"
import {
  DEFAULT_PLAYGROUND_OPTIONS,
  SIDEBAR_COLLAPSE_CHOICES,
  SIDEBAR_VARIANT_CHOICES,
  type PlaygroundOptions,
} from "@/app/(view)/app-shell/_lib/options"

import { PreviewStage } from "./preview-stage"

// One shell, with the sidebar and the right panel to play with. Everything
// else stays at the playground's defaults.
const INITIAL_OPTIONS: PlaygroundOptions = {
  ...DEFAULT_PLAYGROUND_OPTIONS,
  variant: "inset",
  collapse: "icon",
  panel: true,
  status: true,
}

function Control({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

function SwitchControl({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex h-8 items-center gap-2 self-end">
      <Switch
        id={id}
        size="sm"
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
      <Label htmlFor={id}>{label}</Label>
    </div>
  )
}

export function AppShellPreview() {
  const [options, setOptions] = React.useState(INITIAL_OPTIONS)

  function setOption<K extends keyof PlaygroundOptions>(
    key: K,
    value: PlaygroundOptions[K]
  ) {
    setOptions((current) => ({ ...current, [key]: value }))
  }

  return (
    <div className="flex flex-col gap-4">
      <PreviewStage
        className="flex-col items-stretch gap-6 p-4 sm:p-6"
        caption="Collapse the sidebar with its button or ⌘B, drag the panel's edge to resize it, and press F6 to move between the sidebar, the page and the panel."
      >
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <Control label="Sidebar">
            <Segmented
              label="Sidebar style"
              value={options.variant}
              onValueChange={(value) => setOption("variant", value)}
              options={SIDEBAR_VARIANT_CHOICES}
            />
          </Control>
          <Control label="Collapse">
            <Segmented
              label="Sidebar collapse"
              value={options.collapse}
              onValueChange={(value) => setOption("collapse", value)}
              options={SIDEBAR_COLLAPSE_CHOICES}
            />
          </Control>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <SwitchControl
              id="feature-app-shell-panel"
              label="Right panel"
              checked={options.panel}
              onCheckedChange={(checked) => setOption("panel", checked)}
            />
            <SwitchControl
              id="feature-app-shell-status"
              label="Status bar"
              checked={options.status}
              onCheckedChange={(checked) => setOption("status", checked)}
            />
          </div>
        </div>
        {/* The shell runs in its own frame at a desktop's size, scaled into
            the column, so its shortcuts and menus stay inside it. */}
        <ShellPreviewFrame
          options={options}
          isPanelOpen
          className="h-[34rem] min-h-0 lg:h-[40rem]"
        />
      </PreviewStage>
      <Link
        href="/app-shell"
        className="flex items-center gap-1.5 self-center rounded-sm text-[13px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus-ring [&_svg]:size-3.5"
      >
        Every option, in the App Shell playground
        <ArrowRightIcon />
      </Link>
    </div>
  )
}
