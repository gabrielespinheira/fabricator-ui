import * as React from "react"
import { defineTheme } from "@fabricator-ui/theme"
import { createPortal } from "react-dom"

import { Button } from "@/registry/bases/base/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/registry/bases/base/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/base/ui/dropdown-menu"
import {
  FabricatorRoot,
  FabricatorScope,
  useTheme,
} from "@/registry/bases/base/ui/fabricator-root"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/base/ui/select"
import { toast, Toaster } from "@/registry/bases/base/ui/toast"

import { mountFixture } from "./perf/mount"

const PLANS = [
  { value: "team", label: "Team" },
  { value: "business", label: "Business" },
]

const pageTheme = defineTheme({ primary: "violet", radius: "small" })

function PlanSelect({ name }: { name: string }) {
  return (
    <Select items={PLANS} defaultValue="team">
      <SelectTrigger aria-label={name} className="w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PLANS.map((plan) => (
          <SelectItem key={plan.value} value={plan.value}>
            {plan.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** One of each: a button, a list, a menu and a dialog with a list inside. */
function Panel({ name }: { name: string }) {
  return (
    <div
      data-panel={name}
      className="flex flex-wrap items-center gap-3 rounded-(--radius-card) bg-card p-4 dark:outline dark:outline-white/40"
    >
      <Button>{name} save</Button>
      <PlanSelect name={`${name} plan`} />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          {name} menu
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Rename</DropdownMenuItem>
          <DropdownMenuItem>Archive</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>
          {name} dialog
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change the plan</DialogTitle>
            <DialogDescription>
              The new plan starts on the next invoice.
            </DialogDescription>
          </DialogHeader>
          <PlanSelect name={`${name} dialog plan`} />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Scopes() {
  return (
    <div className="flex flex-col gap-4 bg-background p-6">
      <Panel name="page" />
      <FabricatorScope colorScheme="dark">
        <Panel name="dark" />
      </FabricatorScope>
      <FabricatorScope colorScheme="light">
        <Panel name="light" />
      </FabricatorScope>
      <FabricatorScope theme={{ primary: "#e11d48", radius: "xlarge" }}>
        <Panel name="brand" />
        <FabricatorScope colorScheme="dark">
          <Panel name="nested" />
        </FabricatorScope>
      </FabricatorScope>
      <FabricatorScope theme={defineTheme({ density: "spacious" })}>
        <Panel name="whole" />
      </FabricatorScope>
      <FabricatorScope theme={{ radius: "large" }}>
        <Panel name="shape" />
      </FabricatorScope>
    </div>
  )
}

function Fullscreen() {
  const frame = React.useRef<HTMLDivElement>(null)
  return (
    <div className="p-6">
      <div ref={frame} className="flex flex-col gap-4 bg-background p-6">
        <Button onClick={() => frame.current?.requestFullscreen()}>
          Present
        </Button>
        <Button onClick={() => toast.add({ title: "Invoice sent" })}>
          Notify
        </Button>
        <Panel name="full" />
        <FabricatorScope colorScheme="dark">
          <Panel name="inside" />
        </FabricatorScope>
      </div>
      <Toaster />
    </div>
  )
}

function PopOut() {
  const [body, setBody] = React.useState<HTMLElement | null>(null)
  const open = () => {
    const other = window.open("", "details", "width=700,height=500")
    if (!other) return
    for (const sheet of document.querySelectorAll("style, link")) {
      other.document.head.append(sheet.cloneNode(true))
    }
    other.document.documentElement.className = "style-fabricator"
    setBody(other.document.body)
  }
  return (
    <div className="p-6">
      <Button onClick={open}>Open window</Button>
      {body &&
        createPortal(
          <FabricatorScope>
            <Panel name="away" />
          </FabricatorScope>,
          body
        )}
    </div>
  )
}

function InDialog() {
  return (
    <div className="p-6">
      <Dialog>
        <DialogTrigger render={<Button />}>Preview</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription>How the card looks when dark.</DialogDescription>
          </DialogHeader>
          <FabricatorScope colorScheme="dark">
            <PlanSelect name="dialog scope plan" />
          </FabricatorScope>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SelfContained() {
  return (
    <div className="p-6">
      <FabricatorScope
        container="self"
        theme={{ density: "spacious" }}
        className="relative h-96 w-full max-w-md transform-gpu overflow-hidden rounded-(--radius-card) bg-background p-4 ring-1 ring-border"
      >
        <Panel name="self" />
      </FabricatorScope>
    </div>
  )
}

function Open() {
  const { theme, setTheme } = useTheme()
  return (
    <div data-theme-name={theme.radius} className="flex flex-col gap-4 p-4">
      <Button onClick={() => setTheme({ radius: "xlarge", primary: "lime" })}>
        Restyle
      </Button>
      <Dialog defaultOpen>
        <DialogTrigger render={<Button variant="outline" />}>
          Welcome
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Welcome</DialogTitle>
            <DialogDescription>
              Choose a name for the workspace.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Opened by the first render, and changed from inside. */
function FromStart() {
  const [isShown, setShown] = React.useState(true)
  return (
    <div>
      <Button onClick={() => setShown(false)}>Unmount</Button>
      {isShown && (
        <FabricatorScope theme={{ radius: "large" }}>
          <Open />
        </FabricatorScope>
      )}
    </div>
  )
}

function withPage(Scene: () => React.ReactNode) {
  return () => (
    <React.StrictMode>
      <FabricatorRoot theme={pageTheme}>
        <Scene />
      </FabricatorRoot>
    </React.StrictMode>
  )
}

mountFixture({
  scopes: withPage(Scopes),
  fullscreen: withPage(Fullscreen),
  popout: withPage(PopOut),
  dialog: withPage(InDialog),
  self: withPage(SelfContained),
  start: withPage(FromStart),
})
