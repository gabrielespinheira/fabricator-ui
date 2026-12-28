// The elements a wireframe's screens are built from: 24 of Fabricator's own
// components, each with the fields that change it and the markup it draws and
// exports as. One set for web and React Native.

import { type ReactNode } from "react"

import { type CanvasField } from "./canvas-kit-model"
import {
  type CanvasMarkup,
  type CanvasMarkupElement,
  el,
} from "./canvas-markup-model"
import { type CanvasData } from "./canvas-model"
import { getSafeImage } from "./canvas-safety"
import { createElementId } from "./canvas-wireframe-tree"

// MARK: Defining one

type CanvasElementContext = {
  /** The element's id, for what it names inside itself. */
  id: string
  /**
   * The classes that give it its share of the room: the whole width in a
   * column, an even part of a row, or nothing.
   */
  fill: string
  /** Whether a line goes from it, or from one of its links, to a screen. */
  isLinked: (link?: string) => boolean
}

type CanvasElementProps<TData extends CanvasData = CanvasData> = {
  id: string
  data: TData
  /** What it holds, drawn. */
  children?: ReactNode
}

type CanvasElementDefinition<TData extends CanvasData = CanvasData> = {
  type: string
  label: string
  description?: string
  icon?: ReactNode
  /** The group it's listed under. */
  group?: string
  keywords?: readonly string[]
  /** What a new one holds. */
  data?: TData
  fields?:
    | readonly CanvasField<TData>[]
    | { from(data: TData): readonly CanvasField<TData>[] }["from"]
  /** Holds other elements: any, or the types it names. */
  accepts?: true | readonly string[]
  /** How it lays out what it holds; a column when unset. */
  direction?: "row" | "column"
  /** Opens other screens: itself, or each of the things it names. */
  links?:
    | true
    | { from(data: TData): readonly { id: string; label: string }[] }["from"]
  /** Stays at the top or the bottom of its screen. */
  pinned?: "top" | "bottom"
  /** What it's called on the canvas: its text, usually. */
  getName?(data: TData): string
  /** What it draws and exports as. */
  markup?(
    data: TData,
    children: readonly CanvasMarkup[],
    context: CanvasElementContext
  ): CanvasMarkupElement
  /** A component of your own that draws it, given its fields as `data`. */
  component?: { render(props: CanvasElementProps<TData>): ReactNode }["render"]
  /** That component's name and module, for the code: `["SeatMap", "@/seats"]`. */
  code?: readonly [name: string, from: string]
}

/**
 * An element of your own for the wireframe kit: a component, the fields that
 * change it and where it's listed.
 */
function defineCanvasElement<TData extends CanvasData>(
  definition: CanvasElementDefinition<TData>
): CanvasElementDefinition {
  // Held in one list with every other; each is only given its own data.
  return definition as unknown as CanvasElementDefinition
}

// MARK: Words

const ELEMENT_TYPES = [
  "stack",
  "row",
  "card",
  "separator",
  "spacer",
  "heading",
  "text",
  "item",
  "total",
  "person",
  "badge",
  "image",
  "alert",
  "table",
  "progress",
  "placeholder",
  "button",
  "input",
  "select",
  "checkbox",
  "switch",
  "tabs",
  "top-bar",
  "bottom-nav",
] as const

type WireframeElementType = (typeof ELEMENT_TYPES)[number]

const ELEMENT_ICONS = [
  "house",
  "search",
  "shopping-bag",
  "user",
  "bell",
  "calendar",
  "mail",
  "credit-card",
  "package",
  "settings",
  "plus",
  "star",
  "heart",
  "clock",
  "map-pin",
  "truck",
  "message-circle",
  "chart-column",
  "file-text",
  "image",
  "tag",
  "gift",
  "lock",
  "arrow-left",
  "chevron-right",
] as const

type WireframeIcon = (typeof ELEMENT_ICONS)[number]

