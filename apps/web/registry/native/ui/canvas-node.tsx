import * as React from "react"
import {
  CircleCheckIcon,
  CircleXIcon,
  PlusIcon,
  SkipForwardIcon,
  TriangleAlertIcon,
  UnfoldVerticalIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, StyleSheet, TextInput, View } from "react-native"
import Animated, { useAnimatedStyle } from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import { getNodeOutline } from "@/registry/fabricator/shared/lib/canvas-anchors"
import {
  type CanvasEditing,
  type CanvasState,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import { type CanvasSide } from "@/registry/fabricator/shared/lib/canvas-geometry"
import {
  type CanvasInset,
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  type CanvasNodeProps,
  type CanvasPort,
  getFittedSize,
  getInsetShares,
  getKindDescription,
  getKindFields,
  getKindPorts,
  getKindSize,
  getNamedFields,
  isSizedByData,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
import { type CanvasLook } from "@/registry/fabricator/shared/lib/canvas-look"
import {
  type CanvasData,
  type CanvasHandleKind,
  type CanvasNodeStatus as CanvasRunStatus,
  type CanvasSize,
  getPortKey,
} from "@/registry/fabricator/shared/lib/canvas-model"
import { type CanvasShapeOutline } from "@/registry/fabricator/shared/lib/canvas-outline"
import {
  CANVAS_SHADES,
  getShade,
  mixColors,
  SHAPE_TINTS,
} from "@/registry/fabricator/shared/lib/canvas-shades"
import {
  useCanvasScheme,
  useClassColor,
} from "@/registry/native/lib/canvas-color"
import { useLookFont } from "@/registry/native/lib/canvas-look-font"
import {
  measureIn,
  useCanvasGesture,
  useCanvasSurface,
} from "@/registry/native/lib/canvas-surface"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import {
  useCanvasContext,
  useCanvasLevel,
  useCanvasNode,
  useDrawnPart,
} from "@/registry/native/ui/canvas-context"
import { CANVAS_ICONS } from "@/registry/native/ui/canvas-icons"
import { Spinner } from "@/registry/native/ui/spinner"
import {
  renderTextChildren,
  Text,
  TextClassContext,
  TextStyle,
} from "@/registry/native/ui/text"

// A Canvas node and its parts on React Native: the same frame, header, icon
// tile, title, status, content, footer, handles, toolbar and resize grips as
// the website, drawn with views. The engine has one gesture for the whole
// canvas and asks these parts where they are, so nothing here takes a touch
// but a button and a field.

/** The palette colour of the node it's used in, as a value a view can take. */
function useCanvasNodeColor() {
  const { color } = useCanvasNode()
  const getMark = usePaletteMark()
  return color ? getMark(color) : null
}

function CanvasNode({
  variant = "default",
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  variant?:
    "default" | "note" | "group" | "placeholder" | "shape" | "text" | "unknown"
}) {
  const node = useCanvasNode()
  const mark = useCanvasNodeColor()
  const scheme = useCanvasScheme()
  const state = {
    "data-variant": variant,
    "data-status": node.status ?? "idle",
    "data-selected": node.isSelected,
    "data-dragging": node.isDragging,
    "data-invalid": Boolean(node.invalid),
    "data-pending": node.isPending,
    "data-locked": node.isLocked,
    "data-collapsed": node.isCollapsed,
    "data-sized": node.isSized,
    "data-receiving": node.isReceiving,
    "data-mark": node.mark ?? "none",
    "data-current": node.isCurrent === true,
    "data-colored": mark !== null,
  }
  const isBox = variant !== "shape"
  // A card rounded by its `style` has its ring rounded the same way.
  const radius = StyleSheet.flatten(style)?.borderRadius
  return (
    <View
      data-slot="canvas-node"
      {...state}
      className={cn("cn-canvas-node relative grow", className)}
      style={[
        variant === "note" && mark && !node.mark
          ? { backgroundColor: getShade(mark, CANVAS_SHADES.paper[scheme]) }
          : undefined,
        style,
      ]}
      {...props}
    >
      <CanvasNodeColorContext.Provider value={mark}>
        {children}
      </CanvasNodeColorContext.Provider>
      {/* Over the card and not its border, which would move what's in it. */}
      {isBox && (
        <View
          pointerEvents="none"
          {...state}
          className="cn-canvas-node-ring absolute inset-0"
          style={radius === undefined ? undefined : { borderRadius: radius }}
        />
      )}
      {node.isCollapsed && (
        <View
          pointerEvents="none"
          className="cn-canvas-node-stack absolute top-full"
        />
      )}
      {node.isCurrent && (
        <View
          pointerEvents="none"
          className="cn-canvas-node-current absolute"
        />
      )}
    </View>
  )
}

const CanvasNodeColorContext = React.createContext<string | null>(null)

// Icons take the palette colour through their `color` prop: a colour picked
// at runtime has no class to compile.
function tintIcons(children: React.ReactNode, color: string) {
  return React.Children.map(children, (child) =>
    React.isValidElement<{ color?: string }>(child)
      ? React.cloneElement(child, { color })
      : child
  )
}

function hasPart({ selection }: CanvasState, nodeId: string, partId?: string) {
  const { inner } = selection
  return (
    inner?.nodeId === nodeId && (partId === undefined || inner.id === partId)
  )
}

/**
 * Something inside a node that's selected by itself: a table's row, a
 * screen's button. Its kind's `parts` says what it's called and what can be
 * done to it. A tap on it picks it.
 */
function CanvasNodePart({
  partId,
  ...props
}: React.ComponentProps<typeof View> & { partId: string }) {
  const node = useCanvasNode()
  const { store } = useCanvasContext("CanvasNodePart")
  const { addPart } = useCanvasSurface("CanvasNodePart")
  const ref = React.useRef<React.ComponentRef<typeof View> | null>(null)
  const isSelected = useCanvasValue({ store }, (state) =>
    hasPart(state, node.id, partId)
  )
  React.useLayoutEffect(
    () => addPart(node.id, partId, ref),
    [addPart, node.id, partId]
  )
  return (
    <View
      ref={ref}
      collapsable={false}
      data-slot="canvas-node-part"
      data-selected={isSelected}
      {...props}
    />
  )
}

function CanvasNodeHeader({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="canvas-node-header"
      className={cn("cn-canvas-node-header flex-row items-center", className)}
      {...props}
    />
  )
}

function CanvasNodeIcon({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const color = React.useContext(CanvasNodeColorContext)
  return (
    <View
      data-slot="canvas-node-icon"
      data-colored={color !== null}
      importantForAccessibility="no-hide-descendants"
      className={cn(
        "cn-canvas-node-icon shrink-0 items-center justify-center overflow-hidden",
        className
      )}
      {...props}
    >
      {color && (
        // The palette colour at a sixth, as the website's tile mixes it.
        <View
          pointerEvents="none"
          className="absolute inset-0"
          style={{ backgroundColor: color, opacity: 0.16 }}
        />
      )}
      <TextStyle className="cn-canvas-node-icon-text">
        {color ? tintIcons(children, color) : children}
      </TextStyle>
    </View>
  )
}

// MARK: Text edited in place

/** What's being typed into this node, when `isOwn` says the caller draws it. */
function useNodeEditing(isOwn: (editing: CanvasEditing) => boolean) {
  const node = useCanvasNode()
  const { store } = useCanvasContext("CanvasNode")
  return useCanvasValue({ store }, ({ editing }) =>
    editing?.nodeId === node.id && isOwn(editing) ? editing : null
  )
}

/**
 * The field that takes a text's place while someone edits it. A copy of the
 * text underneath keeps its room, so the node grows as it would around the
 * finished text and never jumps when editing starts. Return saves, except in a
 * note, where it adds a line; leaving the field saves too.
 */
function CanvasNodeField({
  editing,
  lines = "none",
  className,
  ...look
}: Pick<React.ComponentProps<typeof Text>, "className" | "style"> & {
  editing: CanvasEditing
  /** Whether it takes line breaks: never, with Shift, or with Enter. */
  lines?: "none" | "some" | "free"
}) {
  const { api, labels } = useCanvasContext("CanvasNodeField")
  const inherited = React.use(TextClassContext)
  useDrawnPart("fields")
  const [value, setValue] = React.useState(editing.value)
  const last = React.useRef(editing.value)
  const input = React.useRef<React.ComponentRef<typeof TextInput> | null>(null)
  const isDone = React.useRef(false)
  const finish = () => {
    if (isDone.current) return
    isDone.current = true
    api.stopEditing(last.current)
  }
  // Something else ended it, such as a tool or an undo: it's put away as it is.
  React.useEffect(
    () => () => {
      isDone.current = true
    },
    []
  )
  const isSingle = lines === "none"
  return (
    <View data-slot="canvas-node-field" className="relative min-w-0">
      <Text
        {...look}
        importantForAccessibility="no"
        accessibilityElementsHidden
        numberOfLines={isSingle ? 1 : undefined}
        className={cn(className, "cn-canvas-node-field-text")}
      >
        {/* Keeps a line's height while it's empty, and the last one's. */}
        {value}
        {"\u200b"}
      </Text>
      <TextInput
        {...look}
        ref={input}
        autoFocus
        // `selectTextOnFocus` does nothing with `autoFocus` on iOS.
        onFocus={() =>
          requestAnimationFrame(() =>
            input.current?.setSelection(0, last.current.length)
          )
        }
        multiline={!isSingle}
        scrollEnabled={false}
        value={value}
        accessibilityLabel={labels.nameField}
        returnKeyType={lines === "free" ? "default" : "done"}
        submitBehavior={lines === "free" ? "newline" : "blurAndSubmit"}
        autoComplete="off"
        onChangeText={(text) => {
          last.current = text
          setValue(text)
        }}
        onSubmitEditing={lines === "free" ? undefined : finish}
        onBlur={finish}
        className={cn(
          inherited,
          className,
          "cn-canvas-node-input absolute inset-0"
        )}
      />
      <View
        pointerEvents="none"
        className="cn-canvas-node-input-ring absolute"
      />
    </View>
  )
}

/** What gives a text its look, for the field that stands in for it. */
function getTextLook({ style, ...props }: React.ComponentProps<typeof Text>) {
  const states = Object.entries(props).filter(([name]) =>
    name.startsWith("data-")
  )
  return { style, ...Object.fromEntries(states) }
}

const NAME_FIELDS = new Set(["title", "label", "name"])
const isNameEdit = (editing: CanvasEditing) => NAME_FIELDS.has(editing.field)

/** The node's name. Rename edits it in place. */
function CanvasNodeTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const editing = useNodeEditing(isNameEdit)
  if (editing)
    return (
      <View className="min-w-0 shrink grow">
        <CanvasNodeField
          editing={editing}
          className={cn("cn-canvas-node-title", className)}
          {...getTextLook(props)}
        />
      </View>
    )
  return (
    <Text
      data-slot="canvas-node-title"
      numberOfLines={1}
      className={cn("cn-canvas-node-title min-w-0 shrink grow", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

/**
 * The text of a kind that is mostly text: a note, a shape, a group's label. A
 * double tap edits the field its definition calls `text`.
 */
function CanvasNodeText({
  data,
  children,
  className,
  style: own,
  ...props
}: React.ComponentProps<typeof Text> & { data: CanvasData }) {
  const node = useCanvasNode()
  const { kit, getNode } = useCanvasContext("CanvasNodeText")
  const fontFamily = useLookFont(kit.look)
  const definition = kit.nodes.get(getNode(node.id)?.type ?? "default")
  const editing = useNodeEditing(
    (current) => current.field === definition?.text || isNameEdit(current)
  )
  const { text } = definition ?? {}
  const field = getNamedFields(getKindFields(definition, data)).find(
    ({ name }) => name === text
  )
  const value = text === undefined ? undefined : data[text]
  // Over the class's own family, which a heading's size sets.
  const style = fontFamily ? [{ fontFamily }, own] : own
  if (editing)
    return (
      <CanvasNodeField
        editing={editing}
        className={className}
        lines={
          definition?.container
            ? "none"
            : field?.type === "textarea" && !definition?.outline
              ? "free"
              : "some"
        }
        {...getTextLook({ ...props, style })}
      />
    )
  return (
    <Text
      data-slot="canvas-node-text"
      className={className}
      style={style}
      {...props}
    >
      {children ?? (typeof value === "string" ? value : null)}
    </Text>
  )
}

function CanvasNodeDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="canvas-node-description"
      numberOfLines={3}
      className={cn("cn-canvas-node-description", className)}
      {...props}
    />
  )
}

/**
 * Drops away below the compact zoom, where it would be too small to read. Its
 * room stays, or a card's size and its lines would change with the zoom.
 */
function CanvasNodeContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const level = useCanvasLevel()
  return (
    <View
      data-slot="canvas-node-content"
      data-lod={level}
      className={cn("cn-canvas-node-content min-w-0", className)}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

/** The node's last line: what's wrong with it when it has no children. */
function CanvasNodeFooter({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const node = useCanvasNode()
  const content = children ?? node.invalid
  if (!content) return null
  return (
    <View
      data-slot="canvas-node-footer"
      className={cn("cn-canvas-node-footer flex-row items-center", className)}
      {...props}
    >
      <TextStyle
        className="cn-canvas-node-footer-text"
        data-invalid={Boolean(node.invalid)}
      >
        {renderTextChildren(content)}
      </TextStyle>
    </View>
  )
}

const STATUS_ICONS = {
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  error: CircleXIcon,
  skipped: SkipForwardIcon,
}

function hasStatusIcon(
  status: CanvasRunStatus
): status is keyof typeof STATUS_ICONS {
  return status in STATUS_ICONS
}

/**
 * The node's run state as an icon; colour never carries it alone. An idle node
 * keeps the icon's room, so a run doesn't widen it and move its handles; one
 * without a status never runs and draws nothing.
 */
function CanvasNodeStatus({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const node = useCanvasNode()
  const { labels } = useCanvasContext("CanvasNodeStatus")
  const { status } = node
  if (status === undefined) return null
  const isIdle = status === "idle"
  const Icon = hasStatusIcon(status) ? STATUS_ICONS[status] : null
  return (
    <View
      data-slot="canvas-node-status"
      data-status={status}
      accessibilityRole={isIdle ? undefined : "image"}
      accessibilityLabel={isIdle ? undefined : labels.status[status]}
      className={cn(
        "cn-canvas-node-status shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-canvas-node-status-text" data-status={status}>
        {status === "running" ? <Spinner variant="ring" /> : Icon && <Icon />}
      </TextStyle>
    </View>
  )
}

// MARK: Handles

type CanvasHandleProps = Omit<
  React.ComponentProps<typeof View>,
  "id" | "children"
> & {
  /** Unique among the node's handles of the same kind. */
  id?: string
  kind: CanvasHandleKind
  side: CanvasSide
  /** Value types a target takes; `*` takes any. */
  accepts?: readonly string[]
  /** The value type a source gives. */
  produces?: string
  /** Most connections the handle takes. */
  max?: number
  /** Shown beside the handle and read by screen readers. */
  label?: string
  /** Off when words beside the handle say its label already. */
  showLabel?: boolean
}

const HANDLE_POSITIONS: Record<CanvasSide, (size: number) => object> = {
  left: (size) => ({ left: -size / 2, top: "50%", marginTop: -size / 2 }),
  right: (size) => ({ right: -size / 2, top: "50%", marginTop: -size / 2 }),
  top: (size) => ({ top: -size / 2, left: "50%", marginLeft: -size / 2 }),
  bottom: (size) => ({ bottom: -size / 2, left: "50%", marginLeft: -size / 2 }),
}

/**
 * A port, drawn as its dot. The engine finds the one a finger means, so its
 * place on screen is all it gives.
 */
function CanvasHandle({
  id,
  kind,
  side,
  accepts,
  produces,
  max,
  label,
  showLabel = true,
  className,
  style,
  ...props
}: CanvasHandleProps) {
  const node = useCanvasNode()
  const { api, mode, isEditable } = useCanvasContext("CanvasHandle")
  const { addHandle, measure } = useCanvasSurface("CanvasHandle")
  useDrawnPart("handles")
  const ref = React.useRef<React.ComponentRef<typeof View> | null>(null)
  const handleId = id ?? null
  const acceptsKey = accepts?.join("|")
  const { registerHandle } = api
  const size = parseNumber(useCSSVariable("--density-24"), 24)

  React.useEffect(
    () =>
      registerHandle({
        id: handleId,
        nodeId: node.id,
        kind,
        side,
        accepts: acceptsKey?.split("|"),
        produces,
        max,
        label,
      }),
    [
      registerHandle,
      handleId,
      node.id,
      kind,
      side,
      acceptsKey,
      produces,
      max,
      label,
    ]
  )
  React.useLayoutEffect(
    () => addHandle(node.id, { id: handleId, kind, side, ref }),
    [addHandle, node.id, handleId, kind, side]
  )

  const state = useHandleState(node.id, kind, handleId)
  const isConnected = node.connectedPorts.has(getPortKey(kind, handleId))
  // Outside edit mode a handle still lays out, so its edges know where to
  // end; only an empty port hides.
  const isHidden = mode !== "edit" && !isConnected
  return (
    // Yoga takes a percentage from inside the padding of what holds it, so a
    // port half way down a card would sit too high; this has none.
    <View pointerEvents="none" className="absolute inset-0">
      <View
        ref={ref}
        collapsable={false}
        pointerEvents="none"
        data-slot="canvas-handle"
        data-kind={kind}
        data-side={side}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        onLayout={() => measure(node.id)}
        className={cn(
          "cn-canvas-handle absolute items-center justify-center",
          className
        )}
        style={[
          { width: size, height: size, ...HANDLE_POSITIONS[side](size) },
          style,
        ]}
        {...props}
      >
        <View
          data-slot="canvas-handle-dot"
          data-connected={isConnected}
          data-selected={node.isSelected}
          data-editable={isEditable && node.isConnectable}
          data-hidden={isHidden}
          data-state={state ?? "none"}
          className="cn-canvas-handle-dot"
        />
        {label && showLabel && !isHidden && (
          <Text
            data-slot="canvas-handle-label"
            data-side={side}
            numberOfLines={1}
            className="cn-canvas-handle-label absolute"
          >
            {label}
          </Text>
        )}
      </View>
    </View>
  )
}

/**
 * What a handle shows while a connection is dragged. Only its own state, so a
 * drag renders the handle it's over and leaves the others alone.
 */
function useHandleState(
  nodeId: string,
  kind: CanvasHandleKind,
  handleId: string | null
) {
  const surface = useCanvasSurface("CanvasHandle")
  return useCanvasGesture(surface, (live) => {
    if (live?.kind !== "connect") return null
    const { from, aim } = live
    if (
      from.nodeId === nodeId &&
      from.kind === kind &&
      from.handleId === handleId
    )
      return "source"
    const isOver =
      aim?.nodeId === nodeId && aim.kind === kind && aim.handleId === handleId
    if (isOver) return aim.refusal === null ? "valid" : "invalid"
    return "connecting"
  })
}

// MARK: Over the node

const TOOLBAR_ORIGINS = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
} as const

/** Floats over the selected node at one size; actions for it go here. */
function CanvasNodeToolbar({
  side = "top",
  isVisible,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  side?: CanvasSide
  /** Shown while the node is selected unless set. */
  isVisible?: boolean
}) {
  const node = useCanvasNode()
  const { mode } = useCanvasContext("CanvasNodeToolbar")
  const { zoom } = useCanvasSurface("CanvasNodeToolbar")
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 / zoom.get() }],
  }))
  if (!(isVisible ?? (node.isSelected && mode !== "static"))) return null
  return (
    <Animated.View
      data-slot="canvas-node-toolbar"
      data-side={side}
      className={cn(
        "cn-canvas-node-toolbar absolute flex-row items-center self-center",
        className
      )}
      style={[{ transformOrigin: TOOLBAR_ORIGINS[side] }, style]}
      {...props}
    >
      {children}
    </Animated.View>
  )
}

const CORNERS = [
  "-left-1 -top-1",
  "-right-1 -top-1",
  "-left-1 -bottom-1",
  "-right-1 -bottom-1",
]

/** A grip in each corner of the selected node, to resize it by. */
function CanvasNodeResizer({
  minWidth = 120,
  minHeight = 48,
  keepAspectRatio = false,
}: {
  minWidth?: number
  minHeight?: number
  keepAspectRatio?: boolean
}) {
  const node = useCanvasNode()
  const { isEditable } = useCanvasContext("CanvasNodeResizer")
  const { setResize } = useCanvasSurface("CanvasNodeResizer")
  React.useLayoutEffect(() => {
    setResize(node.id, { minWidth, minHeight, isProportional: keepAspectRatio })
    return () => setResize(node.id, null)
  }, [keepAspectRatio, minHeight, minWidth, node.id, setResize])
  if (!node.isSelected || !isEditable || node.isLocked) return null
  return (
    <>
      <View
        pointerEvents="none"
        className="cn-canvas-node-resizer-line absolute inset-0"
      />
      {CORNERS.map((corner) => (
        <View
          key={corner}
          pointerEvents="none"
          className={cn("cn-canvas-node-resizer-handle absolute", corner)}
        />
      ))}
    </>
  )
}

// MARK: The built-in kinds

function readString(data: CanvasData, key: string) {
  const value = data[key]
  return typeof value === "string" ? value : undefined
}

function readIcon(data: CanvasData) {
  const value = data.icon
  return React.isValidElement(value) ? value : null
}

/**
 * The node drawn when a node has no type: an optional icon, its title and
 * description, a target before and a source after, and what's wrong with it.
 * `data.orientation: "vertical"` puts the handles above and below.
 */
function CanvasDefaultNode({ data }: CanvasNodeProps) {
  const isVertical = data.orientation === "vertical"
  const icon = readIcon(data)
  const description = readString(data, "description")
  return (
    <CanvasNode>
      <CanvasNodeHeader>
        {icon && <CanvasNodeIcon>{icon}</CanvasNodeIcon>}
        <CanvasNodeTitle>
          {readString(data, "title") ?? readString(data, "label")}
        </CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      {description && (
        <CanvasNodeContent>
          <CanvasNodeDescription>{description}</CanvasNodeDescription>
        </CanvasNodeContent>
      )}
      <CanvasNodeFooter />
      <CanvasHandle kind="target" side={isVertical ? "top" : "left"} />
      <CanvasHandle kind="source" side={isVertical ? "bottom" : "right"} />
    </CanvasNode>
  )
}

/** A sticky note: text on a warm tint, resizable, no connections. */
function CanvasNoteNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="note">
      <CanvasNodeText
        data={data}
        data-slot="canvas-note-text"
        className="cn-canvas-note-text"
      >
        {readString(data, "text") ?? readString(data, "label")}
      </CanvasNodeText>
      <CanvasNodeResizer minWidth={120} minHeight={64} />
    </CanvasNode>
  )
}

/** A frame other nodes sit in; drag a node onto it to put it inside. */
function CanvasGroupNode({ data }: CanvasNodeProps) {
  const node = useCanvasNode()
  if (node.isCollapsed) return <CanvasCollapsedGroup data={data} />
  return (
    <CanvasNode variant="group">
      <View
        data-slot="canvas-group-label"
        className="cn-canvas-group-label absolute"
      >
        <CanvasNodeText
          data={data}
          numberOfLines={1}
          className="cn-canvas-group-label-text"
        >
          {readString(data, "label") ?? readString(data, "title")}
        </CanvasNodeText>
      </View>
      <CanvasNodeResizer minWidth={160} minHeight={96} />
    </CanvasNode>
  )
}

/** A group as one step: its name, how much it holds, and a way back in. */
function CanvasCollapsedGroup({ data }: { data: CanvasData }) {
  const node = useCanvasNode()
  const { store, labels, isEditable, setCollapsed } =
    useCanvasContext("CanvasGroupNode")
  const count = useCanvasValue(
    { store },
    ({ nodes }) => nodes.filter(({ parentId }) => parentId === node.id).length
  )
  return (
    <CanvasNode>
      <CanvasNodeHeader>
        <CanvasNodeIcon>{CANVAS_ICONS.group}</CanvasNodeIcon>
        <CanvasNodeTitle>
          {readString(data, "label") ?? readString(data, "title")}
        </CanvasNodeTitle>
        <CanvasNodeStatus />
        {isEditable && !node.isLocked && (
          <Pressable
            data-slot="canvas-node-expand"
            accessibilityRole="button"
            accessibilityLabel={labels.expand}
            hitSlop={8}
            onPress={() => setCollapsed([node.id], false)}
            className="cn-canvas-node-expand shrink-0 items-center justify-center"
          >
            <TextStyle className="cn-canvas-node-expand-text">
              <UnfoldVerticalIcon />
            </TextStyle>
          </Pressable>
        )}
      </CanvasNodeHeader>
      <CanvasNodeContent>
        <CanvasNodeDescription>{labels.contents(count)}</CanvasNodeDescription>
      </CanvasNodeContent>
      <CanvasHandle kind="target" side="left" />
      <CanvasHandle kind="source" side="right" />
    </CanvasNode>
  )
}

/** Holds a place for a node not chosen yet, such as the next step. */
function CanvasPlaceholderNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="placeholder">
      <TextStyle className="cn-canvas-placeholder-text">
        <PlusIcon />
        <Text numberOfLines={1} className="shrink">
          {readString(data, "label")}
        </Text>
      </TextStyle>
      <CanvasHandle kind="target" side="left" />
    </CanvasNode>
  )
}

