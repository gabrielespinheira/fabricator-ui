"use client"

import * as React from "react"
import Link from "next/link"

import { ArrowUpRightIcon } from "@/lib/site-icons"
import { useSiteSettings } from "@/lib/site-settings"
import { cn } from "@/lib/utils"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Blueprint } from "@/styles/base-fabricator/ui/blueprint"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"

import { CATALOG, type CatalogEntry } from "./catalog"
import {
  CheckboxDemo,
  InputOTPDemo,
  RadioGroupDemo,
  SearchDemo,
  SliderDemo,
  SwitchDemo,
} from "./demos-forms"
import {
  ComboboxDemo,
  CommandDemo,
  DropdownDemo,
  SelectDemo,
} from "./demos-menus"
import {
  AccordionDemo,
  AlertDialogDemo,
  ButtonDemo,
  CalendarDemo,
  ProgressDemo,
  TableDemo,
  TabsDemo,
  ToastDemo,
  ToggleGroupDemo,
  TooltipDemo,
} from "./demos-other"

export type GalleryItem = {
  /** Component docs slug. */
  slug: string
  title: string
  /** Card height on multi-column layouts. */
  height: "sm" | "md" | "lg"
  isNew?: boolean
} & (
  | { Demo: React.ComponentType; entry?: never }
  | { entry: CatalogEntry; Demo?: never }
)

// Featured order. Columns fill top to bottom, so heights alternate to keep the
// three columns roughly level.
const ITEMS: GalleryItem[] = [
  {
    slug: "dropdown-menu",
    title: "Dropdown Menu",
    height: "sm",
    isNew: true,
    Demo: DropdownDemo,
  },
  {
    slug: "tabs",
    title: "Tabs",
    height: "sm",
    isNew: true,
    Demo: TabsDemo,
  },
  {
    slug: "switch",
    title: "Switch",
    height: "md",
    Demo: SwitchDemo,
  },
  {
    slug: "slider",
    title: "Slider",
    height: "sm",
    Demo: SliderDemo,
  },
  {
    slug: "toast",
    title: "Toast",
    height: "sm",
    Demo: ToastDemo,
  },
  {
    slug: "command",
    title: "Command",
    height: "lg",
    isNew: true,
    Demo: CommandDemo,
  },
  {
    slug: "radio-group",
    title: "Radio Group",
    height: "md",
    Demo: RadioGroupDemo,
  },
  {
    slug: "toggle-group",
    title: "Toggle Group",
    height: "md",
    isNew: true,
    Demo: ToggleGroupDemo,
  },
  {
    slug: "select",
    title: "Select",
    height: "sm",
    isNew: true,
    Demo: SelectDemo,
  },
  {
    slug: "table",
    title: "Table",
    height: "md",
    isNew: true,
    Demo: TableDemo,
  },
  {
    slug: "input-otp",
    title: "Input OTP",
    height: "sm",
    Demo: InputOTPDemo,
  },
  {
    slug: "calendar",
    title: "Calendar",
    height: "lg",
    Demo: CalendarDemo,
  },
  {
    slug: "checkbox",
    title: "Checkbox",
    height: "md",
    Demo: CheckboxDemo,
  },
  {
    slug: "tooltip",
    title: "Tooltip",
    height: "sm",
    Demo: TooltipDemo,
  },
  {
    slug: "accordion",
    title: "Accordion",
    height: "md",
    isNew: true,
    Demo: AccordionDemo,
  },
  {
    slug: "combobox",
    title: "Combobox",
    height: "sm",
    isNew: true,
    Demo: ComboboxDemo,
  },
  {
    slug: "progress",
    title: "Progress",
    height: "sm",
    Demo: ProgressDemo,
  },
  {
    slug: "alert-dialog",
    title: "Alert Dialog",
    height: "sm",
    Demo: AlertDialogDemo,
  },
  {
    slug: "input-group",
    title: "Input Group",
    height: "sm",
    Demo: SearchDemo,
  },
  {
    slug: "button",
    title: "Button",
    height: "md",
    Demo: ButtonDemo,
  },
]

// Curated demos first, then the catalog. App frames, their navigation, the
// data table and the media players stay on their docs pages.
export const GALLERY_ITEMS: GalleryItem[] = [
  ...ITEMS,
  ...CATALOG.map((entry) => ({
    slug: entry.slug,
    title: entry.title,
    height: entry.height,
    entry,
  })),
]

