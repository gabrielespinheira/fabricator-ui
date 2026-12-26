// The wireframe kit: screens in device frames, each holding a tree of real
// components, joined by lines from the button that opens the next one. One set
// of data for web and React Native; each platform brings the component that
// draws a screen.

import { createElement, type ReactNode } from "react"

import { type CanvasApi } from "./canvas-controller"
import { connectLine, placeNode } from "./canvas-diagram-model"
import { type CanvasFormatSource } from "./canvas-format"
import {
  type CanvasDescribeData,
  type CanvasField,
  type CanvasJsonSchema,
  type CanvasKit,
  type CanvasLibraryEntry,
  type CanvasNodeComponent,
  type CanvasNodeParts,
  type CanvasPort,
  createKindNode,
  defineCanvasKit,
  defineCanvasNode,
} from "./canvas-kit-model"
import { type CanvasLabels } from "./canvas-labels"
import {
  type CanvasCodeOptions,
  type CanvasMarkup,
  type CanvasMarkupElement,
  el,
  getFreeName,
  getSlug,
  printHtml,
  printJsx,
} from "./canvas-markup-model"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasNode,
  type CanvasPosition,
  type CanvasSize,
} from "./canvas-model"
import { type CanvasTool, defineCanvasTool } from "./canvas-tool-model"
import { isSideId } from "./canvas-validation"
import {
  type CanvasElementDefinition,
  createElements,
  ELEMENT_LABELS,
  type ElementLabels,
  type ElementsPlatform,
} from "./canvas-wireframe-elements"
import { createScreenDrawing } from "./canvas-wireframe-svg"
import {
  type CanvasElement,
  changeElement,
  copyElement,
  createElementId,
  findElement,
  flattenElements,
  insertElement,
  placeElement,
  readElements,
  removeElement,
} from "./canvas-wireframe-tree"
import {
  type DeviceVariant,
  getHandheldSpec,
  isHandheldVariant,
} from "./device-model"

// MARK: Words

type WireframeLabels = ElementLabels & {
  screen: string
  screens: string
  newScreen: string
  name: string
  path: string
  device: string
  devices: Record<DeviceVariant, string>
  opens: string
  opensNothing: string
  link: string
  greyscale: string
  colour: string
  elementCount: (count: number) => string
  unknownElement: (type: string) => string
  jsx: string
  jsxDescription: string
  html: string
  htmlDescription: string
  notAScreen: (count: number) => string
  wholeScreen: (count: number) => string
  opensFrom: (name: string) => string
  more: { above: string; below: string }
  prototype: string
  previous: string
  restart: string
  emptyScreen: string
  emptyTitle: string
  emptyDescription: string
}

const WIREFRAME_LABELS: WireframeLabels = {
  ...ELEMENT_LABELS,
  screen: "Screen",
  screens: "Screens",
  newScreen: "New screen",
  name: "Name",
  path: "Address",
  device: "Device",
  devices: {
    iphone: "iPhone",
    android: "Android phone",
    ipad: "iPad",
    safari: "Safari",
    chrome: "Chrome",
    windows: "Windows app",
  },
  opens: "Opens",
  opensNothing: "Nothing",
  link: "Link",
  greyscale: "Show in greyscale",
  colour: "Show in color",
  elementCount: (count) =>
    count === 0 ? "Empty" : count === 1 ? "1 element" : `${count} elements`,
  unknownElement: (type) => `Unknown element: ${type}`,
  jsx: "React code",
  jsxDescription: "A component for each screen",
  html: "HTML page",
  htmlDescription: "A page you can click through",
  notAScreen: (count) =>
    count === 1
      ? "1 item isn't a screen, so it isn't in the code."
      : `${count} items aren't screens, so they aren't in the code.`,
  wholeScreen: (count) =>
    count === 1
      ? "1 line leaves a whole screen, not a button, so the code has no link for it."
      : `${count} lines leave whole screens, not buttons, so the code has no links for them.`,
  opensFrom: (name) => `${name} opens`,
  more: { above: "Show what's above", below: "Show what's below" },
  prototype: "Prototype",
  previous: "Back",
  restart: "Start again",
  emptyScreen: "Drop an element here",
  emptyTitle: "Start with a screen",
  emptyDescription:
    "Add a phone, a tablet or a browser, then fill it with your components.",
}

// MARK: Screens

