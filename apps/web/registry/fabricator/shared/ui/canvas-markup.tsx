"use client"

// Draws a wireframe's markup with the real components: the same names the
// exported code imports. Nothing here knows about the canvas.
import * as React from "react"
import { cn } from "cn"

import {
  type CanvasMarkup,
  isMarkup,
} from "@/registry/bases/__base__/lib/canvas-markup-model"
import { type WireframeIcon } from "@/registry/bases/__base__/lib/canvas-wireframe-elements"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/registry/bases/__base__/ui/alert"
import { Avatar } from "@/registry/bases/__base__/ui/avatar"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import {
  BottomNav,
  BottomNavItem,
} from "@/registry/bases/__base__/ui/bottom-nav"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/bases/__base__/ui/item"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/registry/bases/__base__/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Separator } from "@/registry/bases/__base__/ui/separator"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/bases/__base__/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/registry/bases/__base__/ui/tabs"
import { Text } from "@/registry/bases/__base__/ui/text"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** The icons an element can show, by their Fabricator Icons name. */
const GLYPHS: Record<
  WireframeIcon,
  React.ReactElement<{ className?: string }>
> = {
  house: (
    <IconPlaceholder
      lucide="HouseIcon"
      tabler="IconHome"
      hugeicons="Home01Icon"
      phosphor="HouseIcon"
      remixicon="RiHomeLine"
      aria-hidden
    />
  ),
  search: (
    <IconPlaceholder
      lucide="SearchIcon"
      tabler="IconSearch"
      hugeicons="Search01Icon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiSearchLine"
      aria-hidden
    />
  ),
  "shopping-bag": (
    <IconPlaceholder
      lucide="ShoppingBagIcon"
      tabler="IconShoppingBag"
      hugeicons="ShoppingBag01Icon"
      phosphor="HandbagIcon"
      remixicon="RiShoppingBagLine"
      aria-hidden
    />
  ),
  user: (
    <IconPlaceholder
      lucide="UserIcon"
      tabler="IconUser"
      hugeicons="UserIcon"
      phosphor="UserIcon"
      remixicon="RiUserLine"
      aria-hidden
    />
  ),
  bell: (
    <IconPlaceholder
      lucide="BellIcon"
      tabler="IconBell"
      hugeicons="Notification01Icon"
      phosphor="BellIcon"
      remixicon="RiNotification3Line"
      aria-hidden
    />
  ),
  calendar: (
    <IconPlaceholder
      lucide="CalendarIcon"
      tabler="IconCalendar"
      hugeicons="Calendar03Icon"
      phosphor="CalendarBlankIcon"
      remixicon="RiCalendarLine"
      aria-hidden
    />
  ),
  mail: (
    <IconPlaceholder
      lucide="MailIcon"
      tabler="IconMail"
      hugeicons="Mail01Icon"
      phosphor="EnvelopeSimpleIcon"
      remixicon="RiMailLine"
      aria-hidden
    />
  ),
  "credit-card": (
    <IconPlaceholder
      lucide="CreditCardIcon"
      tabler="IconCreditCard"
      hugeicons="CreditCardIcon"
      phosphor="CreditCardIcon"
      remixicon="RiBankCardLine"
      aria-hidden
    />
  ),
  package: (
    <IconPlaceholder
      lucide="PackageIcon"
      tabler="IconPackage"
      hugeicons="PackageIcon"
      phosphor="PackageIcon"
      remixicon="RiBox3Line"
      aria-hidden
    />
  ),
  settings: (
    <IconPlaceholder
      lucide="SettingsIcon"
      tabler="IconSettings"
      hugeicons="Settings01Icon"
      phosphor="GearSixIcon"
      remixicon="RiSettings3Line"
      aria-hidden
    />
  ),
  plus: (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
      aria-hidden
    />
  ),
  star: (
    <IconPlaceholder
      lucide="StarIcon"
      tabler="IconStar"
      hugeicons="StarIcon"
      phosphor="StarIcon"
      remixicon="RiStarLine"
      aria-hidden
    />
  ),
  heart: (
    <IconPlaceholder
      lucide="HeartIcon"
      tabler="IconHeart"
      hugeicons="FavouriteIcon"
      phosphor="HeartIcon"
      remixicon="RiHeartLine"
      aria-hidden
    />
  ),
  clock: (
    <IconPlaceholder
      lucide="ClockIcon"
      tabler="IconClock"
      hugeicons="Clock01Icon"
      phosphor="ClockIcon"
      remixicon="RiTimeLine"
      aria-hidden
    />
  ),
  "map-pin": (
    <IconPlaceholder
      lucide="MapPinIcon"
      tabler="IconMapPin"
      hugeicons="Location01Icon"
      phosphor="MapPinIcon"
      remixicon="RiMapPinLine"
      aria-hidden
    />
  ),
  truck: (
    <IconPlaceholder
      lucide="TruckIcon"
      tabler="IconTruck"
      hugeicons="DeliveryTruck01Icon"
      phosphor="TruckIcon"
      remixicon="RiTruckLine"
      aria-hidden
    />
  ),
  "message-circle": (
    <IconPlaceholder
      lucide="MessageCircleIcon"
      tabler="IconMessageCircle"
      hugeicons="Comment01Icon"
      phosphor="ChatCircleIcon"
      remixicon="RiChat1Line"
      aria-hidden
    />
  ),
  "chart-column": (
    <IconPlaceholder
      lucide="ChartColumnIcon"
      tabler="IconChartBar"
      hugeicons="ChartColumnIcon"
      phosphor="ChartBarIcon"
      remixicon="RiBarChart2Line"
      aria-hidden
    />
  ),
  "file-text": (
    <IconPlaceholder
      lucide="FileTextIcon"
      tabler="IconFileText"
      hugeicons="File02Icon"
      phosphor="FileTextIcon"
      remixicon="RiFileTextLine"
      aria-hidden
    />
  ),
  image: (
    <IconPlaceholder
      lucide="ImageIcon"
      tabler="IconPhoto"
      hugeicons="Image01Icon"
      phosphor="ImageIcon"
      remixicon="RiImageLine"
      aria-hidden
    />
  ),
  tag: (
    <IconPlaceholder
      lucide="TagIcon"
      tabler="IconTag"
      hugeicons="Tag01Icon"
      phosphor="TagIcon"
      remixicon="RiPriceTag3Line"
      aria-hidden
    />
  ),
  gift: (
    <IconPlaceholder
      lucide="GiftIcon"
      tabler="IconGift"
      hugeicons="GiftIcon"
      phosphor="GiftIcon"
      remixicon="RiGiftLine"
      aria-hidden
    />
  ),
  lock: (
    <IconPlaceholder
      lucide="LockIcon"
      tabler="IconLock"
      hugeicons="LockIcon"
      phosphor="LockSimpleIcon"
      remixicon="RiLockLine"
      aria-hidden
    />
  ),
  "arrow-left": (
    <IconPlaceholder
      lucide="ArrowLeftIcon"
      tabler="IconArrowLeft"
      hugeicons="ArrowLeft02Icon"
      phosphor="ArrowLeftIcon"
      remixicon="RiArrowLeftLine"
      aria-hidden
    />
  ),
  "chevron-right": (
    <IconPlaceholder
      lucide="ChevronRightIcon"
      tabler="IconChevronRight"
      hugeicons="ArrowRight01Icon"
      phosphor="CaretRightIcon"
      remixicon="RiArrowRightSLine"
      aria-hidden
    />
  ),
}