const CANVAS_NODE_TYPES = {
  default: CanvasDefaultNode,
  note: CanvasNoteNode,
  group: CanvasGroupNode,
  placeholder: CanvasPlaceholderNode,
} satisfies Record<string, CanvasNodeComponent>

// MARK: Kinds without a component

/** Where each of several handles on one side goes, evenly spread along it. */
function getPortStyle(port: CanvasPort, ports: readonly CanvasPort[]) {
  const beside = ports.filter(({ side }) => side === port.side)
  if (beside.length < 2) return undefined
  const at =
    `${((beside.indexOf(port) + 1) / (beside.length + 1)) * 100}%` as const
  return port.side === "left" || port.side === "right"
    ? { top: at }
    : { left: at }
}

function CanvasPorts({ ports }: { ports: readonly CanvasPort[] }) {
  return ports.map((port) => (
    <CanvasHandle
      key={getPortKey(port.kind, port.id)}
      id={port.id}
      kind={port.kind}
      side={port.side}
      accepts={port.accepts}
      produces={port.produces}
      max={port.max}
      label={port.label}
      style={getPortStyle(port, ports)}
    />
  ))
}

/**
 * Has the lines follow ports that moved inside a node whose size stayed the
 * same. `key` says where they are, such as their ids in order.
 */
