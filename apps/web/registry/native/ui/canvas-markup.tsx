// Draws a wireframe's markup with the real components: the same names the
// exported code imports. Nothing here knows about the canvas.
import * as React from "react"
import {
  ArrowLeftIcon,
  BellIcon,
  CalendarIcon,
  ChartColumnIcon,
  ChevronRightIcon,
  ClockIcon,
  CreditCardIcon,
  FileTextIcon,
  GiftIcon,
  HeartIcon,
  HouseIcon,
  ImageIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
  PackageIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  ShoppingBagIcon,
  StarIcon,
  TagIcon,
  TruckIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import {
  type CanvasMarkup,
  type CanvasMarkupElement,
  isMarkup,
} from "@/registry/fabricator/shared/lib/canvas-markup-model"
import { type WireframeIcon } from "@/registry/fabricator/shared/lib/canvas-wireframe-elements"
import { CanvasPicture } from "@/registry/native/lib/canvas-picture"
import { Alert, AlertDescription, AlertTitle } from "@/registry/native/ui/alert"
import { Avatar } from "@/registry/native/ui/avatar"
import { Badge } from "@/registry/native/ui/badge"
import { BottomNav, BottomNavItem } from "@/registry/native/ui/bottom-nav"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/registry/native/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Separator } from "@/registry/native/ui/separator"
import { Switch } from "@/registry/native/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/native/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/registry/native/ui/tabs"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

/** The icons an element can show, by their Fabricator Icons name. */
const GLYPHS: Record<WireframeIcon, React.ReactElement> = {
  house: <HouseIcon />,
  search: <SearchIcon />,
  "shopping-bag": <ShoppingBagIcon />,
  user: <UserIcon />,
  bell: <BellIcon />,
  calendar: <CalendarIcon />,
  mail: <MailIcon />,
  "credit-card": <CreditCardIcon />,
  package: <PackageIcon />,
  settings: <SettingsIcon />,
  plus: <PlusIcon />,
  star: <StarIcon />,
  heart: <HeartIcon />,
  clock: <ClockIcon />,
  "map-pin": <MapPinIcon />,
  truck: <TruckIcon />,
  "message-circle": <MessageCircleIcon />,
  "chart-column": <ChartColumnIcon />,
  "file-text": <FileTextIcon />,
  image: <ImageIcon />,
  tag: <TagIcon />,
  gift: <GiftIcon />,
  lock: <LockIcon />,
  "arrow-left": <ArrowLeftIcon />,
  "chevron-right": <ChevronRightIcon />,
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
}

/** The page's own tags, as the views that stand in for them. */
const VIEWS: Record<string, React.ElementType> = {
  p: Text,
  span: Text,
}

/** What the website's classes come to where they mean something else. */
const CLASSES: Record<string, string> = {
  "text-end": "text-right",
  // A bar at the foot of a screen is drawn over the page, not in it.
  sticky: "",
  "bottom-(--density-8)": "",
  "z-10": "",
}

type MarkupOptions = {
  /** Keeps each element's view, to find out where it is. */
  views?: Map<string, React.ComponentRef<typeof View>>
  /** Whether what opens a screen can be pressed. */
  isLinked?: (link: string) => boolean
  onOpen?: (link: string) => void
}

function getGlyph(name: unknown) {
  return Object.entries(GLYPHS).find(([glyph]) => glyph === name)?.[1]
}

function getClasses(className: unknown) {
  if (typeof className !== "string") return undefined
  return className
    .split(" ")
    .map((name) => CLASSES[name] ?? name)
    .filter(Boolean)
    .join(" ")
}

/** The props a component gets here, with the elements among them drawn. */
function getProps(
  { htmlFor: _label, ...props }: Readonly<Record<string, unknown>>,
  options: MarkupOptions
) {
  return Object.fromEntries(
    Object.entries(props).map(([name, value]) => [
      name,
      isMarkup(value)
        ? drawMarkup(value, options)
        : name === "className"
          ? getClasses(value)
          : value,
    ])
  )
}

/** Markup as React elements, each element's view kept by its id. */
function drawMarkup(
  markup: CanvasMarkup,
  options: MarkupOptions,
  key?: React.Key
): React.ReactNode {
  if (markup === null || typeof markup === "string") return markup
  const { tag, props = {}, children = [], element, link, draw, fill } = markup
  if (tag === "Icon") {
    const glyph = getGlyph(props.name)
    const className = getClasses(props.className)
    return className ? (
      <TextStyle key={key} className={className}>
        {glyph}
      </TextStyle>
    ) : (
      glyph && React.cloneElement(glyph, { key })
    )
  }
  if (tag === "img")
    return (
      <CanvasPicture
        key={key}
        source={String(props.src)}
        label={String(props.alt)}
        className="size-full"
      />
    )
  const { views } = options
  const ref =
    element && views
      ? (view: React.ComponentRef<typeof View> | null) => {
          if (view) views.set(element, view)
          else views.delete(element)
        }
      : undefined
  const inside = children.map((child, index) =>
    drawMarkup(child, options, index)
  )
  if (draw)
    return (
      <View key={key} ref={ref} collapsable={false} className={cn(fill)}>
        {draw(inside.length > 0 ? inside : undefined)}
      </View>
    )
  const isPressed = link !== undefined && options.isLinked?.(link)
  const open = isPressed ? () => options.onOpen?.(link) : undefined
  const Component = COMPONENTS[tag] ?? VIEWS[tag]
  if (!Component)
    return (
      <View
        key={key}
        ref={ref}
        collapsable={false}
        {...getProps(props, options)}
      >
        {renderTextChildren(inside)}
      </View>
    )
  return React.createElement(
    Component,
    {
      key,
      ref,
      ...getProps(props, options),
      // A row isn't a button until it opens something.
      ...(open && tag === "Item"
        ? {
            render: <Pressable accessibilityRole="button" onPress={open} />,
          }
        : open && { onPress: open }),
    },
    ...inside
  )
}

/** A screen's page, and the bar that stays at its foot. */
function splitPage({ children = [] }: CanvasMarkupElement) {
  const main = children.findIndex(
    (child) => isMarkup(child) && child.tag === "main"
  )
  return { page: children.slice(0, main + 1), foot: children.slice(main + 1) }
}

export { drawMarkup, GLYPHS, splitPage, type MarkupOptions }
