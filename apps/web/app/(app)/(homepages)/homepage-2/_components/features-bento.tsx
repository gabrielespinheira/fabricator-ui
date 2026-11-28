"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  CopyIcon,
  LinkIcon,
  MailIcon,
  MessageCircleIcon,
  PencilIcon,
  Share2Icon,
} from "@fabricator-ui/icons"
import * as AnimatedIcons from "@fabricator-ui/icons/animated"

import { cn } from "@/lib/utils"
import { FluidList } from "@/components/foundations/fluid-hover-demos"
import { getShapeStyle } from "@/components/foundations/radius-demos"
import { type RadiusShape } from "@/registry/fabricator/radius"
import { playSound, type SoundName } from "@/styles/base-fabricator/lib/sounds"
import { Blueprint } from "@/styles/base-fabricator/ui/blueprint"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"

function Tile({
  title,
  description,
  href,
  className,
  children,
}: {
  title: string
  description: string
  href: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <article
      className={cn(
        "group/tile flex min-h-[19rem] flex-col overflow-hidden rounded-[28px] bg-surface-2 shadow-surface-2",
        className
      )}
    >
      <div className="relative flex flex-1 items-center justify-center p-6">
        {children}
      </div>
      <div className="flex flex-col gap-1 px-6 pb-6">
        <h3 className="text-[15px] font-semibold">
          <Link
            href={href}
            className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {title}
          </Link>
        </h3>
        <p className="text-[14px] leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
    </article>
  )
}

const SHAPES: { value: RadiusShape; label: string }[] = [
  { value: "rounded", label: "Rounded" },
  { value: "squircle", label: "Squircle" },
  { value: "pill", label: "Pill" },
]

function ShapesDemo() {
  return (
    <div className="grid w-full max-w-md grid-cols-3 gap-3">
      {SHAPES.map(({ value, label }) => (
        <div
          key={value}
          style={getShapeStyle(value)}
          className="flex flex-col items-center gap-3 supports-[corner-shape:squircle]:[--radius-corner-scale:var(--radius-squircle-scale,1)]"
        >
          <div className="flex aspect-square w-full flex-col justify-end gap-2 rounded-(--radius-card) bg-surface-4 p-3 shadow-surface-4">
            <span className="h-2 w-2/3 rounded-full bg-active" />
            <span className="flex h-9 w-full items-center justify-center rounded-(--radius-control) bg-primary text-[12px] font-medium text-primary-foreground">
              Save
            </span>
          </div>
          <span className="text-[12px] text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  )
}

function SurfacesDemo() {
  return (
    <div className="relative h-52 w-80">
      {[1, 2, 3, 4, 5].map((level, index) => (
        <div
          key={level}
          style={{ top: index * 30, left: index * 34, zIndex: level }}
          className={cn(
            "absolute flex h-24 w-44 items-start rounded-2xl px-3 py-2 text-[12px] text-muted-foreground",
            level === 1 && "bg-surface-1 shadow-surface-1",
            level === 2 && "bg-surface-2 shadow-surface-2",
            level === 3 && "bg-surface-3 shadow-surface-3",
            level === 4 && "bg-surface-4 shadow-surface-4",
            level === 5 && "bg-surface-5 shadow-surface-5"
          )}
        >
          Level {level}
        </div>
      ))}
    </div>
  )
}

const SOUNDS: { label: string; sound: SoundName }[] = [
  { label: "Press", sound: "press" },
  { label: "Check", sound: "check" },
  { label: "Toggle", sound: "toggle-on" },
  { label: "Tick", sound: "tick" },
  { label: "Note", sound: "note" },
  { label: "Slide", sound: "slide-in" },
]

function SoundsDemo() {
  return (
    <div className="grid w-full max-w-xs grid-cols-3 gap-2">
      {SOUNDS.map(({ label, sound }) => (
        <Button
          key={sound}
          variant="outline"
          // Pressing a pad asks to hear it, even with the site's sounds off.
          onClick={() => playSound(sound, { force: true })}
        >
          {label}
        </Button>
      ))}
    </div>
  )
}

function SubmenuDemo() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        Open the menu
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <PencilIcon />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Share2Icon />
              Share
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-44">
              <DropdownMenuItem>
                <LinkIcon />
                Copy link
              </DropdownMenuItem>
              <DropdownMenuItem>
                <MailIcon />
                Email
              </DropdownMenuItem>
              <DropdownMenuItem>
                <MessageCircleIcon />
                Message
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem>
            <CopyIcon />
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuItem>
            <ArchiveIcon />
            Archive
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const ROWS = Array.from(
  { length: 14 },
  (_, index) => `Invoice #${1040 + index}`
)

function ScrollFadeDemo() {
  return (
    <div
      role="region"
      aria-label="Invoices"
      tabIndex={0}
      className="h-48 w-full max-w-xs scroll-fade overflow-y-auto rounded-2xl bg-surface-3 p-1 shadow-surface-3 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      {ROWS.map((row) => (
        <div
          key={row}
          className="flex h-9 items-center justify-between rounded-lg px-3 text-[13px]"
        >
          {row}
          <span className="text-muted-foreground tabular-nums">$240.00</span>
        </div>
      ))}
    </div>
  )
}

function BlueprintDemo() {
  const [run, setRun] = React.useState(0)
  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-4">
      <Blueprint key={run} className="w-full">
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-3 p-4 shadow-surface-3">
          <div className="flex items-center gap-3">
            <span className="size-9 rounded-full bg-active" />
            <div className="flex flex-col">
              <span className="text-[13px] font-medium">Weekly digest</span>
              <span className="text-[12px] text-muted-foreground">
                12 updates since Monday
              </span>
            </div>
          </div>
          <Button size="sm" className="self-start">
            Read it
          </Button>
        </div>
      </Blueprint>
      <Button variant="ghost" size="sm" onClick={() => setRun(run + 1)}>
        Sketch it again
      </Button>
    </div>
  )
}