const SCREEN = "screen"

type WireframeScreenData = CanvasData & {
  title: string
  /** Its address, in a browser's bar and in the exported links. */
  path?: string
  device?: DeviceVariant
  content: CanvasElement[]
}

const DEVICES = [
  "iphone",
  "android",
  "ipad",
  "safari",
  "chrome",
  "windows",
] as const satisfies readonly DeviceVariant[]

/** How wide each device's body is drawn; a phone's screen comes to 390. */
const WIDTHS: Record<DeviceVariant, number> = {
  iphone: 418,
  android: 444,
  ipad: 1100,
  safari: 1280,
  chrome: 1280,
  windows: 1280,
}
const WINDOW_HEIGHT = 832
const WINDOW_RADIUS = 12

function readDevice(value: unknown): DeviceVariant {
  return DEVICES.find((device) => device === value) ?? "iphone"
}

function getScreenSize(device: DeviceVariant): CanvasSize {
  const width = WIDTHS[device]
  return {
    width,
    height: isHandheldVariant(device)
      ? Math.round(width / getHandheldSpec(device).aspectRatio)
      : WINDOW_HEIGHT,
  }
}

/** The corner of a device's body, drawn `width` wide. */
function getScreenRadius(device: DeviceVariant, width: number) {
  return isHandheldVariant(device)
    ? getHandheldSpec(device).radius * width
    : WINDOW_RADIUS
}

/** The device's edge, where lines meet it. */
function getScreenOutline({ width, height }: CanvasSize, data: CanvasData) {
  const radius = getScreenRadius(readDevice(data.device), width)
  const r = Math.min(radius, width / 2, height / 2)
  return {
    path: `M${r} 0H${width - r}A${r} ${r} 0 0 1 ${width} ${r}V${height - r}A${r} ${r} 0 0 1 ${width - r} ${height}H${r}A${r} ${r} 0 0 1 0 ${height - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`,
  }
}

type ElementKinds = ReadonlyMap<string, CanvasElementDefinition>

function getElementData(
  definition: CanvasElementDefinition | undefined,
  element: CanvasElement
): CanvasData {
  return { ...definition?.data, ...element.data }
}

function getElementName(
  kinds: ElementKinds,
  element: CanvasElement,
  labels: WireframeLabels
) {
  const definition = kinds.get(element.type)
  const data = getElementData(definition, element)
  const own = definition?.getName?.(data) ?? data.text ?? data.title
  return (
    (typeof own === "string" && own.trim()) ||
    definition?.label ||
    labels.unknownElement(element.type)
  )
}

/** The ways out of an element: itself, or each of its tabs. */
function getElementLinks(
  kinds: ElementKinds,
  element: CanvasElement
): { id: string; link?: string; label: string }[] {
  const definition = kinds.get(element.type)
  if (!definition?.links) return []
  if (definition.links === true) return [{ id: element.id, label: "" }]
  return definition
    .links(getElementData(definition, element))
    .map(({ id, label }) => ({
      id: getLinkPort(element.id, id),
      link: id,
      label,
    }))
}

/** The port of an element, or of one of the links it holds. */
function getLinkPort(elementId: string, link?: string) {
  return link === undefined ? elementId : `${elementId}:${link}`
}

/** An app's own component, given its fields as it asked for them. */
function getDraw(
  { component }: CanvasElementDefinition,
  id: string,
  data: CanvasData
): CanvasMarkupElement["draw"] {
  if (!component) return undefined
  return (children) => createElement(component, { id, data }, children)
}

