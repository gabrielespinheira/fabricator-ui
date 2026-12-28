"use client"

import type * as React from "react"
import Image from "next/image"

import type { ComponentGroup } from "@/lib/component-groups"
import {
  ChartColumnIcon,
  HomeIcon,
  InboxIcon,
  SearchIcon,
  UsersIcon,
} from "@/lib/site-icons"
import { cn } from "@/lib/utils"
import { formatChartNumber } from "@/styles/base-fabricator/lib/chart-model"
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "@/styles/base-fabricator/ui/avatar"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { BarChart } from "@/styles/base-fabricator/ui/bar-chart"
import { Button } from "@/styles/base-fabricator/ui/button"
import { type ChartConfig } from "@/styles/base-fabricator/ui/chart-kit"
import { FileTree } from "@/styles/base-fabricator/ui/file-tree"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/styles/base-fabricator/ui/input-group"
import {
  MessageBubble,
  MessageBubbleContent,
} from "@/styles/base-fabricator/ui/message"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { ToolCall, ToolCallResult } from "@/styles/base-fabricator/ui/tool-call"
import { blockPreviews } from "@/app/(app)/blocks/_lib/block-previews"

function BasicsPreview() {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-2">
        <Button size="sm">Save</Button>
        <Button size="sm" variant="outline">
          Cancel
        </Button>
      </div>
      <div className="flex gap-1.5">
        <Badge variant="success">Paid</Badge>
        <Badge variant="warning">Due</Badge>
        <Badge variant="secondary">Draft</Badge>
      </div>
      <AvatarGroup>
        {["A", "T", "M"].map((initial) => (
          <Avatar key={initial} size="sm">
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
        ))}
      </AvatarGroup>
    </div>
  )
}

const SHELL_ROWS = [
  { label: "Home", Icon: HomeIcon, isActive: true },
  { label: "Inbox", Icon: InboxIcon },
  { label: "People", Icon: UsersIcon },
  { label: "Reports", Icon: ChartColumnIcon },
]

// A drawing of the frame at a tile's size: the real shell needs a page.
function AppShellPreview() {
  return (
    <div className="flex h-32 w-full gap-1.5 rounded-xl bg-surface-3 p-1.5 shadow-surface-3">
      <div className="flex w-20 shrink-0 flex-col gap-0.5">
        {SHELL_ROWS.map(({ label, Icon, isActive }) => (
          <span
            key={label}
            className={cn(
              "flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[11px] text-muted-foreground [&_svg]:size-3.5",
              isActive && "bg-active font-medium text-foreground"
            )}
          >
            <Icon />
            {label}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-lg bg-surface-5 p-2 shadow-surface-2">
        <span className="h-2 w-1/2 rounded-full bg-foreground/25" />
        <div className="grid grid-cols-2 gap-1.5">
          <span className="h-9 rounded-md bg-foreground/[0.07]" />
          <span className="h-9 rounded-md bg-foreground/[0.07]" />
        </div>
        <span className="flex-1 rounded-md bg-foreground/[0.07]" />
      </div>
    </div>
  )
}

function LayoutPreview() {
  return (
    <div className="flex w-full flex-col gap-3 rounded-xl bg-surface-5 p-3.5 shadow-surface-5">
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] font-semibold">Archive project?</span>
        <span className="text-[12px] text-muted-foreground">
          You can restore it later.
        </span>
      </div>
      <div className="flex justify-end gap-1.5">
        <Button size="xs" variant="ghost">
          Cancel
        </Button>
        <Button size="xs">Archive</Button>
      </div>
    </div>
  )
}

function FormsPreview() {
  return (
    <div className="flex w-full flex-col gap-4">
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput aria-label="Search" placeholder="Search people" />
      </InputGroup>
      <Slider aria-label="Volume" defaultValue={[62]} max={100} />
      <div className="flex items-center justify-between text-[13px]">
        Notifications
        <Switch aria-label="Notifications" defaultChecked size="sm" />
      </div>
    </div>
  )
}

const VISITS = [
  { day: "Mon", web: 32, mobile: 18 },
  { day: "Tue", web: 41, mobile: 24 },
  { day: "Wed", web: 38, mobile: 29 },
  { day: "Thu", web: 52, mobile: 31 },
  { day: "Fri", web: 60, mobile: 38 },
]

const VISITS_CONFIG = {
  web: { label: "Web" },
  mobile: { label: "Mobile" },
} satisfies ChartConfig

function ChartsPreview() {
  return (
    <BarChart
      data={VISITS}
      index="day"
      config={VISITS_CONFIG}
      label="Visits by day"
      legend={false}
      formatValue={(value) => formatChartNumber(value)}
      className="h-36 w-full"
    />
  )
}

function AiPreview() {
  return (
    <div className="flex w-full flex-col gap-3">
      <MessageBubble className="self-end">
        <MessageBubbleContent>Fix the tax total</MessageBubbleContent>
      </MessageBubble>
      <ToolCall
        kind="terminal"
        status="success"
        title="Ran tests"
        result={<ToolCallResult tone="success">48 pass</ToolCallResult>}
      />
    </div>
  )
}

const FILES = [
  {
    id: "app",
    name: "app",
    children: [
      { id: "layout", name: "layout.tsx" },
      { id: "page", name: "page.tsx" },
    ],
  },
  { id: "theme", name: "fabricator.theme.ts" },
]

function AdvancedPreview() {
  return (
    <FileTree
      aria-label="Files"
      nodes={FILES}
      defaultExpandedIds={["app"]}
      defaultSelectedIds={["page"]}
      className="w-full"
    />
  )
}

export const GROUP_PREVIEWS: Record<ComponentGroup, React.ComponentType> = {
  Basics: BasicsPreview,
  "App Shell": AppShellPreview,
  Layout: LayoutPreview,
  Forms: FormsPreview,
  Charts: ChartsPreview,
  AI: AiPreview,
  Advanced: AdvancedPreview,
}

const BLOCK_THEMES = [
  { theme: "light", className: "dark:hidden" },
  { theme: "dark", className: "hidden dark:block" },
] as const

/** A block's captured first fold, running off the tile's corner. */
export function BlocksPreview() {
  const previews = blockPreviews["finance-01"]
  if (!previews) return null
  return BLOCK_THEMES.map(({ theme, className }) => (
    <Image
      key={theme}
      src={previews[theme]}
      alt=""
      sizes="480px"
      className={cn(
        "absolute top-5 left-5 w-[150%] max-w-none rounded-tl-xl shadow-surface-4",
        className
      )}
    />
  ))
}