const HEIGHT_PX = { sm: 300, md: 360, lg: 420 }

/**
 * A card of the homepage's field. Its height is fixed, so the field's loop
 * never moves as demos arrive, and the browser skips a card's layout, paint
 * and animations while it is out of the field's view.
 */
export function GalleryCard({ item }: { item: GalleryItem }) {
  const href =
    item.slug === "scroll-area"
      ? "/docs/foundations/scroll"
      : `/docs/components/${item.slug}`

  return (
    <article
      className="group/card relative flex h-(--card-height) shrink-0 items-center-safe justify-center overflow-hidden rounded-[28px] bg-surface-3 px-6 pt-16 pb-12 shadow-surface-1 [content-visibility:auto] md:py-12 dark:bg-surface-2 dark:shadow-surface-2"
      style={
        {
          "--card-height": `${HEIGHT_PX[item.height]}px`,
        } as React.CSSProperties
      }
    >
      <Badge
        variant="secondary"
        className="absolute top-4 left-4 z-10"
        render={<Link href={href} />}
      >
        {item.isNew && (
          <span aria-hidden className="size-1.5 rounded-full bg-info-mark" />
        )}
        {item.title}
        {item.isNew && <span className="sr-only">(new)</span>}
      </Badge>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${item.title} docs`}
        className="absolute top-4 right-4 z-10 opacity-0 group-focus-within/card:opacity-100 group-hover/card:opacity-100 focus-visible:opacity-100"
        nativeButton={false}
        render={<Link href={href} />}
      >
        <ArrowUpRightIcon />
      </Button>
      <div className="flex w-full max-w-full min-w-0 items-center justify-center">
        <GalleryDemo item={item} />
      </div>
      {/* Tall demos start at the top and fade out at the bottom edge. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-surface-3 to-transparent dark:from-surface-2"
      />
    </article>
  )
}

/** A card's demo: a hand-built one at once, a catalog one as it nears the view. */
export function GalleryDemo({ item }: { item: GalleryItem }) {
  if (item.Demo) {
    return (
      <SketchIn slug={item.slug}>
        <item.Demo />
      </SketchIn>
    )
  }
  return <LazyDemo slug={item.slug} entry={item.entry} />
}

/**
 * Mounts a catalog demo once its card comes near the viewport, so the page
 * downloads each demo's code only when it is about to be seen.
 */
function LazyDemo({ slug, entry }: { slug: string; entry: CatalogEntry }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([observed]) => {
        if (observed?.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: "800px 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const { Demo } = entry
  const placeholder = <DemoPlaceholder />
  return (
    <div
      ref={ref}
      className="flex w-full max-w-full min-w-0 items-center justify-center"
    >
      {visible ? (
        <DemoBoundary fallback={placeholder}>
          <React.Suspense fallback={placeholder}>
            <SketchIn slug={slug}>
              <Demo />
            </SketchIn>
          </React.Suspense>
        </DemoBoundary>
      ) : (
        <DemoPlaceholder isResting />
      )}
    </div>
  )
}

/**
 * A card's box while its demo loads: one quiet block filling the card under
 * its title, shown only once the wait passes 300ms (DESIGN.md, Loading). It
 * takes no height, so the card keeps the size it was given. `isResting` holds
 * its pulse, for a card too far from the view to be loading yet.
 */
export function DemoPlaceholder({
  isResting = false,
}: {
  isResting?: boolean
}) {
  return (
    <Skeleton
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-3 top-14 animate-in rounded-[20px] delay-300 duration-300 fade-in-0 fill-mode-both",
        isResting &&
          "[--loader-animation:none] [--loader-control-animation:none] [--loader-trace:none]"
      )}
    />
  )
}

/**
 * With the Blueprint loader, a card's demo is sketched in as it comes into
 * view, once its code has loaded. The Blueprint card shows its own.
 */
function SketchIn({
  slug,
  children,
}: {
  slug: string
  children: React.ReactNode
}) {
  const { loader } = useSiteSettings()
  if (loader !== "blueprint" || slug === "blueprint") return children
  return (
    <Blueprint className="w-full min-w-0 *:data-[slot=blueprint-content]:flex *:data-[slot=blueprint-content]:w-full *:data-[slot=blueprint-content]:min-w-0 *:data-[slot=blueprint-content]:items-center *:data-[slot=blueprint-content]:justify-center">
      {children}
    </Blueprint>
  )
}

/** Keeps one failing demo from taking the whole gallery down. */
class DemoBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