/** Every component a wireframe's markup names. */
const COMPONENTS: Record<string, React.ElementType> = {
  Alert,
  AlertDescription,
  AlertTitle,
  Avatar,
  Badge,
  BottomNav,
  BottomNavItem,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
  Progress,
  ProgressLabel,
  ProgressValue,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
  // A page has one main landmark, and it's the app's, not the drawn screen's.
  main: "div",
}

// The classes a screen's markup is written with. They're data there, printed
// as the app's own code, and `@fab-js/react` renames only the classes it finds
// in `cn()`: this is where it finds them.
const CLASSES: Record<string, string> = {
  "aspect-[3/4]": "aspect-[3/4]",
  "aspect-square": "aspect-square",
  "aspect-video": "aspect-video",
  "bg-muted": "bg-muted",
  border: "border",
  "border-dashed": "border-dashed",
  "bottom-(--density-8)": "bottom-(--density-8)",
  flex: "flex",
  "flex-1": "flex-1",
  "flex-col": "flex-col",
  "flex-row": "flex-row",
  "font-normal": "font-normal",
  "gap-(--density-12)": "gap-(--density-12)",
  "gap-(--density-16)": "gap-(--density-16)",
  "gap-(--density-24)": "gap-(--density-24)",
  "gap-(--density-8)": "gap-(--density-8)",
  "h-20": "h-20",
  "h-40": "h-40",
  "h-64": "h-64",
  "items-center": "items-center",
  "justify-between": "justify-between",
  "justify-center": "justify-center",
  "max-w-5xl": "max-w-5xl",
  "min-h-(--density-8)": "min-h-(--density-8)",
  "min-w-0": "min-w-0",
  "mx-auto": "mx-auto",
  "object-cover": "object-cover",
  "overflow-hidden": "overflow-hidden",
  "p-(--density-16)": "p-(--density-16)",
  "p-(--density-32)": "p-(--density-32)",
  "ps-(--density-8)": "ps-(--density-8)",
  "px-(--density-8)": "px-(--density-8)",
  "py-(--density-6)": "py-(--density-6)",
  "rounded-(--radius-surface)": "rounded-(--radius-surface)",
  "self-start": "self-start",
  "size-(--density-icon-16)": "size-(--density-icon-16)",
  "size-(--density-icon-20)": "size-(--density-icon-20)",
  "size-full": "size-full",
  sticky: "sticky",
  "text-end": "text-end",
  "text-muted-foreground": "text-muted-foreground",
  "w-full": "w-full",
  "z-10": "z-10",
}