/** What's in a screen as markup, in the order it's drawn. */
function getScreenMarkup(
  data: CanvasData,
  kinds: ElementKinds,
  {
    isLinked,
    className = "min-h-dvh",
    labels,
  }: {
    isLinked: (port: string) => boolean
    /** What gives it its height: the window's in an app, the frame's here. */
    className?: string
    labels: WireframeLabels
  }
): CanvasMarkupElement {
  const elements = readElements(data.content)
  const isHandheld = isHandheldVariant(readDevice(data.device))
  const getMarkup = (
    element: CanvasElement,
    parent: CanvasElement | null
  ): CanvasMarkupElement => {
    const definition = kinds.get(element.type)
    const own = getElementData(definition, element)
    const holder = parent && kinds.get(parent.type)
    const fill =
      holder?.direction !== "row"
        ? "w-full"
        : getElementData(holder, parent ?? element).isEven === true
          ? "min-w-0 flex-1"
          : ""
    const children = (element.children ?? []).map((child) =>
      getMarkup(child, element)
    )
    const markup = definition?.markup
      ? definition.markup(own, children, {
          id: element.id,
          fill,
          isLinked: (link) => isLinked(getLinkPort(element.id, link)),
        })
      : definition?.component
        ? {
            tag: definition.code?.[0] ?? "div",
            from: definition.code?.[1],
            props: own,
            children,
            draw: getDraw(definition, element.id, own),
            fill,
          }
        : el(
            "Text",
            { variant: "sm", tone: "muted" },
            labels.unknownElement(element.type)
          )
    return { ...markup, element: element.id }
  }
  const getPinned = (side: "top" | "bottom"): CanvasMarkup[] =>
    elements
      .filter(({ type }) => kinds.get(type)?.pinned === side)
      .map((element) => getMarkup(element, null))
  return el(
    "div",
    { className: `flex ${className} flex-col` },
    ...getPinned("top"),
    el(
      "main",
      {
        className: isHandheld
          ? "flex flex-1 flex-col gap-(--density-16) p-(--density-16)"
          : "mx-auto flex w-full max-w-5xl flex-1 flex-col gap-(--density-24) p-(--density-32)",
      },
      ...elements
        .filter(({ type }) => !kinds.get(type)?.pinned)
        .map((element) => getMarkup(element, null))
    ),
    ...getPinned("bottom")
  )
}

// MARK: Parts

function createElementParts(
  kinds: ElementKinds,
  labels: WireframeLabels,
  renderLink: (link?: string) => ReactNode
): CanvasNodeParts<WireframeScreenData> {
  const find = (data: WireframeScreenData, id: string) =>
    findElement(readElements(data.content), id)
  const set = (
    data: WireframeScreenData,
    content: CanvasElement[] | null
  ): WireframeScreenData => (content ? { ...data, content } : data)
  const canHold = (
    holderId: string | null,
    type: string,
    data: WireframeScreenData
  ) => {
    if (kinds.get(type)?.pinned) return holderId === null
    if (holderId === null) return true
    const holder = find(data, holderId)?.element
    const accepts = holder && kinds.get(holder.type)?.accepts
    return accepts === true || Boolean(accepts?.includes(type))
  }

  const insert: NonNullable<CanvasNodeParts<WireframeScreenData>["insert"]> = (
    data,
    value,
    place,
    createId
  ) => {
    const [read] = readElements([
      { id: "new", ...(typeof value === "object" ? value : {}) },
    ])
    if (!read) return null
    const element = copyElement(read, createId)
    const content = readElements(data.content)
    const add = (parentId: string | null, index: number) =>
      canHold(parentId, element.type, data)
        ? {
            data: set(
              data,
              insertElement(content, element, { parentId, index })
            ),
            id: element.id,
          }
        : null
    if ("index" in place) return add(place.parentId, place.index)
    const after = place.afterId ? find(data, place.afterId) : null
    // Something that holds others takes it; anything else has it follow.
    if (after && kinds.get(after.element.type)?.accepts) {
      const inside = add(after.element.id, after.element.children?.length ?? 0)
      if (inside) return inside
    }
    return after
      ? (add(after.parent?.id ?? null, after.index + 1) ??
          add(null, content.length))
      : add(null, content.length)
  }

  return {
    getName: (data, id) => {
      const found = find(data, id)
      return found
        ? getElementName(kinds, found.element, labels)
        : labels.screen
    },
    getFields: (data, id): readonly CanvasField[] => {
      const element = find(data, id)?.element
      const definition = element && kinds.get(element.type)
      if (!element || !definition) return []
      const { fields = [] } = definition
      return [
        ...(typeof fields === "function"
          ? fields(getElementData(definition, element))
          : fields),
        ...getElementLinks(kinds, element).map(
          ({ link, label }) =>
            ({
              type: "custom",
              name: `opens${link ?? ""}`,
              label: label ? labels.opensFrom(label) : labels.opens,
              render: () => renderLink(link),
            }) as const
        ),
      ]
    },
    getValues: (data, id) => {
      const element = find(data, id)?.element
      return element ? getElementData(kinds.get(element.type), element) : null
    },
    setValues: (data, id, values) =>
      set(
        data,
        changeElement(readElements(data.content), id, (element) => ({
          ...element,
          data: { ...element.data, ...values },
        }))
      ),
    remove: (data, id) =>
      set(data, removeElement(readElements(data.content), id)),
    duplicate: (data, id, createId) => {
      const found = find(data, id)
      if (!found) return { data, id }
      const copy = copyElement(found.element, createId)
      return {
        data: set(
          data,
          insertElement(readElements(data.content), copy, {
            parentId: found.parent?.id ?? null,
            index: found.index + 1,
          })
        ),
        id: copy.id,
      }
    },
    move: (data, id, direction) => {
      const found = find(data, id)
      if (!found) return data
      const index = found.index + (direction === "up" ? -1 : 1)
      if (index < 0 || index >= found.siblings.length) return data
      return set(
        data,
        placeElement(readElements(data.content), id, {
          parentId: found.parent?.id ?? null,
          index,
        })
      )
    },
    // Up and down among those beside it, right into it, left out of it.
    getNext: (data, id, direction) => {
      const content = readElements(data.content)
      if (id === null) return content[0]?.id ?? null
      const found = findElement(content, id)
      if (!found) return content[0]?.id ?? null
      if (direction === "left") return found.parent?.id ?? null
      if (direction === "right") return found.element.children?.[0]?.id ?? null
      const next = found.siblings[found.index + (direction === "up" ? -1 : 1)]
      return next?.id ?? null
    },
    getParent: (data, id) => find(data, id)?.parent?.id ?? null,
    copy: (data, id) => find(data, id)?.element,
    paste: (data, id, copied, createId) =>
      insert(data, copied, { afterId: id || null }, createId),
    insert,
    place: (data, id, place) => {
      const type = find(data, id)?.element.type
      return type !== undefined && canHold(place.parentId, type, data)
        ? set(data, placeElement(readElements(data.content), id, place))
        : data
    },
  }
}

