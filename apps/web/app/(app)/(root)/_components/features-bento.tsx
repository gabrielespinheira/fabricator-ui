"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  BellRingIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  ExternalLinkIcon,
  FolderInputIcon,
  LinkIcon,
  ListIcon,
  MailIcon,
  MessageCircleIcon,
  MousePointer2Icon,
  MousePointerClickIcon,
  PanelRightOpenIcon,
  PencilIcon,
  Share2Icon,
  SquareCheckIcon,
  TagIcon,
  ToggleRightIcon,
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
import { Progress } from "@/styles/base-fabricator/ui/progress"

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

const LEVELS: { level: number; name: string; className: string }[] = [
  { level: 1, name: "Page", className: "bg-surface-1 shadow-surface-1" },
  { level: 2, name: "Card", className: "bg-surface-2 shadow-surface-2" },
  { level: 3, name: "Menu", className: "bg-surface-3 shadow-surface-3" },
  { level: 4, name: "Tab", className: "bg-surface-4 shadow-surface-4" },
  { level: 5, name: "Dialog", className: "bg-surface-5 shadow-surface-5" },
]

// What lives at each height, drawn with the brand colour where the
// interface spends it: the action, the selection, progress.
function LevelContent({ level }: { level: number }) {
  if (level === 1)
    return (
      <div className="flex flex-col gap-1.5">
        <span className="h-2 w-16 rounded-full bg-primary" />
        <span className="h-1.5 w-24 rounded-full bg-active" />
        <span className="h-1.5 w-20 rounded-full bg-active" />
      </div>
    )
  if (level === 2)
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[15px] font-semibold text-foreground tabular-nums">
          $48,290
        </span>
        <Progress value={68} aria-label="Quarter target" />
      </div>
    )
  if (level === 3)
    return (
      <div className="flex flex-col gap-0.5 text-[12px] text-foreground">
        <span className="flex items-center justify-between rounded-md bg-primary/12 px-1.5 py-0.5 text-primary-text">
          Weekly
          <CheckIcon aria-hidden="true" className="size-3.5" />
        </span>
        <span className="px-1.5 py-0.5 text-muted-foreground">Monthly</span>
      </div>
    )
  if (level === 4)
    return (
      <div className="flex gap-1 rounded-lg bg-active p-0.5 text-[11px]">
        <span className="flex-1 rounded-md bg-primary px-2 py-0.5 text-center font-medium text-primary-foreground">
          Plan
        </span>
        <span className="flex-1 px-2 py-0.5 text-center text-foreground/75">
          Usage
        </span>
      </div>
    )
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12px] text-foreground">Publish the report?</span>
      <span className="self-start rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground">
        Publish
      </span>
    </div>
  )
}

// Five heights side by side, each a step higher than the last, so every
// level shows its own shadow and what it holds. Narrow tiles show the top
// three.
function SurfacesDemo() {
  return (
    <div aria-hidden="true" className="@container w-full max-w-[42rem]">
      <div className="grid grid-cols-3 items-end gap-3 @lg:grid-cols-5">
        {LEVELS.map(({ level, name, className }) => (
          <div
            key={level}
            style={{ marginBottom: `${(level - 1) * 0.75}rem` }}
            className={cn(
              "flex h-32 flex-col justify-between rounded-2xl p-3",
              level < 3 && "hidden @lg:flex",
              className
            )}
          >
            <span className="text-[11px] text-muted-foreground">
              {level} · {name}
            </span>
            <LevelContent level={level} />
          </div>
        ))}
      </div>
    </div>
  )
}

const SOUNDS: {
  label: string
  usedBy: string
  sound: SoundName
  icon: React.ComponentType
}[] = [
  {
    label: "Press",
    usedBy: "Buttons",
    sound: "press",
    icon: MousePointerClickIcon,
  },
  {
    label: "Check",
    usedBy: "Checkboxes",
    sound: "check",
    icon: SquareCheckIcon,
  },
  {
    label: "Toggle",
    usedBy: "Switches",
    sound: "toggle-on",
    icon: ToggleRightIcon,
  },
  { label: "Tick", usedBy: "Menu rows", sound: "tick", icon: ListIcon },
  { label: "Select", usedBy: "Tabs", sound: "note", icon: BellRingIcon },
  {
    label: "Slide",
    usedBy: "Sheets",
    sound: "slide-in",
    icon: PanelRightOpenIcon,
  },
]

