"use client"
import * as React from "react"
import { cn } from "cn"

import {
  announce,
  Gesture,
  useMessages,
} from "@/registry/bases/__base__/lib/composite-context"
import { useDestinationTracking } from "@/registry/bases/__base__/lib/composite-gestures"
import { MotionSpeed } from "@/registry/bases/__base__/lib/composite-layers"
import {
  getMoveBlocker,
  getMoveDetail,
  getSortTarget,
  moveItem,
  type SortAxis,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  Icon,
  useShape,
} from "@/registry/bases/__base__/lib/composite-primitives"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import {
  ContextMenu as ContextRoot,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export {
  Surface,
  Text,
  Group,
  Button,
  Input,
  Image,
  Icon,
} from "@/registry/bases/__base__/lib/composite-primitives"
export {
  Float,
  Fade,
  Motion,
  Scroll,
} from "@/registry/bases/__base__/lib/composite-layers"
export {
  Drag,
  Drop,
  Resize,
  Swipe,
} from "@/registry/bases/__base__/lib/composite-gestures"
export {
  CompositeProvider,
  type CompositeMessages,
} from "@/registry/bases/__base__/lib/composite-context"

type SortState = {
  id: string
  index: number
  dragging: boolean
  /** Picked up with the keyboard and moving with the arrow keys. */
  grabbed: boolean
  axis: SortAxis
  /** The grip button, for handle="custom". Place it anywhere in the item. */
  handle: React.ReactNode
}
type MoveDetail = ReturnType<typeof getMoveDetail>
type SortProps = {
  items: readonly string[]
  axis?: SortAxis
  columns?: number
  bounds?: "parent" | "none"
  lockAxis?: boolean
  /** Where the grip goes. "custom" hands it to children, "none" leaves Alt+Shift+arrows. */
  handle?: "inside" | "outside" | "custom" | "none"
  trigger?: "handle" | "item"
  renderHandle?: (state: Omit<SortState, "handle">) => React.ReactNode
  className?: string
  handleClassName?: string
  fixed?: readonly string[]
  disabled?: boolean
  /** A kind Drop targets can accept, with transfer. */
  type?: string
  /** Let an item leave the list for a Drop target, such as another lane. */
  transfer?: boolean
  getLabel?: (id: string) => string
  onMove: (order: string[], detail: MoveDetail) => void
  children: (id: string, state: SortState) => React.ReactNode
}

function GripIcon() {
  return (
    <IconPlaceholder
      lucide="GripVerticalIcon"
      tabler="IconGripVertical"
      hugeicons="DragDropVerticalIcon"
      phosphor="DotsSixVerticalIcon"
      remixicon="RiDraggable"
    />
  )
}

function getArrowShortcuts(axis: SortAxis) {
  return axis === "grid"
    ? "ArrowLeft ArrowRight ArrowUp ArrowDown"
    : axis === "x"
      ? "ArrowLeft ArrowRight"
      : "ArrowUp ArrowDown"
}

function SortItem({
  id,
  label,
  index,
  segment,
  axis,
  columns,
  count,
  pinned,
  disabled,
  instructions,
  grabbed,
  setGrabbed,
  move,
  handle,
  handleClassName,
  trigger,
  renderHandle,
  children,
}: Pick<
  SortProps,
  "handle" | "handleClassName" | "trigger" | "renderHandle" | "children"
> & {
  id: string
  label: string
  index: number
  segment: number
  axis: SortAxis
  columns: number
  count: number
  pinned: boolean
  disabled: boolean
  instructions: string
  grabbed: boolean
  setGrabbed: (id: string | undefined, commit: boolean) => void
  move: (id: string, to: number) => void
}) {
  const messages = useMessages()
  const locked = pinned || disabled
  const binding = useSortableItem({
    id,
    index: index - segment,
    group: String(segment),
    disabled: locked,
  })
  const whole = trigger === "item" && !locked
  function arrow(event: React.KeyboardEvent<HTMLElement>) {
    const to = getSortTarget(
      event.key,
      index,
      count,
      axis,
      columns,
      getComputedStyle(event.currentTarget).direction === "rtl"
    )
    if (to === undefined) return false
    event.preventDefault()
    event.stopPropagation()
    move(id, to)
    return true
  }
  const state = {
    id,
    index,
    axis,
    dragging: binding.isDragging,
    grabbed,
  }
  const grip = locked ? null : (
    <button
      type="button"
      ref={whole ? undefined : binding.attachHandle}
      aria-label={messages.move(label)}
      aria-describedby={instructions}
      aria-pressed={grabbed}
      aria-keyshortcuts={getArrowShortcuts(axis)}
      data-sortable-handle=""
      onTouchStart={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
      className={cn(
        "relative grid size-(--density-28) shrink-0 cursor-grab touch-none place-items-center rounded-(--radius-control) text-muted-foreground transition-colors duration-feedback after:absolute after:-inset-1.5 hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:size-11 [&>svg]:size-(--density-icon-16) [&>svg]:[stroke-width:var(--density-icon-stroke-16)]",
        handle === "inside" && "absolute end-1",
        (binding.isDragging || grabbed) && "bg-hover text-foreground",
        grabbed && "ring-2 ring-ring",
        handleClassName
      )}
      onKeyDown={(event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault()
          setGrabbed(grabbed ? undefined : id, true)
          return
        }
        if (event.key === "Escape" && grabbed) {
          event.preventDefault()
          event.stopPropagation()
          setGrabbed(undefined, false)
          return
        }
        arrow(event)
      }}
      onBlur={() => {
        if (grabbed) setGrabbed(undefined, true)
      }}
    >
      {renderHandle ? renderHandle(state) : <GripIcon />}
    </button>
  )
  return (
    <div
      ref={binding.attach}
      data-sort-item={id}
      data-composite-id={id}
      data-dragging={binding.isDragging ? "" : undefined}
      data-grabbed={grabbed ? "" : undefined}
      onKeyDown={(event) => {
        // Reorder from any control in the item, for lists without a grip.
        if (!locked && event.altKey && event.shiftKey) arrow(event)
      }}
      className={cn(
        "relative flex min-w-0 shrink-0 items-center gap-1",
        whole && "cursor-grab active:cursor-grabbing",
        (binding.isDragging || grabbed) && "z-10"
      )}
    >
      <Gesture.Provider value>
        {children(id, { ...state, handle: handle === "custom" ? grip : null })}
      </Gesture.Provider>
      {handle !== "custom" && handle !== "none" && grip}
    </div>
  )
}

export function Sort({
  items,
  axis = "y",
  columns = 3,
  bounds = "none",
  lockAxis = true,
  fixed = [],
  disabled = false,
  type,
  transfer = false,
  getLabel = (id) => id,
  onMove,
  className,
  handle = "outside",
  ...itemProps
}: SortProps) {
  const messages = useMessages()
  const list = React.useRef<HTMLDivElement>(null)
  const instructions = React.useId()
  const [grabbed, setGrabbedId] = React.useState<string>()
  const [version, setVersion] = React.useState(0)
  const original = React.useRef<readonly string[]>(items)
  const tracking = useDestinationTracking()
  const width = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 3
  function move(id: string, to: number) {
    const blocker = getMoveBlocker(items, id, to, fixed)
    if (blocker !== undefined) {
      announce(messages.blocked(getLabel(id), getLabel(blocker)))
      return
    }
    const next = moveItem(items, id, to, fixed)
    if (next.indexOf(id) === items.indexOf(id)) return
    onMove(next, getMoveDetail(items, next, id))
    announce(messages.moved(getLabel(id), to + 1, next.length))
  }
  function setGrabbed(id: string | undefined, commit: boolean) {
    const previous = grabbed
    setGrabbedId(id)
    if (id !== undefined) {
      original.current = items
      announce(messages.pickedUp(getLabel(id)))
      return
    }
    if (previous === undefined) return
    if (commit) announce(messages.dropped(getLabel(previous)))
    else {
      // Escape restores the order from before the pick-up.
      if (original.current.join("\u0000") !== items.join("\u0000"))
        onMove(
          [...original.current],
          getMoveDetail(items, original.current, previous)
        )
      announce(messages.cancelled(getLabel(previous)))
    }
  }
  // Give each run between pinned items its own collision group. This also
  // prevents a temporary reorder across a boundary before the drop commits.
  const pinned = new Set(fixed)
  const rows = []
  let segment = 0
  for (const [index, id] of items.entries()) {
    const isPinned = pinned.has(id)
    if (isPinned) segment = index + 1
    rows.push(
      <SortItem
        {...itemProps}
        handle={handle}
        key={id}
        id={id}
        label={getLabel(id)}
        index={index}
        segment={isPinned ? index : segment}
        count={items.length}
        axis={axis}
        columns={width}
        pinned={isPinned}
        disabled={disabled}
        instructions={instructions}
        grabbed={grabbed === id}
        setGrabbed={setGrabbed}
        move={move}
      />
    )
  }
  return (
    <SortableProvider
      axis={axis === "grid" || !lockAxis || transfer ? undefined : axis}
      boundsRef={bounds === "parent" && !transfer ? list : undefined}
      onMove={({ id, fromIndex, toIndex }) =>
        move(id, items.indexOf(id) + toIndex - fromIndex)
      }
      onDragMove={
        transfer
          ? (id, point) => {
              // Measure from the list, so its own lane and rows never count.
              if (list.current) tracking.track(point, list.current, id, type)
            }
          : undefined
      }
      onDrop={
        transfer
          ? (id) => {
              const match = tracking.current.current
              tracking.clear()
              if (!match) return false
              match.target.receive(match.over)
              // The drag engine moved this node itself. Remount the list so
              // React's order and the page agree again.
              setVersion((value) => value + 1)
              return true
            }
          : undefined
      }
    >
      <div
        key={version}
        ref={list}
        data-composite-sort={axis}
        data-disabled={disabled ? "" : undefined}
        style={
          axis === "grid"
            ? { gridTemplateColumns: "repeat(" + width + ", minmax(0, 1fr))" }
            : undefined
        }
        className={cn(
          "gap-1",
          axis === "grid" ? "grid" : "flex",
          axis === "y" && "flex-col",
          axis === "x" && "w-max",
          className
        )}
      >
        {rows}
      </div>
      <span id={instructions} hidden>
        {messages.sortInstructions}
      </span>
    </SortableProvider>
  )
}

type Resolved<T> = T | ((id: string) => T)
type MenuItem = {
  /** A React node, or an icon component such as SearchIcon. */
  icon?: React.ReactNode | Glyph
  label: string
  onPress: (id: string) => void
  disabled?: Resolved<boolean>
  destructive?: boolean
  /** Display only, such as "⌘D". Register the key yourself. */
  shortcut?: string
  /** A checkable item. */
  checked?: Resolved<boolean>
  hidden?: Resolved<boolean>
}
type MenuSeparator = { type: "separator" }
type MenuGroup = {
  type: "group"
  label?: string
  actions: readonly MenuAction[]
}
type MenuSubmenu = {
  label: string
  icon?: MenuItem["icon"]
  actions: readonly MenuAction[]
  disabled?: Resolved<boolean>
}
export type MenuAction = MenuItem | MenuSeparator | MenuGroup | MenuSubmenu
type Actions = readonly MenuAction[] | ((id: string) => readonly MenuAction[])

function resolve(value: Resolved<boolean> | undefined, id: string) {
  return typeof value === "function" ? value(id) : value
}

type Glyph = React.ComponentType<React.ComponentPropsWithoutRef<"svg">>
// A forwardRef or memo component is an object that is not an element.
function isGlyph(icon: MenuItem["icon"]): icon is Glyph {
  return (
    typeof icon === "function" ||
    (typeof icon === "object" &&
      icon !== null &&
      "$$typeof" in icon &&
      !React.isValidElement(icon))
  )
}

function renderIcon(icon: MenuItem["icon"]) {
  if (icon === undefined || icon === null) return null
  return isGlyph(icon) ? <Icon icon={icon} /> : icon
}

const contextParts = {
  Item: ContextMenuItem,
  CheckboxItem: ContextMenuCheckboxItem,
  Separator: ContextMenuSeparator,
  Group: ContextMenuGroup,
  Label: ContextMenuLabel,
  Shortcut: ContextMenuShortcut,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
}
const dropdownParts = {
  Item: DropdownMenuItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  Separator: DropdownMenuSeparator,
  Group: DropdownMenuGroup,
  Label: DropdownMenuLabel,
  Shortcut: DropdownMenuShortcut,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
}
type Parts = typeof contextParts | typeof dropdownParts

function visible(actions: readonly MenuAction[], id: string) {
  return actions.filter(
    (action) => !("onPress" in action) || !resolve(action.hidden, id)
  )
}

function MenuItems({
  actions,
  id,
  parts: P,
}: {
  actions: readonly MenuAction[]
  id: string
  parts: Parts
}) {
  return visible(actions, id).map((action, index) => {
    if ("type" in action && action.type === "separator")
      return <P.Separator key={"separator-" + index} />
    if ("type" in action && action.type === "group")
      return (
        <P.Group key={"group-" + index}>
          {action.label && <P.Label>{action.label}</P.Label>}
          <MenuItems actions={action.actions} id={id} parts={P} />
        </P.Group>
      )
    if (!("onPress" in action))
      return (
        <P.Sub key={action.label}>
          <P.SubTrigger disabled={resolve(action.disabled, id)}>
            {renderIcon(action.icon)}
            {action.label}
          </P.SubTrigger>
          <P.SubContent>
            <MenuItems actions={action.actions} id={id} parts={P} />
          </P.SubContent>
        </P.Sub>
      )
    const checked = resolve(action.checked, id)
    const content = (
      <>
        {renderIcon(action.icon)}
        {action.label}
        {action.shortcut && <P.Shortcut>{action.shortcut}</P.Shortcut>}
      </>
    )
    if (checked !== undefined)
      return (
        <P.CheckboxItem
          key={action.label}
          checked={checked}
          disabled={resolve(action.disabled, id)}
          onCheckedChange={() => action.onPress(id)}
        >
          {content}
        </P.CheckboxItem>
      )
    return (
      <P.Item
        key={action.label}
        disabled={resolve(action.disabled, id)}
        variant={action.destructive ? "destructive" : "default"}
        onClick={() => action.onPress(id)}
      >
        {content}
      </P.Item>
    )
  })
}

export function ContextMenu({
  children,
  actions,
  open: allowed,
  onOpenChange,
}: {
  children: React.ReactNode
  /** A list, or a function of the target ID for per-item actions. */
  actions: Actions
  /** Pass false to close the menu from code. It opens from a gesture on a target. */
  open?: boolean
  onOpenChange?: (open: boolean, id: string) => void
}) {
  const trigger = React.useRef<HTMLElement | null>(null)
  const [target, setTarget] = React.useState("")
  const [open, setOpen] = React.useState(false)
  const speed = React.useContext(MotionSpeed)
  const shape = useShape()
  const list = typeof actions === "function" ? actions(target) : actions
  // Closing from code ends the open state, so a later true can't reopen it.
  if (allowed === false && open) setOpen(false)
  return (
    <ContextRoot
      open={open && allowed !== false}
      onOpenChange={(next, details) => {
        if (next) {
          const node = details.event?.target
          trigger.current =
            node instanceof Element
              ? node.closest<HTMLElement>(
                  "[data-composite-id],button,a[href],input,textarea,[tabindex]"
                )
              : null
          const id =
            trigger.current?.closest<HTMLElement>("[data-composite-id]")
              ?.dataset.compositeId ?? ""
          const resolved = typeof actions === "function" ? actions(id) : actions
          // Nothing to offer for this target, so the menu stays closed.
          if (!visible(resolved, id).length) return
          setTarget(id)
          setOpen(true)
          onOpenChange?.(true, id)
          return
        }
        setOpen(false)
        onOpenChange?.(false, target)
      }}
    >
      <ContextMenuTrigger
        render={<div className="contents" />}
        onKeyDown={(event) => {
          if (
            event.defaultPrevented ||
            event.repeat ||
            !(event.target instanceof HTMLElement)
          )
            return
          if (
            event.key !== "ContextMenu" &&
            !(event.key === "F10" && event.shiftKey)
          )
            return
          event.preventDefault()
          event.stopPropagation()
          const rect = event.target.getBoundingClientRect()
          // Use the same menu and targeting path as a pointer context click.
          event.target.dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              cancelable: true,
              button: 2,
              clientX: rect.left + rect.width / 2,
              clientY: rect.bottom,
            })
          )
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent
        data-composite-shape={shape}
        data-motion={speed}
        finalFocus={trigger}
      >
        <MenuItems actions={list} id={target} parts={contextParts} />
      </ContextMenuContent>
    </ContextRoot>
  )
}

/** The same actions from a visible trigger, such as a “More” button. */
export function Menu({
  children,
  actions,
  itemId = "",
  align = "start",
  onOpenChange,
}: {
  /** One element to open the menu, usually a Button. */
  children: React.ReactElement
  actions: Actions
  /** The ID passed to each action. */
  itemId?: string
  align?: "start" | "center" | "end"
  onOpenChange?: (open: boolean, id: string) => void
}) {
  const speed = React.useContext(MotionSpeed)
  const shape = useShape()
  const list = typeof actions === "function" ? actions(itemId) : actions
  return (
    <DropdownMenu onOpenChange={(open) => onOpenChange?.(open, itemId)}>
      <DropdownMenuTrigger render={children} />
      <DropdownMenuContent
        align={align}
        data-composite-shape={shape}
        data-motion={speed}
      >
        <MenuItems actions={list} id={itemId} parts={dropdownParts} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