/** Classes from the markup, as this library ships them; an app's own pass. */
function getClasses(classes: unknown) {
  if (typeof classes !== "string") return undefined
  return cn(
    classes
      .split(/\s+/)
      .map((name) => (Object.hasOwn(CLASSES, name) ? cn(CLASSES[name]) : name))
  )
}

type MarkupOptions = {
  /** Goes before every id, so two drawings of a screen don't share one. */
  prefix: string
  /** Whether what opens a screen can be pressed. */
  isLinked?: (link: string) => boolean
}

function getGlyph(name: unknown) {
  return Object.entries(GLYPHS).find(([glyph]) => glyph === name)?.[1]
}

/** The props a component gets: elements drawn, and ids of this drawing's own. */
function getProps(
  props: Readonly<Record<string, unknown>>,
  options: MarkupOptions
) {
  return Object.fromEntries(
    Object.entries(props).map(([name, value]) => [
      name,
      isMarkup(value)
        ? drawMarkup(value, options)
        : name === "className"
          ? getClasses(value)
          : (name === "id" || name === "htmlFor") && typeof value === "string"
            ? `${options.prefix}${value}`
            : value,
    ])
  )
}

/**
 * Markup as React elements. What an element of the wireframe draws carries
 * its id as `data-element-id`, and what opens a screen its port as
 * `data-link`.
 */
function drawMarkup(
  markup: CanvasMarkup,
  options: MarkupOptions,
  key?: React.Key
): React.ReactNode {
  if (markup === null || typeof markup === "string") return markup
  const { tag, props = {}, children = [], element, link, draw, fill } = markup
  if (tag === "Icon") {
    const glyph = getGlyph(props.name)
    return glyph
      ? React.cloneElement(glyph, {
          key,
          className: getClasses(props.className),
        })
      : null
  }
  const inside = children.map((child, index) =>
    drawMarkup(child, options, index)
  )
  if (draw)
    return (
      <div key={key} data-element-id={element} className={getClasses(fill)}>
        {draw(inside.length > 0 ? inside : undefined)}
      </div>
    )
  const isPressed = link !== undefined && options.isLinked?.(link)
  return React.createElement(
    COMPONENTS[tag] ?? tag,
    {
      key,
      ...getProps(props, options),
      // A row isn't a button until it opens something.
      ...(isPressed && tag === "Item" && { render: <button type="button" /> }),
      "data-element-id": element,
      "data-link": link,
    },
    ...inside
  )
}

export { drawMarkup, GLYPHS }