/** A port for each way out, on both sides of the screen. */
function getScreenPorts(data: CanvasData, kinds: ElementKinds): CanvasPort[] {
  return flattenElements(readElements(data.content)).flatMap((element) =>
    getElementLinks(kinds, element).map(({ id, label }) => ({
      id,
      kind: "source" as const,
      side: "right" as const,
      isTwoSided: true,
      max: 1,
      ...(label ? { label } : {}),
    }))
  )
}

// MARK: Playing and exporting

type WireframeScreen = CanvasNode<WireframeScreenData>

function isScreen(node: CanvasNode): node is WireframeScreen {
  return node.type === SCREEN
}

type ScreenLinks = {
  /** The screen each way out opens, by its port. */
  ports: Map<string, string>
  /** The one it leads to by itself. */
  whole?: string
}

/**
 * What a press opens, for each screen: the one its line goes to. A copied
 * screen's elements keep their ids, so a port means something only on its own.
 */
function getScreenLinks(
  edges: readonly CanvasEdge[],
  screens: ReadonlySet<string>
): (screenId: string) => ScreenLinks {
  const links = new Map(
    [...screens].map((id): [string, ScreenLinks] => [id, { ports: new Map() }])
  )
  for (const { source, sourceHandle, target } of edges) {
    const own = links.get(source)
    if (!own || !screens.has(target)) continue
    // A line can also leave the frame, by one of its sides or where it faces.
    if (sourceHandle && !isSideId(sourceHandle))
      own.ports.set(sourceHandle, target)
    else own.whole = target
  }
  return (screenId) => links.get(screenId) ?? { ports: new Map() }
}

/** Screens as code, in the order they read across the canvas. */
function getScreenPages(
  { nodes, edges }: Pick<CanvasFormatSource, "nodes" | "edges">,
  kinds: ElementKinds,
  labels: WireframeLabels
) {
  const screens = nodes
    .filter(isScreen)
    .filter((node) => !node.hidden)
    .toSorted(
      (a, b) => a.position.x - b.position.x || a.position.y - b.position.y
    )
  const getLinks = getScreenLinks(edges, new Set(screens.map(({ id }) => id)))
  const taken = new Set<string>()
  const pages = screens.map((node) => {
    const name = String(node.data.title ?? "").trim() || labels.screen
    const slug = getFreeName(getSlug(name) || "screen", taken, "-")
    const path = typeof node.data.path === "string" ? node.data.path.trim() : ""
    const links = getLinks(node.id)
    return {
      nodeId: node.id,
      name,
      id: slug,
      path: path || `/${slug}`,
      links,
      markup: getScreenMarkup(node.data, kinds, {
        isLinked: (port) => links.ports.has(port),
        labels,
      }),
    }
  })
  /** The page a link on another opens. */
  const getPage = ({ links }: (typeof pages)[number], port: string) =>
    pages.find(({ nodeId }) => nodeId === links.ports.get(port))
  return { pages, getPage }
}