function useCanvasPortsMoved(key: string) {
  const { id } = useCanvasNode()
  const { measure } = useCanvasSurface("useCanvasPortsMoved")
  React.useLayoutEffect(() => measure(id), [id, key, measure])
}

const canvasShapeVariants = cva("cn-canvas-shape")
const canvasShapeInkVariants = cva("cn-canvas-shape-ink")
const canvasShapeSelectedVariants = cva("cn-canvas-shape-selected")
const canvasShapeAddedVariants = cva("cn-canvas-shape-added")
const canvasShapeChangedVariants = cva("cn-canvas-shape-changed")
const canvasShapeRemovedVariants = cva("cn-canvas-shape-removed")
const canvasShapeFillVariants = cva("cn-canvas-shape-fill")
const canvasShapeAddedFillVariants = cva("cn-canvas-shape-added-fill")

/** What a shape's line and inside are drawn with, as values SVG takes. */
function useShapeInk(own: { fill?: string; stroke?: string }) {
  const node = useCanvasNode()
  const mark = useCanvasNodeColor()
  const scheme = useCanvasScheme()
  const base = useClassColor(canvasShapeVariants(), "#8a8a8a")
  const selected = useClassColor(canvasShapeSelectedVariants(), "#171717")
  const added = useClassColor(canvasShapeAddedVariants(), "#16a34a")
  const changed = useClassColor(canvasShapeChangedVariants(), "#2563eb")
  const removed = useClassColor(canvasShapeRemovedVariants(), "#dc2626")
  const surface = useClassColor(canvasShapeFillVariants(), "#ffffff")
  const addedFill = useClassColor(canvasShapeAddedFillVariants(), "#f0fdf4")
  const isMarked = node.mark === "added" || node.mark === "removed"
  return {
    stroke:
      node.mark === "added"
        ? added
        : node.mark === "changed"
          ? changed
          : node.mark === "removed"
            ? removed
            : node.isSelected
              ? selected
              : (own.stroke ?? mark ?? base),
    fill:
      node.mark === "added"
        ? addedFill
        : (own.fill ??
          (mark ? mixColors(mark, surface, SHAPE_TINTS[scheme]) : surface)),
    dashes: isMarked ? "5 4" : undefined,
  }
}

