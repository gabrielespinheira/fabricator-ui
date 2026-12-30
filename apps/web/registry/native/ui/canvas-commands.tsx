// The lists a native Canvas opens: the search of nodes and commands, what a
// node can connect to, what fits on a line or at the end of one, everything
// that can be added, and the tools on a phone. They share one searchable
// list: in a sheet on a phone, in a dialog on a tablet.
import * as React from "react"
import { View } from "react-native"

import {
  type CanvasPicker,
  type CanvasPickerItem,
  type CanvasPickerOverlay,
  getCanvasPicker,
  getPickerWords,
  scorePickerRow,
} from "@/registry/fabricator/shared/lib/canvas-picker-model"
import { useIsMobile } from "@/registry/native/hooks/use-mobile"
import {
  type CanvasLabels,
  useCanvasContext,
} from "@/registry/native/ui/canvas-context"
import { getCanvasIcon } from "@/registry/native/ui/canvas-icons"
import { CanvasLibraryIcon } from "@/registry/native/ui/canvas-panels"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/registry/native/ui/command"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { Text } from "@/registry/native/ui/text"

function CanvasPickerRow({
  item,
  value,
  hasTile,
  onPick,
}: {
  item: CanvasPickerItem
  /** Unique in the whole list, which names aren't. */
  value: string
  hasTile: boolean
  onPick: () => void
}) {
  const { label, icon, color, detail, refusal } = item
  return (
    <CommandItem
      value={value}
      keywords={getPickerWords(item)}
      disabled={refusal !== undefined}
      data-checked={item.isChecked}
      onSelect={onPick}
      className="cn-canvas-picker-item"
    >
      {icon && (hasTile ? <CanvasLibraryIcon entry={{ icon, color }} /> : icon)}
      {/* What something is for, or why it can't be picked, has the line under
          its name: a phone has no room beside it. */}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1}>{label}</Text>
        {(refusal ?? detail) && (
          <Text
            numberOfLines={refusal ? 2 : 1}
            className="cn-canvas-picker-detail"
          >
            {refusal ?? detail}
          </Text>
        )}
      </View>
    </CommandItem>
  )
}

function CanvasPickerList({
  picker,
  labels,
  hasSearch,
  hasFocus,
  onPick,
}: {
  picker: CanvasPicker
  labels: CanvasLabels
  /** Off for a list short enough to see whole. */
  hasSearch: boolean
  /** Typing starts at once. Others leave it: the keyboard would cover them. */
  hasFocus: boolean
  onPick: (item: CanvasPickerItem) => void
}) {
  const [query, setQuery] = React.useState("")
  const search = query.trim()
  return (
    <Command
      label={picker.title}
      filter={scorePickerRow}
      className="cn-canvas-picker h-auto shrink"
    >
      {hasSearch && (
        <CommandInput
          value={query}
          onValueChange={setQuery}
          autoFocus={hasFocus}
          accessibilityLabel={picker.placeholder}
          placeholder={picker.placeholder}
        />
      )}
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
                item={item}
                value={`${group.id}/${item.id}`}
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
}: {
  overlay: CanvasPickerOverlay
  open: boolean
}) {
  const { api, store, labels } = useCanvasContext("CanvasPicker")
  const isMobile = useIsMobile()
  // As it was when it opened: rows that move under a finger get the wrong one
  // pressed.
  const [picker] = React.useState(() =>
    getCanvasPicker(store.get(), overlay, { getIcon: getCanvasIcon })
  )
  const { title, placeholder } = picker
  const onOpenChange = (next: boolean) => {
    if (!next && store.get().overlay === overlay) api.closeOverlay()
  }
  const list = (
    <CanvasPickerList
      picker={picker}
      labels={labels}
      hasSearch={overlay.kind !== "tools"}
      hasFocus={overlay.kind === "search"}
      onPick={(item) => {
        api.closeOverlay()
        item.onSelect()
      }}
    />
  )
  if (!isMobile)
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
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="cn-canvas-picker-sheet">
        <SheetHeader>
          <SheetTitle
            numberOfLines={1}
            className="cn-canvas-picker-title cn-canvas-sheet-title"
          >
            {title}
          </SheetTitle>
        </SheetHeader>
        {list}
      </SheetContent>
    </Sheet>
  )
}

/** The list the canvas was asked for, whichever that is. */
function CanvasPickers() {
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
    />
  )
}

export { CanvasPickers }