// MARK: The kit

type WireframeKitPlatform = {
  /** The diagram kit's notes, words and frames, as the platform draws them. */
  diagram: CanvasKit
  elements: ElementsPlatform
  icons: Record<
    | "screen"
    | "phone"
    | "tablet"
    | "browser"
    | "link"
    | "greyscale"
    | "jsx"
    | "html",
    ReactNode
  >
  /** Draws a screen, given what its elements are. */
  createScreen: (
    kinds: ElementKinds,
    labels: WireframeLabels
  ) => CanvasNodeComponent<WireframeScreenData>
  /** The row that picks the screen a button opens. */
  createLinkField: (labels: WireframeLabels, link?: string) => ReactNode
  /** The way out nearest a point of a screen, for a line drawn from there. */
  getPortAt?: (
    api: CanvasApi,
    nodeId: string,
    point: CanvasPosition
  ) => string | null
}

type WireframeKitOptions = {
  /** Elements of your own, listed after the kit's; a known type replaces it. */
  elements?: readonly CanvasElementDefinition[]
  /** The kinds, elements and tools to leave out. */
  exclude?: readonly string[]
  /** The devices a screen can be; all six when unset. */
  devices?: readonly DeviceVariant[]
  /** Where the exported code imports components and icons from. */
  code?: CanvasCodeOptions
  labels?: Partial<WireframeLabels>
}

const CANVAS_WORDS: Partial<CanvasLabels> = {
  node: "item",
  addNode: "Add screen…",
  library: "Add to a screen",
  libraryPlaceholder: "Search elements…",
  search: "Find a screen",
  searchPlaceholder: "Find a screen or a command…",
  insertNode: "Add something here",
  nodes: "Screens",
}

/** What the diagram kit lends it, for words around the screens. */
const NOTES: ReadonlySet<string> = new Set(["note", "text", "group"])

const GREYSCALE = "greyscale"

/** What an agent can put on a screen: every element, with what each holds. */
function getContentSchema(
  kinds: ElementKinds,
  describe: CanvasDescribeData
): CanvasJsonSchema {
  const id: CanvasJsonSchema = {
    type: "string",
    description: "Its own on the screen, and the port a line leaves it from",
  }
  return {
    type: "array",
    description:
      "What's on the screen, from the top down. A line from an element that opens something leads to the next screen.",
    items: {
      anyOf: [...kinds.values()].map((element): CanvasJsonSchema => {
        const { type, label, description, accepts, data = {} } = element
        const fields =
          typeof element.fields === "function"
            ? element.fields(data)
            : element.fields
        return {
          type: "object",
          description: [label, description].filter(Boolean).join(". "),
          properties: {
            id,
            type: { const: type },
            data: describe({ data, fields }),
            ...(accepts
              ? {
                  children: {
                    type: "array",
                    description: "More elements, inside it",
                    items: {
                      type: "object",
                      properties: {
                        id,
                        type: {
                          type: "string",
                          enum:
                            accepts === true ? [...kinds.keys()] : [...accepts],
                        },
                        data: { type: "object" },
                        children: { type: "array" },
                      },
                      required: ["id", "type"],
                    },
                  },
                }
              : {}),
          },
          required: ["id", "type"],
        }
      }),
    },
  }
}

/** Whether screens are drawn without colour, to judge their structure. */
function isGreyscale(settings: Readonly<Record<string, CanvasData>>) {
  return settings[SCREEN]?.[GREYSCALE] === true
}

