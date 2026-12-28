"use client"

import * as React from "react"
import { PlayIcon } from "@fabricator-ui/icons/fill"

import { useSiteSetting } from "@/lib/site-settings"
import { DemoFrame } from "@/components/foundations/demo-frame"
import { SoundEffects } from "@/styles/base-fabricator/components/sound-effects"
import { playSound, type SoundInfo } from "@/styles/base-fabricator/lib/sounds"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/styles/base-fabricator/ui/accordion"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/styles/base-fabricator/ui/alert-dialog"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/styles/base-fabricator/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"
import { Label } from "@/styles/base-fabricator/ui/label"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/styles/base-fabricator/ui/radio-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/styles/base-fabricator/ui/sheet"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"
import { toast } from "@/styles/base-fabricator/ui/toast"
import { Toggle } from "@/styles/base-fabricator/ui/toggle"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

export function SoundPreview({
  sound,
  bars,
}: {
  sound: SoundInfo
  bars: number[]
}) {
  const sweep = React.useRef<SVGPathElement>(null)
  const path = bars
    .map((height, index) => `M${2 + index * 4} ${14 - height}v${height * 2}`)
    .join("")

  function preview() {
    playSound(sound.name, { force: true })
    const layer = sweep.current
    if (
      !layer ||
      layer.closest('[data-motion="off"]') ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return
    layer.getAnimations().forEach((animation) => animation.cancel())
    layer.animate(
      [
        { clipPath: "inset(0 100% 0 0)", opacity: 1 },
        { clipPath: "inset(0 0% 0 0)", opacity: 1, offset: 0.5 },
        { clipPath: "inset(0 0% 0 0)", opacity: 0 },
      ],
      { duration: Math.max(300, sound.length * 2) }
    )
  }

  return (
    <Button
      variant="ghost"
      data-preview-sound={sound.name}
      type="button"
      onClick={preview}
      className="group/cue justify-start gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-start text-foreground"
    >
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 shadow-surface-3 transition-colors duration-feedback group-hover/cue:bg-primary group-hover/cue:text-primary-foreground group-focus-visible/cue:bg-primary group-focus-visible/cue:text-primary-foreground"
      >
        <PlayIcon className="size-3.5" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-medium">
            <span className="sr-only">Preview </span>
            {sound.name}
          </span>
          <span className="text-[11px] leading-4 font-normal whitespace-nowrap text-muted-foreground tabular-nums">
            {sound.length} ms · {sound.pitch} Hz
          </span>
        </span>
        <span className="text-xs leading-4 font-normal text-pretty text-muted-foreground">
          {sound.usedBy}
        </span>
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 96 28"
        className="ms-auto h-7 w-[72px] stroke-current text-muted-foreground/75 @min-[48rem]:w-24"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        <path d={path} />
        <path ref={sweep} d={path} className="text-primary-mark opacity-0" />
      </svg>
    </Button>
  )
}

function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <span className="w-28 shrink-0 text-[12px] text-muted-foreground">
        {label}
      </span>
      <div className="flex flex-1 flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

// Controls use the site setting. The app owns clipboard and deletion results.
export function SoundPlayground() {
  const [sound, setSound] = useSiteSetting("sound")
  const [confirming, setConfirming] = React.useState(false)
  const [deleted, setDeleted] = React.useState(false)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
    } catch {
      toast.add({ type: "error", description: "Couldn’t copy the link." })
      return
    }
    playSound("copy")
    toast.add({ description: "Link copied.", data: { sound: "none" } })
  }

  return (
    <DemoFrame
      className="flex-col items-stretch gap-5"
      caption={
        <span className="flex items-center justify-between gap-4">
          <span>
            Sounds are {sound ? "on" : "off"}. Every component here plays
            through <code>&lt;SoundEffects /&gt;</code>.
          </span>
          <span className="flex items-center gap-2">
            <Label htmlFor="sound-playground-toggle">Sound</Label>
            <Switch
              id="sound-playground-toggle"
              size="sm"
              checked={sound}
              onCheckedChange={(checked) => setSound(checked)}
            />
          </span>
        </span>
      }
    >
      <SoundEffects enabled={sound} />
      <Row label="Buttons">
        <Button>Save</Button>
        <Button variant="outline">Preview</Button>
        {deleted ? (
          <Button
            variant="outline"
            data-sound="none"
            onClick={() => {
              setDeleted(false)
              toast.add({
                type: "success",
                description: "Sample file restored.",
              })
            }}
          >
            Undo delete
          </Button>
        ) : (
          <Button variant="destructive" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        )}
        <Button variant="link">Learn more</Button>
        <Button variant="outline" disabled focusableWhenDisabled>
          Disabled
        </Button>
        <Button variant="secondary" data-sound="none" onClick={copyLink}>
          Copy link
        </Button>
      </Row>
      <Row label="Selection">
        <div className="flex items-center gap-2">
          <Checkbox id="sound-playground-checkbox" />
          <Label htmlFor="sound-playground-checkbox">Remember me</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="sound-playground-switch" defaultChecked />
          <Label htmlFor="sound-playground-switch">Notifications</Label>
        </div>
        <RadioGroup defaultValue="daily" className="flex gap-3">
          {["daily", "weekly"].map((value) => (
            <div key={value} className="flex items-center gap-2">
              <RadioGroupItem value={value} id={`sound-playground-${value}`} />
              <Label
                htmlFor={`sound-playground-${value}`}
                className="capitalize"
              >
                {value}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <Toggle variant="outline">Bold</Toggle>
        <ToggleGroup defaultValue={["left"]} variant="outline">
          <ToggleGroupItem value="left">Left</ToggleGroupItem>
          <ToggleGroupItem value="center">Center</ToggleGroupItem>
          <ToggleGroupItem value="right">Right</ToggleGroupItem>
        </ToggleGroup>
      </Row>
      <Row label="Navigation">
        <Tabs defaultValue="overview">
          <TabsList aria-label="Settings sections">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
          </TabsList>
        </Tabs>
        <Slider
          aria-label="Volume example"
          defaultValue={[40]}
          max={100}
          step={5}
          className="w-40"
        />
      </Row>
      <Row label="Surfaces">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            Menu
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40">
            <DropdownMenuGroup>
              <DropdownMenuItem>Profile</DropdownMenuItem>
              <DropdownMenuItem>Settings</DropdownMenuItem>
              <DropdownMenuItem>Sign out</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>
            Dialog
          </DialogTrigger>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Sounds</DialogTitle>
              <DialogDescription>
                A soft swell marks the opening. Close the dialog to hear the
                shorter return.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Close
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogTrigger
            disabled={deleted}
            render={<Button variant="outline" />}
          >
            Alert dialog
          </AlertDialogTrigger>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete the sample file?</AlertDialogTitle>
              <AlertDialogDescription>
                This only affects the playground. You can undo it in the Buttons
                row.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                data-sound="none"
                disabled={deleted}
                onClick={() => {
                  setDeleted(true)
                  setConfirming(false)
                  playSound("thud")
                  toast.add({
                    description: "Sample file deleted.",
                    data: { sound: "none" },
                  })
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>
            Sheet
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Sounds</SheetTitle>
              <SheetDescription>
                A soft catch marks the start of the slide. Listen for a shorter
                brush on the way out.
              </SheetDescription>
            </SheetHeader>
          </SheetContent>
        </Sheet>
      </Row>
      <Row label="Disclosure">
        <Accordion className="w-full max-w-sm">
          <AccordionItem value="what">
            <AccordionTrigger>What plays here?</AccordionTrigger>
            <AccordionContent>
              Accordions unfold upward as they open and fold back as they close.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Row>
      <Row label="Toasts">
        <Button
          variant="outline"
          onClick={() => toast.add({ description: "Your export is ready." })}
        >
          Info
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.add({ type: "success", description: "Changes saved." })
          }
        >
          Success
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.add({ type: "warning", description: "Storage is 90% full." })
          }
        >
          Warning
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.add({ type: "error", description: "Upload failed." })
          }
        >
          Error
        </Button>
      </Row>
    </DemoFrame>
  )
}