type ElementLabels = {
  elements: Record<WireframeElementType, string>
  groups: Record<
    "layout" | "words" | "content" | "inputs" | "navigation",
    string
  >
  text: string
  title: string
  description: string
  detail: string
  value: string
  icon: string
  noIcon: string
  icons: Record<WireframeIcon, string>
  gap: string
  size: string
  sizes: Record<"sm" | "md" | "lg", string>
  isEven: string
  isSpread: string
  look: string
  buttonLooks: Record<
    "default" | "outline" | "secondary" | "ghost" | "destructive",
    string
  >
  tone: string
  tones: Record<
    "default" | "info" | "success" | "warning" | "destructive",
    string
  >
  isMuted: string
  picture: string
  alt: string
  shape: string
  shapes: Record<"wide" | "square" | "tall", string>
  columns: string
  rows: string
  rowsHelp: string
  label: string
  placeholder: string
  kind: string
  kinds: Record<"text" | "email" | "password" | "number" | "multiline", string>
  options: string
  optionsHelp: string
  isOn: string
  tabs: string
  tab: string
  items: string
  selected: string
  hasBack: string
  back: string
  action: string
}

const ELEMENT_LABELS: ElementLabels = {
  elements: {
    stack: "Stack",
    row: "Row",
    card: "Card",
    separator: "Separator",
    spacer: "Spacer",
    heading: "Heading",
    text: "Text",
    item: "List row",
    total: "Total row",
    person: "Person",
    badge: "Badge",
    image: "Image",
    alert: "Alert",
    table: "Table",
    progress: "Progress",
    placeholder: "Placeholder",
    button: "Button",
    input: "Input",
    select: "Select",
    checkbox: "Checkbox",
    switch: "Switch",
    tabs: "Tabs",
    "top-bar": "Top bar",
    "bottom-nav": "Bottom nav",
  },
  groups: {
    layout: "Layout",
    words: "Words",
    content: "Content",
    inputs: "Inputs",
    navigation: "Navigation",
  },
  text: "Text",
  title: "Title",
  description: "Description",
  detail: "Detail",
  value: "Value",
  icon: "Icon",
  noIcon: "None",
  icons: {
    house: "Home",
    search: "Search",
    "shopping-bag": "Shopping bag",
    user: "Person",
    bell: "Bell",
    calendar: "Calendar",
    mail: "Mail",
    "credit-card": "Card",
    package: "Package",
    settings: "Settings",
    plus: "Plus",
    star: "Star",
    heart: "Heart",
    clock: "Clock",
    "map-pin": "Place",
    truck: "Delivery",
    "message-circle": "Message",
    "chart-column": "Chart",
    "file-text": "Document",
    image: "Picture",
    tag: "Tag",
    gift: "Gift",
    lock: "Lock",
    "arrow-left": "Back",
    "chevron-right": "Next",
  },
  gap: "Gap",
  size: "Size",
  sizes: { sm: "Small", md: "Medium", lg: "Large" },
  isEven: "Even widths",
  isSpread: "Push apart",
  look: "Style",
  buttonLooks: {
    default: "Filled",
    outline: "Outline",
    secondary: "Soft",
    ghost: "Ghost",
    destructive: "Danger",
  },
  tone: "Tone",
  tones: {
    default: "Neutral",
    info: "Info",
    success: "Good",
    warning: "Warning",
    destructive: "Problem",
  },
  isMuted: "Muted",
  picture: "Picture",
  alt: "What it shows",
  shape: "Shape",
  shapes: { wide: "Wide", square: "Square", tall: "Tall" },
  columns: "Columns",
  rows: "Rows",
  rowsHelp: "One row per line, with commas between cells.",
  label: "Label",
  placeholder: "Placeholder",
  kind: "Type",
  kinds: {
    text: "Text",
    email: "Email",
    password: "Password",
    number: "Number",
    multiline: "Several lines",
  },
  options: "Options",
  optionsHelp: "One option per line.",
  isOn: "On",
  tabs: "Tabs",
  tab: "Tab",
  items: "Tabs",
  selected: "Selected",
  hasBack: "Back button",
  back: "Back",
  action: "Action",
}