function SoundsDemo() {
  return (
    <div className="grid w-full max-w-sm grid-cols-3 gap-2">
      {SOUNDS.map(({ label, usedBy, sound, icon: Icon }) => (
        <button
          key={sound}
          type="button"
          data-sound="none"
          aria-label={`Preview ${label} ${usedBy}`}
          // Pressing a pad asks to hear it, even with the site's sounds off.
          onClick={() => playSound(sound, { force: true })}
          className="group/pad flex flex-col items-center gap-1.5 rounded-xl bg-surface-3 px-2 py-3 text-center shadow-surface-3 transition-[scale,background-color] duration-feedback ease-feedback outline-none hover:bg-surface-4 focus-visible:ring-2 focus-visible:ring-focus-ring active:scale-(--motion-press-scale)"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-primary/12 text-primary-text [&_svg]:size-4">
            <Icon aria-hidden="true" />
          </span>
          <span className="text-[13px] font-medium">{label}</span>
          <span className="text-[11px] text-muted-foreground">{usedBy}</span>
        </button>
      ))}
    </div>
  )
}

const AIM_ROWS = [
  { label: "Open", icon: ExternalLinkIcon },
  { label: "Duplicate", icon: CopyIcon },
  { label: "Share", icon: Share2Icon, hasSubmenu: true },
  { label: "Move to", icon: FolderInputIcon, hasSubmenu: true },
  { label: "Label", icon: TagIcon, hasSubmenu: true },
  { label: "Rename", icon: PencilIcon },
]

const AIM_ITEMS = ["Copy link", "Email", "Message", "Embed"]

// A still of the move: the pointer leaves Share on a diagonal, and the safe
// triangle (pointer to the submenu's near edge) keeps Move to and Label from
// taking over. Geometry in px: rows are 32 tall in a 4px inset, the menu is
// 152 wide and the submenu starts at 160.
function AimPicture() {
  return (
    <div
      aria-hidden="true"
      className="relative h-[13rem] w-[18.5rem] select-none"
    >
      <div className="absolute top-0 left-0 w-[9.5rem] rounded-xl bg-surface-3 p-1 shadow-surface-3">
        {AIM_ROWS.map(({ label, icon: Icon, hasSubmenu }) => (
          <div
            key={label}
            className={cn(
              "flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0",
              label === "Share" && "bg-hover text-foreground"
            )}
          >
            <Icon />
            <span className="flex-1 truncate">{label}</span>
            {hasSubmenu ? <ChevronRightIcon /> : null}
          </div>
        ))}
      </div>
      <div className="absolute top-16 left-40 w-[8.5rem] rounded-xl bg-surface-3 p-1 shadow-surface-3">
        {AIM_ITEMS.map((item) => (
          <div
            key={item}
            className={cn(
              "flex h-8 items-center rounded-lg px-2.5 text-[13px] text-muted-foreground",
              item === "Message" && "bg-hover text-foreground"
            )}
          >
            {item}
          </div>
        ))}
      </div>
      <svg className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <polygon
          points="112,86 160,64 160,200"
          strokeWidth={1}
          strokeLinejoin="round"
          className="fill-info/15 stroke-info"
        />
        <line
          x1={112}
          y1={86}
          x2={196}
          y2={148}
          strokeWidth={1.5}
          strokeDasharray="3 4"
          strokeLinecap="round"
          className="stroke-foreground/60"
        />
      </svg>
      <MousePointer2Icon className="absolute top-[84px] left-[110px] size-5 fill-foreground text-background" />
    </div>
  )
}

function SubmenuDemo() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        Try the real menu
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
        title="Surfaces"
        description="Eight heights, each with its own shadow, so layers separate without lines. Your brand colour marks the action and the selection at every height."
        href="/docs/foundations/colors#surfaces"
        className="lg:col-span-2"
      >
        <SurfacesDemo />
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
        description="Head for a submenu on a diagonal and the rows you cross wait, inside the triangle from the pointer to the submenu."
        href="/docs/components/dropdown-menu"
      >
        <div className="flex flex-col items-center gap-4">
          <AimPicture />
          <SubmenuDemo />
        </div>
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
        title="Scroll fade"
        description="Edges dissolve where more content waits. One class, no JavaScript."
        href="/docs/foundations/scroll#fading-edges"
      >
        <ScrollFadeDemo />
      </Tile>
      <Tile
        title="Blueprint"
        description="Components sketch themselves in while their data loads."
        href="/docs/foundations/loader#blueprint"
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