function createWireframeKit(
  platform: WireframeKitPlatform,
  {
    elements: own = [],
    exclude = [],
    devices = DEVICES,
    code,
    labels: words,
  }: WireframeKitOptions = {}
): CanvasKit {
  const labels: WireframeLabels = { ...WIREFRAME_LABELS, ...words }
  const { diagram, icons } = platform
  const isKept = (item: { type?: string; id?: string }) =>
    !exclude.includes(item.type ?? "") && !exclude.includes(item.id ?? "")
  const kinds: ElementKinds = new Map(
    [...createElements(platform.elements, labels), ...own]
      .filter(isKept)
      .map((element) => [element.type, element])
  )

  const createScreenNode = (
    id: string,
    x: number,
    y: number,
    data: Partial<WireframeScreenData> = {}
  ): WireframeScreen => ({
    id,
    type: SCREEN,
    position: { x, y },
    data: {
      title: labels.newScreen,
      device: devices[0] ?? "iphone",
      content: [],
      ...data,
    },
  })

  const createEntry = (
    device: DeviceVariant,
    icon: ReactNode
  ): CanvasLibraryEntry => ({
    id: device === devices[0] ? SCREEN : `${SCREEN}-${device}`,
    label: labels.devices[device],
    icon,
    group: labels.screens,
    keywords: ["screen", "frame", "page", device],
    create: ({ x, y }, createId = createElementId) =>
      createScreenNode(createId(), x, y, { device }),
  })
  const getDeviceIcon = (device: DeviceVariant) =>
    device === "ipad"
      ? icons.tablet
      : isHandheldVariant(device)
        ? icons.phone
        : icons.browser

  const screen = defineCanvasNode<WireframeScreenData>({
    type: SCREEN,
    label: labels.screen,
    icon: icons.screen,
    group: labels.screens,
    keywords: ["page", "phone", "frame", "view"],
    data: () => createScreenNode("", 0, 0).data,
    size: (data) => getScreenSize(readDevice(data.device)),
    anchors: "outline",
    outline: getScreenOutline,
    ports: (data) => getScreenPorts(data, kinds),
    component: platform.createScreen(kinds, labels),
    toSvg: createScreenDrawing(kinds, platform.elements.glyphs, readDevice),
    schema: (describe) => ({ content: getContentSchema(kinds, describe) }),
    getName: ({ title }) => String(title ?? ""),
    getDescription: ({ content }) =>
      labels.elementCount(flattenElements(readElements(content)).length),
    parts: createElementParts(kinds, labels, (link) =>
      platform.createLinkField(labels, link)
    ),
    fields: [
      { type: "text", name: "title", label: labels.name },
      {
        type: "text",
        name: "path",
        label: labels.path,
        placeholder: "/cart",
      },
      {
        type: "select",
        name: "device",
        label: labels.device,
        options: devices.map((value) => ({
          value,
          label: labels.devices[value],
          icon: getDeviceIcon(value),
        })),
      },
    ],
  })

  const notes = diagram.nodes.filter(({ type }) => NOTES.has(type))
  const getTool = (id: string) => diagram.tools.filter((tool) => tool.id === id)
  const tools: CanvasTool[] = [
    defineCanvasTool({
      id: SCREEN,
      label: labels.screen,
      icon: icons.screen,
      shortcut: "s",
      gesture: "place",
      size: getScreenSize(devices[0] ?? "iphone"),
      commit: ({ rect }, { api }) =>
        placeNode(api, createScreenNode(api.createId(), rect.x, rect.y), false),
    }),
    defineCanvasTool({
      id: "link",
      label: labels.link,
      icon: icons.link,
      shortcut: "l",
      gesture: "line",
      // Drawn from anywhere on a button, it leaves that button.
      commit: ({ from, to }, context) => {
        const { api } = context
        const screen = from.nodeId ? api.getNode(from.nodeId) : undefined
        const port =
          screen && isScreen(screen) && !from.handleId
            ? platform.getPortAt?.(api, screen.id, from.point)
            : null
        connectLine(
          { from: port ? { ...from, handleId: port } : from, to },
          context
        )
      },
    }),
    ...getTool("note"),
    ...getTool("text"),
    ...getTool("frame"),
  ]

  const getSource = (source: CanvasFormatSource) => {
    const { pages, getPage } = getScreenPages(source, kinds, labels)
    const others = source.nodes.length - pages.length
    const whole = pages.filter(({ links }) => links.whole !== undefined).length
    return {
      pages,
      getPage,
      notes: [
        ...(others > 0 ? [{ message: labels.notAScreen(others) }] : []),
        ...(whole > 0 ? [{ message: labels.wholeScreen(whole) }] : []),
      ],
    }
  }

  return defineCanvasKit({
    name: "wireframe",
    // Listed below the elements, which people reach for more.
    nodes: [
      screen,
      ...notes.map((definition) => ({ ...definition, isListed: false })),
    ].filter(isKept),
    tools: tools.filter(isKept),
    commands: [
      {
        id: GREYSCALE,
        label: ({ state }) =>
          isGreyscale(state.toolSettings) ? labels.colour : labels.greyscale,
        icon: icons.greyscale,
        group: "view",
        surfaces: ["pane-menu", "search"],
        mode: "any",
        run: ({ api, state }) =>
          api.setToolSettings(SCREEN, {
            [GREYSCALE]: !isGreyscale(state.toolSettings),
          }),
      },
    ],
    library: [
      ...devices.map((device) => createEntry(device, getDeviceIcon(device))),
      ...[...kinds.values()].map(
        ({
          type,
          label,
          description,
          icon,
          group,
          keywords,
        }): CanvasLibraryEntry => ({
          id: `element-${type}`,
          label,
          description,
          icon,
          group,
          keywords,
          part: { type: SCREEN, value: { type } },
          create: ({ x, y }, createId = createElementId) =>
            createScreenNode(createId(), x, y, {
              content: [{ id: createId(), type }],
            }),
        })
      ),
      ...notes.map((definition): CanvasLibraryEntry => ({
        id: definition.type,
        label: definition.label,
        description: definition.description,
        icon: definition.icon,
        group: definition.group,
        keywords: definition.keywords,
        create: (position, createId = createElementId) =>
          createKindNode(definition, createId(), position),
      })),
    ].filter(isKept),
    formats: [
      {
        id: "jsx",
        label: labels.jsx,
        description: labels.jsxDescription,
        icon: icons.jsx,
        extension: "tsx",
        mimeType: "text/plain",
        fits: ({ nodes }) => nodes.some(isScreen),
        write: (source) => {
          const { pages, getPage, notes } = getSource(source)
          return {
            content: printJsx(
              pages.map((page) => ({
                name: page.name,
                note: `${page.name}, at ${page.path}`,
                markup: page.markup,
                getHref: (port) => getPage(page, port)?.path,
              })),
              code
            ),
            notes,
          }
        },
      },
      {
        id: "html",
        label: labels.html,
        description: labels.htmlDescription,
        icon: icons.html,
        extension: "html",
        mimeType: "text/html",
        fits: ({ nodes }) => nodes.some(isScreen),
        write: (source) => {
          const { pages, getPage, notes } = getSource(source)
          return {
            content: printHtml(
              pages.map((page) => ({
                ...page,
                getHref: (port) => {
                  const next = getPage(page, port)
                  return next && `#${next.id}`
                },
              })),
              source.title
            ),
            notes,
          }
        },
      },
    ],
    empty: {
      title: labels.emptyTitle,
      description: labels.emptyDescription,
      icon: icons.screen,
      kinds:
        devices.length > 1
          ? [SCREEN, "screen-ipad", "screen-safari"]
          : [SCREEN],
    },
    labels: CANVAS_WORDS,
    edgeDefaults: { type: "orthogonal", markers: { end: "arrow" } },
  })
}

/** Joins a way out to a screen, or to nothing, in one undo step. */
function setScreenLink(
  api: CanvasApi,
  nodeId: string,
  port: string,
  target: string | null
) {
  const current = api
    .getEdges()
    .filter((edge) => edge.source === nodeId && edge.sourceHandle === port)
  if (current.length === 1 && current[0]?.target === target) return
  api.transact(() => {
    if (current.length > 0)
      api.deleteElements({ edgeIds: current.map(({ id }) => id) })
    if (target)
      api.connect({
        source: nodeId,
        sourceHandle: port,
        target,
        targetHandle: null,
      })
  })
}

export {
  createWireframeKit,
  getElementData,
  getElementLinks,
  getElementName,
  getLinkPort,
  getScreenLinks,
  getScreenMarkup,
  getScreenRadius,
  getScreenSize,
  isGreyscale,
  isScreen,
  readDevice,
  SCREEN,
  setScreenLink,
  WIREFRAME_LABELS,
  type ElementKinds,
  type ScreenLinks,
  type WireframeKitOptions,
  type WireframeKitPlatform,
  type WireframeLabels,
  type WireframeScreen,
  type WireframeScreenData,
}