// MARK: Reading

const readString = (value: unknown, fallback = "") =>
  typeof value === "string" || typeof value === "number"
    ? String(value)
    : fallback

function readChoice<TValue extends string>(
  value: unknown,
  choices: readonly TValue[],
  fallback: TValue
): TValue {
  return choices.find((choice) => choice === value) ?? fallback
}

/** The lines someone typed, without the empty ones. */
const readLines = (value: unknown) =>
  readString(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

const readCells = (line: string) => line.split(",").map((cell) => cell.trim())

type Tab = { id: string; label: string; icon: string }

function readTabs(value: unknown): Tab[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: unknown, index): Tab[] => {
    if (typeof item !== "object" || item === null) return []
    const { id, label, icon } = item as Record<string, unknown>
    return [
      {
        id: readString(id, `tab-${index + 1}`),
        label: readString(label),
        icon: readString(icon, "star"),
      },
    ]
  })
}

const join = (...classes: (string | false)[]) =>
  classes.filter(Boolean).join(" ") || undefined

const SIZES = ["sm", "md", "lg"] as const
const GAPS = {
  sm: "gap-(--density-8)",
  md: "gap-(--density-16)",
  lg: "gap-(--density-24)",
}
const RATIOS = {
  wide: "aspect-video",
  square: "aspect-square",
  tall: "aspect-[3/4]",
}
const HEIGHTS = { sm: "h-20", md: "h-40", lg: "h-64" }

const readSize = (value: unknown) => readChoice(value, SIZES, "md")

// MARK: The elements

type ElementsPlatform = {
  /** Each element's icon in the library. */
  icons: Record<WireframeElementType, ReactNode>
  /** The icons an element can show, for the picker. */
  glyphs: Record<WireframeIcon, ReactNode>
}

