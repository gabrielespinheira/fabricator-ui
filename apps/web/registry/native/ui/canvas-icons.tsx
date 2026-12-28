// The Canvas's icons, by command id, as the website has them. A command is data
// that both platforms share and an icon is one platform's own, so this is where
// they meet. A command or a tool that brings an icon keeps it.
import * as React from "react"
import {
  AlignCenterHorizontalIcon,
  AlignCenterVerticalIcon,
  AlignEndHorizontalIcon,
  AlignEndVerticalIcon,
  AlignHorizontalSpaceAroundIcon,
  AlignStartHorizontalIcon,
  AlignStartVerticalIcon,
  AlignVerticalSpaceAroundIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  BringToFrontIcon,
  CableIcon,
  ChevronDownIcon,
  ClipboardPasteIcon,
  CopyIcon,
  EllipsisIcon,
  FoldVerticalIcon,
  GroupIcon,
  HandIcon,
  LayersIcon,
  LockIcon,
  LockOpenIcon,
  MinusIcon,
  MousePointer2Icon,
  NetworkIcon,
  PaletteIcon,
  PlusIcon,
  Redo2Icon,
  ScanIcon,
  ScissorsIcon,
  SearchIcon,
  SendToBackIcon,
  ShapesIcon,
  SlashIcon,
  SlidersHorizontalIcon,
  SplitIcon,
  SquareDashedMousePointerIcon,
  SquarePenIcon,
  TextCursorInputIcon,
  Trash2Icon,
  Undo2Icon,
  UngroupIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { usePaletteMark } from "@/registry/native/lib/palette-color"

const ICONS = {
  open: SquarePenIcon,
  inspect: SlidersHorizontalIcon,
  rename: TextCursorInputIcon,
  connect: CableIcon,
  "part-up": ArrowUpIcon,
  "part-down": ArrowDownIcon,
  duplicate: CopyIcon,
  copy: CopyIcon,
  cut: ScissorsIcon,
  group: GroupIcon,
  ungroup: UngroupIcon,
  collapse: FoldVerticalIcon,
  align: AlignStartVerticalIcon,
  "align-left": AlignStartVerticalIcon,
  "align-center": AlignCenterVerticalIcon,
  "align-right": AlignEndVerticalIcon,
  "align-top": AlignStartHorizontalIcon,
  "align-middle": AlignCenterHorizontalIcon,
  "align-bottom": AlignEndHorizontalIcon,
  distribute: AlignHorizontalSpaceAroundIcon,
  "distribute-horizontal": AlignHorizontalSpaceAroundIcon,
  "distribute-vertical": AlignVerticalSpaceAroundIcon,
  order: LayersIcon,
  front: BringToFrontIcon,
  forward: ArrowUpIcon,
  backward: ArrowDownIcon,
  back: SendToBackIcon,
  color: PaletteIcon,
  "lock-node": LockIcon,
  insert: PlusIcon,
  "edge-shape": SplitIcon,
  "edge-straighten": SlashIcon,
  paste: ClipboardPasteIcon,
  "select-all": MousePointer2Icon,
  fit: ScanIcon,
  "zoom-reset": SearchIcon,
  "zoom-in": PlusIcon,
  "zoom-out": MinusIcon,
  search: SearchIcon,
  tidy: NetworkIcon,
  undo: Undo2Icon,
  redo: Redo2Icon,
  delete: Trash2Icon,
  select: MousePointer2Icon,
  hand: HandIcon,
  lock: LockIcon,
  unlock: LockOpenIcon,
  add: PlusIcon,
  "select-mode": SquareDashedMousePointerIcon,
  tools: ShapesIcon,
  more: EllipsisIcon,
  menu: ChevronDownIcon,
}

type CanvasIconId = keyof typeof ICONS

/** The same names as the website's. The text around one gives it its size and colour. */
const CANVAS_ICONS = Object.fromEntries(
  Object.entries(ICONS).map(([id, Icon]) => [id, <Icon key={id} />])
) as Record<CanvasIconId, React.ReactElement>

/** A dot in a palette colour, or a ring for none. */
function CanvasSwatch({ color }: { color: string }) {
  const getMark = usePaletteMark()
  const isNone = color === "none"
  return (
    <View
      data-slot="canvas-swatch"
      data-none={isNone}
      className="cn-canvas-swatch shrink-0"
      style={isNone ? undefined : { backgroundColor: getMark(color) }}
    />
  )
}

/** What a command or a tool shows: its own icon, else the canvas's for its id. */
function getCanvasIcon({
  id,
  icon,
  color,
}: {
  id: string
  icon?: React.ReactNode
  color?: string
}): React.ReactNode {
  if (color) return <CanvasSwatch color={color} />
  return icon ?? (id in CANVAS_ICONS ? Reflect.get(CANVAS_ICONS, id) : null)
}

export { CANVAS_ICONS, CanvasSwatch, getCanvasIcon }