/** Room round a drawing for its line, which its bitmap would cut in half. */
const INK_ROOM = 4
/** A line drawn by hand strays past its corners, and may be a thick pen's. */
const LOOK_ROOM = 12
/** What fills a shape stands back, so words over it can be read. */
const HATCH_OPACITY = 0.4

/** A shape in the canvas's own look: its tint, the lines in it and its edge. */
function CanvasLookedShape({
  look,
  outline,
  data,
  width,
  height,
  ...own
}: {
  look: CanvasLook
  outline: CanvasShapeOutline
  data: CanvasData
  width: number
  height: number
  fill?: string
  stroke?: string
}) {
  const node = useCanvasNode()
  const mark = useCanvasNodeColor()
  const scheme = useCanvasScheme()
  const page = useClassColor(canvasShapeInkVariants(), "#171717")
  const ink = useShapeInk(own)
  const inked = look.drawShape(outline, { id: node.id, data })
  const stroke = node.mark ? ink.stroke : (own.stroke ?? mark ?? page)
  const tint =
    own.fill ?? (mark ? getShade(mark, CANVAS_SHADES.paper[scheme]) : ink.fill)
  const size = {
    width: width + LOOK_ROOM * 2,
    height: height + LOOK_ROOM * 2,
  }
  return (
    <Svg
      {...size}
      viewBox={`${-LOOK_ROOM} ${-LOOK_ROOM} ${size.width} ${size.height}`}
    >
      {inked.isTinted && (
        <Path data-slot="canvas-shape-path" d={outline.path} fill={tint} />
      )}
      {inked.hatch !== "" && (
        <Path
          data-slot="canvas-shape-hatch"
          d={inked.hatch}
          fill="none"
          stroke={stroke}
          strokeWidth={inked.hatchWidth}
          strokeLinecap="round"
          opacity={HATCH_OPACITY}
        />
      )}
      <Path
        data-slot="canvas-shape-line"
        d={inked.line}
        fill="none"
        stroke={stroke}
        strokeWidth={inked.lineWidth}
        strokeDasharray={inked.dashes}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

/**
 * The shape of a kind with an `outline`, drawn at the node's size and in the
 * canvas's look when a kit brings one.
 */
function CanvasShape({
  definition,
  data,
  width = 0,
  height = 0,
  ...own
}: {
  definition: CanvasNodeDefinition
  data: CanvasData
  width?: number
  height?: number
  /** In place of the raised surface, or a tint of the node's colour. */
  fill?: string
  /** The line while nothing else colours it, such as a selection. */
  stroke?: string
}) {
  const { look } = useCanvasContext("CanvasShape").kit
  const { stroke, fill, dashes } = useShapeInk(own)
  const drawn = getNodeOutline(definition, data, { width, height })
  if (!drawn) return null
  if (look)
    return (
      <View
        pointerEvents="none"
        data-slot="canvas-shape"
        data-outline={definition.type}
        className="absolute"
        style={{ left: -LOOK_ROOM, top: -LOOK_ROOM }}
      >
        <CanvasLookedShape
          {...own}
          look={look}
          outline={drawn.outline}
          data={data}
          width={width}
          height={height}
        />
      </View>
    )
  const size = {
    width: width + INK_ROOM * 2,
    height: height + INK_ROOM * 2,
  }
  return (
    <View
      pointerEvents="none"
      data-slot="canvas-shape"
      data-outline={definition.type}
      className="absolute"
      style={{ left: -INK_ROOM, top: -INK_ROOM }}
    >
      <Svg
        {...size}
        viewBox={`${-INK_ROOM} ${-INK_ROOM} ${size.width} ${size.height}`}
      >
        <Path
          data-slot="canvas-shape-path"
          d={drawn.outline.path}
          fill={fill}
          stroke={stroke}
          strokeWidth={1.5}
          strokeDasharray={dashes}
          strokeLinejoin="round"
        />
        {drawn.outline.detail && (
          <Path
            d={drawn.outline.detail}
            fill="none"
            stroke={stroke}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
    </View>
  )
}

/** How wide words run in a shape nobody has sized, as the website's do. */
const WORDS_WIDTH = 6
/** More height than words take: iOS puts text on one line where it has less. */
const WORDS_ROOM = 4000

/**
 * Keeps words inside a shape, which is at least as big as its words need. They
 * lie over it at a width of their own, so what they need can be measured
 * without the shape's size deciding it.
 */
function CanvasShapeWords({
  inset,
  className,
  style,
  width = 0,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  inset?: CanvasInset
  /** How wide the shape is. */
  width?: number
}) {
  const node = useCanvasNode()
  const { left, width: across, top, height: down } = getInsetShares(inset)
  const step = parseNumber(useCSSVariable("--density-36"), 36)
  const measure = node.isSized ? width * across : step * WORDS_WIDTH
  const words = React.useRef<React.ComponentRef<typeof View> | null>(null)
  const [need, setNeed] = React.useState<CanvasSize>({ width: 0, height: 0 })
  const read = () => {
    const box = measureIn(words, words.current)
    if (!box || box.width === 0) return
    const fitted = getFittedSize(box, inset)
    const next = {
      width: Math.ceil(fitted.width),
      height: Math.ceil(fitted.height),
    }
    setNeed((last) =>
      last.width === next.width && last.height === next.height ? last : next
    )
  }
  // After every render: its words are its children's, and any may have changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(read)
  return (
    <View
      pointerEvents="box-none"
      data-slot="canvas-shape-words"
      className={cn("relative grow", className)}
      style={[
        { minWidth: node.isSized ? undefined : need.width },
        { minHeight: need.height },
        style,
      ]}
      {...props}
    >
      <View
        pointerEvents="box-none"
        className="absolute items-center justify-center"
        style={{
          width: measure,
          left: `${(left + across / 2) * 100}%`,
          marginLeft: -measure / 2,
          top: `${(top + down / 2) * 100}%`,
          height: WORDS_ROOM,
          marginTop: -WORDS_ROOM / 2,
        }}
      >
        <View
          ref={words}
          collapsable={false}
          onLayout={read}
          className="cn-canvas-shape-words max-w-full shrink-0"
        >
          {children}
        </View>
      </View>
    </View>
  )
}

/**
 * What a kind looks like when it brings no component: a group for one that
 * holds others, its shape for one with an outline, else a card with its icon,
 * name and ports.
 */
function CanvasKindNode(props: CanvasNodeProps) {
  const node = useCanvasNode()
  const { kit } = useCanvasContext("CanvasKindNode")
  const { type, data } = props
  const definition = kit.nodes.get(type)
  const description = getKindDescription(definition, data)
  if (!definition) return <CanvasUnknownNode {...props} />
  const asked = isSizedByData(definition)
    ? getKindSize(definition, data)
    : undefined
  const { width, height } = { ...props, ...asked }
  const ports = getKindPorts(definition, data)
  const resize = definition.resize && (
    <CanvasNodeResizer
      {...(typeof definition.resize === "object" ? definition.resize : {})}
    />
  )
  if (definition.outline)
    return (
      <CanvasNode variant="shape" style={asked}>
        <CanvasShape
          definition={definition}
          data={data}
          width={width}
          height={height}
        />
        <CanvasShapeWords inset={definition.inset} width={width}>
          <CanvasNodeText data={data} className="cn-canvas-shape-text">
            {definition.text ? undefined : node.name}
          </CanvasNodeText>
        </CanvasShapeWords>
        <CanvasPorts ports={ports} />
        {resize}
      </CanvasNode>
    )
  if (definition.container) return <CanvasGroupNode {...props} />
  return (
    <CanvasNode>
      <CanvasNodeHeader>
        {definition.icon && <CanvasNodeIcon>{definition.icon}</CanvasNodeIcon>}
        <CanvasNodeTitle>{node.name}</CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      {description && (
        <CanvasNodeContent>
          <CanvasNodeDescription>{description}</CanvasNodeDescription>
        </CanvasNodeContent>
      )}
      <CanvasNodeFooter />
      <CanvasPorts ports={ports} />
      {resize}
    </CanvasNode>
  )
}

/**
 * A node whose kind no kit knows: a kit is missing, or a newer version saved
 * it. It keeps its place and its connections, and saves back as it came.
 */
function CanvasUnknownNode({ type }: CanvasNodeProps) {
  const node = useCanvasNode()
  const { labels } = useCanvasContext("CanvasUnknownNode")
  return (
    <CanvasNode variant="unknown">
      <CanvasNodeHeader>
        <CanvasNodeTitle className="cn-canvas-node-unknown-text">
          {node.name === node.id ? labels.unknownNode : node.name}
        </CanvasNodeTitle>
      </CanvasNodeHeader>
      <CanvasNodeContent>
        <CanvasNodeDescription>
          {labels.unknownNodeDescription(type)}
        </CanvasNodeDescription>
      </CanvasNodeContent>
      {/* One for each line it came with, so none is lost from view. */}
      {[...node.connectedPorts].map((key) => {
        const isSource = key.startsWith("source:")
        const id = key.slice(key.indexOf(":") + 1)
        return (
          <CanvasHandle
            key={key}
            id={id || undefined}
            kind={isSource ? "source" : "target"}
            side={isSource ? "right" : "left"}
          />
        )
      })}
    </CanvasNode>
  )
}

export {
  CANVAS_NODE_TYPES,
  CanvasDefaultNode,
  CanvasGroupNode,
  CanvasHandle,
  CanvasKindNode,
  CanvasNode,
  CanvasNodeContent,
  CanvasNodeDescription,
  CanvasNodeField,
  CanvasNodeFooter,
  CanvasNodeHeader,
  CanvasNodeIcon,
  CanvasNodePart,
  CanvasNodeResizer,
  CanvasNodeStatus,
  CanvasNodeText,
  CanvasNodeTitle,
  CanvasNodeToolbar,
  CanvasNoteNode,
  CanvasPlaceholderNode,
  CanvasPorts,
  CanvasShape,
  CanvasShapeWords,
  useCanvasNodeColor,
  useCanvasPortsMoved,
  type CanvasHandleProps,
  type CanvasNodeComponent,
  type CanvasNodeProps,
}