function createElements(
  { icons, glyphs }: ElementsPlatform,
  labels: ElementLabels
): CanvasElementDefinition[] {
  const words = labels.elements
  const { layout, content, inputs, navigation } = labels.groups
  const toOptions = <TValue extends string>(names: Record<TValue, string>) =>
    Object.entries<string>(names).map(([value, label]) => ({ value, label }))
  const text = (name: string, label = labels.text) =>
    ({ type: "text", name, label }) as const
  const flag = (name: string, label: string) =>
    ({ type: "switch", name, label }) as const
  const choice = (name: string, label: string, names: Record<string, string>) =>
    ({ type: "segmented", name, label, options: toOptions(names) }) as const
  const picker = (name: string, label: string, names: Record<string, string>) =>
    ({ type: "select", name, label, options: toOptions(names) }) as const
  const glyph = (name = "icon", label = labels.icon, isOptional = true) =>
    ({
      type: "select",
      name,
      label,
      options: [
        ...(isOptional ? [{ value: "none", label: labels.noIcon }] : []),
        ...ELEMENT_ICONS.map((value) => ({
          value,
          label: labels.icons[value],
          icon: glyphs[value],
        })),
      ],
    }) as const
  const getIcon = (value: unknown) =>
    ELEMENT_ICONS.find((name) => name === value)

  /** A field's label over its control. */
  const field = (
    label: string,
    control: CanvasMarkupElement,
    { id, fill }: CanvasElementContext
  ) =>
    el(
      "Field",
      { className: join(fill) },
      label ? el("FieldLabel", { htmlFor: id }, label) : null,
      control
    )

  const elements: (Omit<CanvasElementDefinition, "type" | "label" | "icon"> & {
    type: WireframeElementType
  })[] = [
    {
      type: "stack",
      group: layout,
      keywords: ["column", "group", "vertical"],
      data: { gap: "md" },
      accepts: true,
      fields: [picker("gap", labels.gap, labels.sizes)],
      markup: ({ gap }, children, { fill }) =>
        el(
          "div",
          { className: join("flex flex-col", GAPS[readSize(gap)], fill) },
          ...children
        ),
    },
    {
      type: "row",
      group: layout,
      keywords: ["columns", "horizontal", "side by side"],
      data: { gap: "sm", isEven: true },
      accepts: true,
      direction: "row",
      fields: [
        picker("gap", labels.gap, labels.sizes),
        flag("isEven", labels.isEven),
        flag("isSpread", labels.isSpread),
      ],
      markup: ({ gap, isSpread }, children, { fill }) =>
        el(
          "div",
          {
            className: join(
              "flex flex-row items-center",
              isSpread === true && "justify-between",
              GAPS[readSize(gap)],
              fill
            ),
          },
          ...children
        ),
    },
    {
      type: "card",
      group: layout,
      keywords: ["box", "panel", "section"],
      data: { title: "Title", description: "" },
      accepts: true,
      fields: [
        text("title", labels.title),
        text("description", labels.description),
      ],
      markup: ({ title, description }, children, { fill }) => {
        const name = readString(title)
        const about = readString(description)
        return el(
          "Card",
          { className: join(fill) },
          name || about
            ? el(
                "CardHeader",
                {},
                name ? el("CardTitle", {}, name) : null,
                about ? el("CardDescription", {}, about) : null
              )
            : null,
          children.length > 0
            ? el(
                "CardContent",
                { className: "flex flex-col gap-(--density-12)" },
                ...children
              )
            : null
        )
      },
    },
    {
      type: "separator",
      group: layout,
      keywords: ["divider", "line", "rule"],
      markup: () => el("Separator"),
    },
    {
      type: "spacer",
      group: layout,
      keywords: ["space", "push", "gap"],
      markup: () => el("div", { className: "min-h-(--density-8) flex-1" }),
    },
    {
      type: "heading",
      group: labels.groups.words,
      keywords: ["title", "h1", "h2"],
      data: { text: "Heading", size: "lg" },
      fields: [text("text"), picker("size", labels.size, labels.sizes)],
      markup: ({ text: value, size }, _, { fill }) =>
        el(
          "Text",
          {
            variant: { sm: "h4", md: "h3", lg: "h2" }[
              readChoice(size, SIZES, "lg")
            ],
            className: join(fill),
          },
          readString(value)
        ),
    },
    {
      type: "text",
      group: labels.groups.words,
      keywords: ["paragraph", "copy", "label"],
      data: { text: "A short explanation for the person.", isMuted: true },
      fields: [
        { type: "textarea", name: "text", label: labels.text },
        flag("isMuted", labels.isMuted),
      ],
      markup: ({ text: value, isMuted }, _, { fill }) =>
        el(
          "Text",
          {
            tone: isMuted === true ? "muted" : undefined,
            className: join(fill),
          },
          readString(value)
        ),
    },
    {
      type: "item",
      group: content,
      keywords: ["list", "cell", "product", "link"],
      data: { icon: "none", title: "Item", detail: "Detail", value: "" },
      links: true,
      fields: [
        glyph(),
        text("title", labels.title),
        text("detail", labels.detail),
        text("value", labels.value),
      ],
      getName: ({ title }) => readString(title),
      markup: ({ icon, title, detail, value }, _, { id, fill, isLinked }) => {
        const name = getIcon(icon)
        const amount = readString(value)
        const about = readString(detail)
        const hasLink = isLinked()
        return {
          ...el(
            "Item",
            { variant: "outline", className: join(fill) },
            name
              ? el("ItemMedia", { variant: "icon" }, el("Icon", { name }))
              : null,
            el(
              "ItemContent",
              {},
              el("ItemTitle", {}, readString(title)),
              about ? el("ItemDescription", {}, about) : null
            ),
            amount || hasLink
              ? el(
                  "ItemActions",
                  {},
                  amount
                    ? el("Text", { weight: "medium", tabular: true }, amount)
                    : null,
                  hasLink
                    ? el("Icon", {
                        name: "chevron-right",
                        className:
                          "size-(--density-icon-16) text-muted-foreground",
                      })
                    : null
                )
              : null
          ),
          link: id,
        }
      },
    },
    {
      type: "total",
      group: content,
      keywords: ["sum", "price", "key", "value", "summary"],
      data: { text: "Total", value: "$0.00" },
      fields: [text("text", labels.label), text("value", labels.value)],
      markup: ({ text: value, value: amount }, _, { fill }) =>
        el(
          "div",
          {
            className: join(
              "flex flex-row items-center justify-between gap-(--density-16)",
              fill
            ),
          },
          el("Text", { weight: "medium" }, readString(value)),
          el("Text", { weight: "medium", tabular: true }, readString(amount))
        ),
    },
    {
      type: "person",
      group: content,
      keywords: ["avatar", "user", "profile", "author"],
      data: { title: "Maya Chen", detail: "Operations" },
      fields: [text("title", labels.title), text("detail", labels.detail)],
      getName: ({ title }) => readString(title),
      markup: ({ title, detail }, _, { fill }) => {
        const name = readString(title)
        const about = readString(detail)
        return el(
          "div",
          {
            className: join(
              "flex flex-row items-center gap-(--density-12)",
              fill
            ),
          },
          el("Avatar", { alt: "", fallback: getInitials(name) }),
          el(
            "div",
            { className: "flex min-w-0 flex-col" },
            el("Text", { weight: "medium" }, name),
            about ? el("Text", { variant: "sm", tone: "muted" }, about) : null
          )
        )
      },
    },
    {
      type: "badge",
      group: content,
      keywords: ["tag", "status", "chip"],
      data: { text: "New", tone: "info" },
      fields: [text("text"), picker("tone", labels.tone, labels.tones)],
      markup: ({ text: value, tone }) =>
        el(
          "Badge",
          { variant: readTone(tone, "secondary"), className: "self-start" },
          readString(value)
        ),
    },
    {
      type: "image",
      group: content,
      keywords: ["picture", "photo", "media", "map"],
      data: { alt: "", shape: "wide", src: "" },
      fields: [
        { type: "image", name: "src", label: labels.picture },
        text("alt", labels.alt),
        choice("shape", labels.shape, labels.shapes),
      ],
      getName: ({ alt }) => readString(alt),
      markup: ({ src, alt, shape }, _, { fill }) => {
        const ratio =
          RATIOS[readChoice(shape, ["wide", "square", "tall"], "wide")]
        const address = getSafeImage(src)
        const name = readString(alt)
        const box = "overflow-hidden rounded-(--radius-surface) bg-muted"
        return address
          ? el(
              "div",
              { className: join(ratio, box, fill) },
              el("img", {
                src: address,
                alt: name,
                className: "size-full object-cover",
              })
            )
          : el(
              "div",
              {
                className: join(
                  "flex items-center justify-center",
                  ratio,
                  box,
                  fill
                ),
              },
              el("Icon", {
                name: "image",
                className: "size-(--density-icon-20) text-muted-foreground",
              })
            )
      },
    },
    {
      type: "alert",
      group: content,
      keywords: ["message", "notice", "warning", "error"],
      data: {
        title: "Free delivery by Friday",
        description: "",
        tone: "info",
      },
      fields: [
        text("title", labels.title),
        text("description", labels.description),
        picker("tone", labels.tone, labels.tones),
      ],
      getName: ({ title }) => readString(title),
      markup: ({ title, description, tone }, _, { fill }) => {
        const about = readString(description)
        return el(
          "Alert",
          { variant: readTone(tone, "default"), className: join(fill) },
          el("AlertTitle", {}, readString(title)),
          about ? el("AlertDescription", {}, about) : null
        )
      },
    },
    {
      type: "table",
      group: content,
      keywords: ["grid", "data", "rows", "columns"],
      data: {
        columns: "Order, Status, Total",
        rows: "1042, Paid, $48.00\n1041, Refunded, $64.00\n1040, Paid, $112.00",
      },
      fields: [
        text("columns", labels.columns),
        {
          type: "textarea",
          name: "rows",
          label: labels.rows,
          description: labels.rowsHelp,
        },
      ],
      getName: ({ columns }) => readString(columns),
      markup: ({ columns, rows }, _, { fill }) => {
        const heads = readCells(readString(columns))
        // The last column is an amount as often as not, and lines up as one.
        const getAlign = (index: number) => ({
          className:
            index > 0 && index === heads.length - 1 ? "text-end" : undefined,
        })
        return el(
          "Table",
          { className: join(fill) },
          el(
            "TableHeader",
            {},
            el(
              "TableRow",
              {},
              ...heads.map((head, index) =>
                el("TableHead", getAlign(index), head)
              )
            )
          ),
          el(
            "TableBody",
            {},
            ...readLines(rows).map((line) => {
              const cells = readCells(line)
              return el(
                "TableRow",
                {},
                ...heads.map((_head, index) =>
                  el("TableCell", getAlign(index), cells[index] ?? "")
                )
              )
            })
          )
        )
      },
    },
    {
      type: "progress",
      group: content,
      keywords: ["bar", "loading", "percent", "goal"],
      data: { text: "Progress", value: 60 },
      fields: [
        text("text", labels.label),
        {
          type: "slider",
          name: "value",
          label: labels.value,
          min: 0,
          max: 100,
          step: 1,
        },
      ],
      markup: ({ text: value, value: amount }, _, { fill }) =>
        el(
          "Progress",
          {
            value: Math.min(100, Math.max(0, Number(amount) || 0)),
            className: join(fill),
          },
          el("ProgressLabel", {}, readString(value)),
          el("ProgressValue")
        ),
    },
    {
      type: "placeholder",
      group: content,
      keywords: ["later", "chart", "map", "box", "todo"],
      data: { text: "Chart goes here", size: "md" },
      fields: [
        text("text", labels.label),
        picker("size", labels.size, labels.sizes),
      ],
      markup: ({ text: value, size }, _, { fill }) =>
        el(
          "div",
          {
            className: join(
              "flex items-center justify-center rounded-(--radius-surface) border border-dashed p-(--density-16)",
              HEIGHTS[readSize(size)],
              fill
            ),
          },
          el("Text", { variant: "sm", tone: "muted" }, readString(value))
        ),
    },
    {
      type: "button",
      group: inputs,
      keywords: ["action", "submit", "link", "cta"],
      data: { text: "Continue", look: "default", size: "lg", icon: "none" },
      links: true,
      fields: [
        text("text", labels.label),
        picker("look", labels.look, labels.buttonLooks),
        picker("size", labels.size, labels.sizes),
        glyph(),
      ],
      markup: ({ text: value, look, size, icon }, _, { id, fill }) => {
        const name = getIcon(icon)
        const step = readSize(size)
        const variant = readChoice(
          look,
          ["default", "outline", "secondary", "ghost", "destructive"],
          "default"
        )
        return {
          ...el(
            "Button",
            {
              variant: variant === "default" ? undefined : variant,
              size: step === "md" ? undefined : step,
              className: join(fill),
            },
            name ? el("Icon", { name }) : null,
            readString(value)
          ),
          link: id,
        }
      },
    },
    {
      type: "input",
      group: inputs,
      keywords: ["field", "text", "form", "email", "password", "textarea"],
      data: { text: "Label", placeholder: "", kind: "text" },
      fields: [
        text("text", labels.label),
        text("placeholder", labels.placeholder),
        picker("kind", labels.kind, labels.kinds),
      ],
      markup: ({ text: value, placeholder, kind }, _, context) => {
        const type = readChoice(
          kind,
          ["text", "email", "password", "number", "multiline"],
          "text"
        )
        const props = {
          id: context.id,
          placeholder: readString(placeholder) || undefined,
        }
        return field(
          readString(value),
          type === "multiline"
            ? el("Textarea", props)
            : el("Input", {
                ...props,
                type: type === "text" ? undefined : type,
              }),
          context
        )
      },
    },
    {
      type: "select",
      group: inputs,
      keywords: ["dropdown", "options", "choose", "form"],
      data: { text: "Delivery", options: "Standard\nExpress\nPick up" },
      fields: [
        text("text", labels.label),
        {
          type: "textarea",
          name: "options",
          label: labels.options,
          description: labels.optionsHelp,
        },
      ],
      markup: ({ text: value, options }, _, context) => {
        const lines = readLines(options)
        return field(
          readString(value),
          el(
            "Select",
            { defaultValue: lines[0] },
            el(
              "SelectTrigger",
              { id: context.id, className: "w-full" },
              el("SelectValue")
            ),
            el(
              "SelectContent",
              {},
              ...lines.map((line) => el("SelectItem", { value: line }, line))
            )
          ),
          context
        )
      },
    },
    {
      type: "checkbox",
      group: inputs,
      keywords: ["tick", "agree", "form"],
      data: { text: "Send me the receipt", isOn: true },
      fields: [text("text", labels.label), flag("isOn", labels.isOn)],
      markup: ({ text: value, isOn }, _, { id, fill }) =>
        el(
          "Field",
          { orientation: "horizontal", className: join(fill) },
          el("Checkbox", { id, defaultChecked: isOn === true || undefined }),
          el(
            "FieldLabel",
            { htmlFor: id, className: "font-normal" },
            readString(value)
          )
        ),
    },
    {
      type: "switch",
      group: inputs,
      keywords: ["toggle", "setting", "on", "off"],
      data: { text: "Notifications", description: "", isOn: true },
      fields: [
        text("text", labels.label),
        text("description", labels.description),
        flag("isOn", labels.isOn),
      ],
      markup: ({ text: value, description, isOn }, _, { id, fill }) => {
        const about = readString(description)
        return el(
          "Field",
          { orientation: "horizontal", className: join(fill) },
          el(
            "FieldContent",
            {},
            el("FieldLabel", { htmlFor: id }, readString(value)),
            about ? el("FieldDescription", {}, about) : null
          ),
          el("Switch", { id, defaultChecked: isOn === true || undefined })
        )
      },
    },
    {
      type: "tabs",
      group: navigation,
      keywords: ["segmented", "switch", "sections"],
      data: {
        items: [
          { id: "one", label: "Card" },
          { id: "two", label: "Bank" },
        ],
      },
      fields: [
        {
          type: "list",
          name: "items",
          label: labels.tabs,
          itemName: labels.tab,
          fields: [text("label", labels.label)],
          getItemLabel: getTabName(labels.tab),
          createItem: () => ({ id: createElementId(), label: labels.tab }),
        },
      ],
      getName: ({ items }) =>
        readTabs(items)
          .map(({ label }) => label)
          .join(", "),
      markup: ({ items }, _, { fill }) => {
        const tabs = readTabs(items)
        return el(
          "Tabs",
          { defaultValue: tabs[0]?.id, className: join(fill) },
          el(
            "TabsList",
            { className: "w-full" },
            ...tabs.map(({ id, label }) =>
              el("TabsTrigger", { value: id }, label)
            )
          )
        )
      },
    },
    {
      type: "top-bar",
      group: navigation,
      keywords: ["header", "title", "back", "app bar"],
      data: { title: "Title", hasBack: true, action: "none" },
      pinned: "top",
      links: ({ hasBack, action }) => [
        ...(hasBack === true ? [{ id: "back", label: labels.back }] : []),
        ...(getIcon(action) ? [{ id: "action", label: labels.action }] : []),
      ],
      fields: [
        text("title", labels.title),
        flag("hasBack", labels.hasBack),
        glyph("action", labels.action),
      ],
      getName: ({ title }) => readString(title),
      markup: ({ title, hasBack, action }, _, { id }) => {
        const name = getIcon(action)
        const button = (link: string, label: string, icon: WireframeIcon) => ({
          ...el(
            "Button",
            { variant: "ghost", size: "icon", "aria-label": label },
            el("Icon", { name: icon })
          ),
          link: `${id}:${link}`,
        })
        return el(
          "header",
          {
            className:
              "flex flex-row items-center gap-(--density-8) px-(--density-8) py-(--density-6)",
          },
          hasBack === true ? button("back", labels.back, "arrow-left") : null,
          el(
            "Text",
            {
              variant: "h4",
              className: join(
                "min-w-0 flex-1",
                hasBack !== true && "ps-(--density-8)"
              ),
            },
            readString(title)
          ),
          name ? button("action", labels.icons[name], name) : null
        )
      },
    },
    {
      type: "bottom-nav",
      group: navigation,
      keywords: ["tab bar", "footer", "menu"],
      data: {
        items: [
          { id: "home", label: "Home", icon: "house" },
          { id: "orders", label: "Orders", icon: "package" },
          { id: "account", label: "Account", icon: "user" },
        ],
        selected: "home",
      },
      pinned: "bottom",
      links: ({ items }) => readTabs(items),
      fields: ({ items }) => [
        {
          type: "list",
          name: "items",
          label: labels.items,
          itemName: labels.tab,
          fields: [
            text("label", labels.label),
            glyph("icon", labels.icon, false),
          ],
          getItemLabel: getTabName(labels.tab),
          createItem: () => ({
            id: createElementId(),
            label: labels.tab,
            icon: "star",
          }),
        },
        {
          type: "select",
          name: "selected",
          label: labels.selected,
          options: readTabs(items).map(({ id, label }) => ({
            value: id,
            label: label || labels.tab,
          })),
        },
      ],
      getName: ({ items }) =>
        readTabs(items)
          .map(({ label }) => label)
          .join(", "),
      markup: ({ items, selected }, _, { id }) =>
        el(
          "BottomNav",
          {
            "aria-label": words["bottom-nav"],
            // A page longer than the window scrolls under it.
            className: "sticky bottom-(--density-8) z-10",
          },
          ...readTabs(items).map((tab) => ({
            ...el("BottomNavItem", {
              label: tab.label,
              icon: el("Icon", { name: getIcon(tab.icon) ?? "star" }),
              active: tab.id === selected || undefined,
            }),
            link: `${id}:${tab.id}`,
          }))
        ),
    },
  ]

  return elements.map((element) => ({
    ...element,
    label: words[element.type],
    icon: icons[element.type],
  }))
}

function getTabName(fallback: string) {
  return (item: unknown) =>
    (typeof item === "object" &&
      item !== null &&
      "label" in item &&
      readString(item.label)) ||
    fallback
}

/** "Maya Chen" as MC; the first letter when there's one word. */
function getInitials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => String.fromCodePoint(word.codePointAt(0) ?? 32))
  return [letters[0], letters.length > 1 ? letters.at(-1) : ""]
    .join("")
    .toUpperCase()
}

function readTone(value: unknown, neutral: "default" | "secondary") {
  const tone = readChoice(
    value,
    ["default", "info", "success", "warning", "destructive"],
    "default"
  )
  return tone === "default" ? neutral : tone
}

export {
  createElements,
  defineCanvasElement,
  ELEMENT_ICONS,
  ELEMENT_LABELS,
  ELEMENT_TYPES,
  readCells,
  readChoice,
  readLines,
  readString,
  readTabs,
  type CanvasElementContext,
  type CanvasElementDefinition,
  type CanvasElementProps,
  type ElementLabels,
  type ElementsPlatform,
  type WireframeElementType,
  type WireframeIcon,
}
