"use client"

// The lists a canvas opens: ⌘K's search of nodes and commands, what a node
// can connect to, what fits on a line or at the end of one, everything that
// can be added, and the tools on a phone. They share one searchable list: in
// a popup where something was pointed at, in a dialog otherwise, and in a
// sheet on a phone. The canvas loads this file when it's first needed.
import * as React from "react"

import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  type CanvasPicker,
  type CanvasPickerItem,
  type CanvasPickerOverlay,
  getCanvasPicker,
  getPickerWords,
  scorePickerRow,
} from "@/registry/bases/__base__/lib/canvas-picker-model"
import { useCanvasContext } from "@/registry/bases/__base__/ui/canvas-context"
import { getCanvasIcon } from "@/registry/bases/__base__/ui/canvas-icons"
import {
  returnFocus,
  useCanvasKeys,
} from "@/registry/bases/__base__/ui/canvas-menus"
import { CanvasLibraryIcon } from "@/registry/bases/__base__/ui/canvas-panels"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/registry/bases/__base__/ui/command"
import { Popover, PopoverContent } from "@/registry/bases/__base__/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"

/** The middle of a line on screen, where the picker for it opens. */
function getEdgePoint(root: HTMLElement | null, edgeId: string) {
  const box = root
    ?.querySelector(
      `[data-slot=canvas-edge-label-anchor][data-edge-id="${CSS.escape(edgeId)}"]`
    )
    ?.getBoundingClientRect()
  return box && { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function CanvasPickerRow({
  item,
  hasTile,
  onPick,
}: {
  item: CanvasPickerItem
  hasTile: boolean
  onPick: () => void
}) {
  const { format } = useCanvasKeys()
  const { id, label, icon, color, detail, shortcut, refusal } = item
  return (
    <CommandItem
      // Names repeat and ids don't; only the name and the words are searched.
      value={id}
      keywords={getPickerWords(item)}
      disabled={refusal !== undefined}
      data-checked={item.isChecked || undefined}
      onSelect={onPick}
      className="cn-canvas-picker-item"
    >
      {icon && (hasTile ? <CanvasLibraryIcon entry={{ icon, color }} /> : icon)}
      <span className="min-w-0 truncate">{label}</span>
      {/* The name is what someone picks by: what it's for gives way first. */}
      {detail && (
        <span className="cn-canvas-picker-detail min-w-0 flex-1 truncate">
          {detail}
        </span>
      )}
      {refusal && <span className="cn-canvas-picker-refusal">{refusal}</span>}
      {shortcut && <CommandShortcut>{format(shortcut)}</CommandShortcut>}
    </CommandItem>
  )
}

function CanvasPickerList({
  picker,
  hasFocus,
  onPick,
}: {
  picker: CanvasPicker
  /** Typing starts at once. A sheet leaves it: the keyboard would cover it. */
  hasFocus: boolean
  onPick: (item: CanvasPickerItem) => void
}) {
  const { labels } = useCanvasContext("CanvasPickerList")
  const [query, setQuery] = React.useState("")
  const search = query.trim()
  return (
    <Command label={picker.title} filter={scorePickerRow}>
      <CommandInput
        value={query}
        onValueChange={setQuery}
        autoFocus={hasFocus}
        placeholder={picker.placeholder}
      />
      <CommandList>
        <CommandEmpty>
          {search && picker.hasTiles
            ? labels.libraryEmpty(search)
            : picker.empty}
        </CommandEmpty>
        {picker.groups.map((group) => (
          <CommandGroup key={group.id} heading={group.label}>
            {group.items.map((item) => (
              <CanvasPickerRow
                key={item.id}
                // A row's value is unique in the whole list, not in its group.
                item={{ ...item, id: `${group.id}/${item.id}` }}
                hasTile={picker.hasTiles ?? false}
                onPick={() => onPick(item)}
              />
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  )
}

function CanvasPickerAt({
  overlay,
  open,
  getRoot,
}: {
  overlay: CanvasPickerOverlay
  open: boolean
  getRoot: () => HTMLElement | null
}) {
  const { api, store } = useCanvasContext("CanvasPicker")
  const isMobile = useIsMobile()
  // As it was when it opened: rows that move under the pointer get the wrong
  // one pressed.
  const [{ picker, opener }] = React.useState(() => ({
    picker: getCanvasPicker(store.get(), overlay, {
      getIcon: getCanvasIcon,
      getEdgePoint: (edgeId) => getEdgePoint(getRoot(), edgeId),
    }),
    opener: document.activeElement,
  }))
  const { title, placeholder, point } = picker
  const close = () => {
    api.closeOverlay()
    returnFocus(api, opener)
  }
  const list = (
    <CanvasPickerList
      picker={picker}
      hasFocus={!isMobile || overlay.kind === "search"}
      onPick={(item) => {
        close()
        item.onSelect()
      }}
    />
  )
  const onOpenChange = (next: boolean) => {
    if (!next) close()
  }

  if (isMobile && overlay.kind !== "search")
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          finalFocus={false}
          className="cn-canvas-picker-sheet"
        >
          <SheetHeader>
            <SheetTitle className="cn-canvas-sheet-title">{title}</SheetTitle>
          </SheetHeader>
          {list}
        </SheetContent>
      </Sheet>
    )
  if (point)
    return (
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverContent
          anchor={{
            getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0),
          }}
          side="right"
          align="start"
          sideOffset={12}
          aria-label={title}
          finalFocus={false}
          className="cn-canvas-picker-popup"
        >
          <p className="cn-canvas-picker-title">{title}</p>
          {list}
        </PopoverContent>
      </Popover>
    )
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={placeholder}
    >
      {list}
    </CommandDialog>
  )
}

/** The list the canvas was asked for, whichever that is. */
function CanvasPickers({ getRoot }: { getRoot: () => HTMLElement | null }) {
  const { overlay } = useCanvasContext("CanvasPickers")
  const asked = overlay && overlay.kind !== "menu" ? overlay : null
  // The last one stays while it closes, and each one is a list of its own.
  const [last, setLast] = React.useState<{
    overlay: CanvasPickerOverlay | null
    count: number
  }>({ overlay: null, count: 0 })
  if (asked && asked !== last.overlay)
    setLast({ overlay: asked, count: last.count + 1 })
  if (!last.overlay) return null
  return (
    <CanvasPickerAt
      key={last.count}
      overlay={last.overlay}
      open={asked !== null}
      getRoot={getRoot}
    />
  )
}

export { CanvasPickers }