const ICONS = [
  AnimatedIcons.BellIcon,
  AnimatedIcons.SearchIcon,
  AnimatedIcons.MailIcon,
  AnimatedIcons.CalendarIcon,
  AnimatedIcons.HeartIcon,
  AnimatedIcons.StarIcon,
  AnimatedIcons.FolderIcon,
  AnimatedIcons.SettingsIcon,
  AnimatedIcons.SparklesIcon,
  AnimatedIcons.MessageCircleIcon,
]

function IconCell({ icon: Icon }: { icon: (typeof ICONS)[number] }) {
  const iconRef = React.useRef<AnimatedIcons.AnimatedIconHandle>(null)
  return (
    <span
      onPointerEnter={() => iconRef.current?.startAnimation()}
      className="flex aspect-square items-center justify-center rounded-xl text-foreground transition-colors duration-feedback ease-feedback hover:bg-hover"
    >
      <Icon ref={iconRef} variant="duotone" size={26} />
    </span>
  )
}

function IconsDemo() {
  return (
    <div
      aria-hidden="true"
      className="grid w-full max-w-md grid-cols-5 gap-1 rounded-2xl bg-surface-3 p-2 shadow-surface-3"
    >
      {ICONS.map((icon, index) => (
        <IconCell key={index} icon={icon} />
      ))}
    </div>
  )
}

export function FeaturesBento() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Tile
        title="Fluid hover"
        description="One highlight glides to the row nearest the pointer, in menus, tabs, tables and the sidebar."
        href="/docs/foundations/fluid-hover"
        className="lg:row-span-2"
      >
        <FluidList
          items={["Inbox", "Drafts", "Sent", "Archive", "Spam", "Trash"]}
          className="w-full max-w-56"
        />
      </Tile>
      <Tile
        title="Squircle corners"
        description="Rounded, Squircle or Pill, chosen once. Nested corners stay concentric."
        href="/docs/foundations/radius"
        className="lg:col-span-2"
      >
        <ShapesDemo />
      </Tile>
      <Tile
        title="Sounds"
        description="32 quiet sounds, synthesized as they play. No audio files."
        href="/docs/foundations/sounds"
      >
        <SoundsDemo />
      </Tile>
      <Tile
        title="Safe submenus"
        description="Head for a submenu on a diagonal and the rows on the way wait."
        href="/docs/components/base/dropdown-menu"
      >
        <SubmenuDemo />
      </Tile>
      <Tile
        title="Surfaces"
        description="Eight heights, each with its own shadow, so layers separate without lines."
        href="/docs/foundations/colors#surfaces"
        className="lg:col-span-2"
      >
        <SurfacesDemo />
      </Tile>
      <Tile
        title="Scroll fade"
        description="Edges dissolve where more content waits. One class, no JavaScript."
        href="/docs/utils/scroll-fade"
      >
        <ScrollFadeDemo />
      </Tile>
      <Tile
        title="Blueprint"
        description="Components sketch themselves in while their data loads."
        href="/docs/components/base/blueprint"
      >
        <BlueprintDemo />
      </Tile>
      <Tile
        title="Animated icons"
        description="Every icon plays on hover, in Outline, Fill and Duotone."
        href="/docs/icons/animated"
        className="lg:col-span-2"
      >
        <IconsDemo />
      </Tile>
    </div>
  )
}
