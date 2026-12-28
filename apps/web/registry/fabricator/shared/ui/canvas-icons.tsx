"use client"

// The Canvas's icons, by command id. A command is data that both platforms
// share and an icon is one platform's own, so this is where they meet. A
// command or a tool that brings an icon keeps it.
import * as React from "react"

import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const CANVAS_ICONS = {
  open: (
    <IconPlaceholder
      lucide="SquarePenIcon"
      tabler="IconEdit"
      hugeicons="PencilEdit02Icon"
      phosphor="NotePencilIcon"
      remixicon="RiEditBoxLine"
      aria-hidden
    />
  ),
  inspect: (
    <IconPlaceholder
      lucide="SlidersHorizontalIcon"
      tabler="IconAdjustmentsHorizontal"
      hugeicons="SlidersHorizontalIcon"
      phosphor="SlidersHorizontalIcon"
      remixicon="RiEqualizer2Line"
      aria-hidden
    />
  ),
  rename: (
    <IconPlaceholder
      lucide="TextCursorInputIcon"
      tabler="IconCursorText"
      hugeicons="CursorTextIcon"
      phosphor="CursorTextIcon"
      remixicon="RiInputCursorMove"
      aria-hidden
    />
  ),
  connect: (
    <IconPlaceholder
      lucide="CableIcon"
      tabler="IconPlug"
      hugeicons="ConnectIcon"
      phosphor="PlugsConnectedIcon"
      remixicon="RiPlugLine"
      aria-hidden
    />
  ),
  "part-up": (
    <IconPlaceholder
      lucide="ArrowUpIcon"
      tabler="IconArrowUp"
      hugeicons="ArrowUp01Icon"
      phosphor="ArrowUpIcon"
      remixicon="RiArrowUpLine"
      aria-hidden
    />
  ),
  "part-down": (
    <IconPlaceholder
      lucide="ArrowDownIcon"
      tabler="IconArrowDown"
      hugeicons="ArrowDown01Icon"
      phosphor="ArrowDownIcon"
      remixicon="RiArrowDownLine"
      aria-hidden
    />
  ),
  duplicate: (
    <IconPlaceholder
      lucide="CopyIcon"
      tabler="IconCopy"
      hugeicons="Copy01Icon"
      phosphor="CopyIcon"
      remixicon="RiFileCopyLine"
      aria-hidden
    />
  ),
  copy: (
    <IconPlaceholder
      lucide="CopyIcon"
      tabler="IconCopy"
      hugeicons="Copy01Icon"
      phosphor="CopyIcon"
      remixicon="RiFileCopyLine"
      aria-hidden
    />
  ),
  cut: (
    <IconPlaceholder
      lucide="ScissorsIcon"
      tabler="IconCut"
      hugeicons="ScissorIcon"
      phosphor="ScissorsIcon"
      remixicon="RiScissorsLine"
      aria-hidden
    />
  ),
  group: (
    <IconPlaceholder
      lucide="GroupIcon"
      tabler="IconBoxMultiple"
      hugeicons="GroupItemsIcon"
      phosphor="SelectionPlusIcon"
      remixicon="RiGroupLine"
      aria-hidden
    />
  ),
  ungroup: (
    <IconPlaceholder
      lucide="UngroupIcon"
      tabler="IconBoxOff"
      hugeicons="UngroupItemsIcon"
      phosphor="SelectionSlashIcon"
      remixicon="RiFolderReduceLine"
      aria-hidden
    />
  ),
  collapse: (
    <IconPlaceholder
      lucide="FoldVerticalIcon"
      tabler="IconFold"
      hugeicons="FoldVerticalIcon"
      phosphor="ArrowsInLineVerticalIcon"
      remixicon="RiCollapseVerticalLine"
      aria-hidden
    />
  ),
  align: (
    <IconPlaceholder
      lucide="AlignStartVerticalIcon"
      tabler="IconLayoutAlignLeft"
      hugeicons="AlignLeftIcon"
      phosphor="AlignLeftIcon"
      remixicon="RiAlignItemLeftLine"
      aria-hidden
    />
  ),
  "align-left": (
    <IconPlaceholder
      lucide="AlignStartVerticalIcon"
      tabler="IconLayoutAlignLeft"
      hugeicons="AlignLeftIcon"
      phosphor="AlignLeftIcon"
      remixicon="RiAlignItemLeftLine"
      aria-hidden
    />
  ),
  "align-center": (
    <IconPlaceholder
      lucide="AlignCenterVerticalIcon"
      tabler="IconLayoutAlignCenter"
      hugeicons="AlignHorizontalCenterIcon"
      phosphor="AlignCenterHorizontalIcon"
      remixicon="RiAlignItemHorizontalCenterLine"
      aria-hidden
    />
  ),
  "align-right": (
    <IconPlaceholder
      lucide="AlignEndVerticalIcon"
      tabler="IconLayoutAlignRight"
      hugeicons="AlignRightIcon"
      phosphor="AlignRightIcon"
      remixicon="RiAlignItemRightLine"
      aria-hidden
    />
  ),
  "align-top": (
    <IconPlaceholder
      lucide="AlignStartHorizontalIcon"
      tabler="IconLayoutAlignTop"
      hugeicons="AlignTopIcon"
      phosphor="AlignTopIcon"
      remixicon="RiAlignItemTopLine"
      aria-hidden
    />
  ),
  "align-middle": (
    <IconPlaceholder
      lucide="AlignCenterHorizontalIcon"
      tabler="IconLayoutAlignMiddle"
      hugeicons="AlignVerticalCenterIcon"
      phosphor="AlignCenterVerticalIcon"
      remixicon="RiAlignItemVerticalCenterLine"
      aria-hidden
    />
  ),
  "align-bottom": (
    <IconPlaceholder
      lucide="AlignEndHorizontalIcon"
      tabler="IconLayoutAlignBottom"
      hugeicons="AlignBottomIcon"
      phosphor="AlignBottomIcon"
      remixicon="RiAlignItemBottomLine"
      aria-hidden
    />
  ),
  distribute: (
    <IconPlaceholder
      lucide="AlignHorizontalSpaceAroundIcon"
      tabler="IconLayoutDistributeVertical"
      hugeicons="AlignHorizontalSpaceAroundIcon"
      phosphor="ColumnsIcon"
      remixicon="RiLayoutColumnLine"
      aria-hidden
    />
  ),
  "distribute-horizontal": (
    <IconPlaceholder
      lucide="AlignHorizontalSpaceAroundIcon"
      tabler="IconLayoutDistributeVertical"
      hugeicons="AlignHorizontalSpaceAroundIcon"
      phosphor="ColumnsIcon"
      remixicon="RiLayoutColumnLine"
      aria-hidden
    />
  ),
  "distribute-vertical": (
    <IconPlaceholder
      lucide="AlignVerticalSpaceAroundIcon"
      tabler="IconLayoutDistributeHorizontal"
      hugeicons="AlignVerticalSpaceAroundIcon"
      phosphor="RowsIcon"
      remixicon="RiLayoutRowLine"
      aria-hidden
    />
  ),
  order: (
    <IconPlaceholder
      lucide="LayersIcon"
      tabler="IconStack2"
      hugeicons="Layers01Icon"
      phosphor="StackIcon"
      remixicon="RiStackLine"
      aria-hidden
    />
  ),
  front: (
    <IconPlaceholder
      lucide="BringToFrontIcon"
      tabler="IconStack2"
      hugeicons="Layers01Icon"
      phosphor="StackIcon"
      remixicon="RiBringToFront"
      aria-hidden
    />
  ),
  forward: (
    <IconPlaceholder
      lucide="ArrowUpIcon"
      tabler="IconArrowUp"
      hugeicons="ArrowUpIcon"
      phosphor="ArrowUpIcon"
      remixicon="RiArrowUpLine"
      aria-hidden
    />
  ),
  backward: (
    <IconPlaceholder
      lucide="ArrowDownIcon"
      tabler="IconArrowDown"
      hugeicons="ArrowDown02Icon"
      phosphor="ArrowDownIcon"
      remixicon="RiArrowDownLine"
      aria-hidden
    />
  ),
  back: (
    <IconPlaceholder
      lucide="SendToBackIcon"
      tabler="IconStack3"
      hugeicons="Layers02Icon"
      phosphor="StackSimpleIcon"
      remixicon="RiSendToBack"
      aria-hidden
    />
  ),
  color: (
    <IconPlaceholder
      lucide="PaletteIcon"
      tabler="IconPalette"
      hugeicons="PaintBoardIcon"
      phosphor="PaletteIcon"
      remixicon="RiPaletteLine"
      aria-hidden
    />
  ),
  "lock-node": (
    <IconPlaceholder
      lucide="LockIcon"
      tabler="IconLock"
      hugeicons="SquareLock02Icon"
      phosphor="LockKeyIcon"
      remixicon="RiLockLine"
      aria-hidden
    />
  ),
  insert: (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
      aria-hidden
    />
  ),
  "edge-shape": (
    <IconPlaceholder
      lucide="SplitIcon"
      tabler="IconArrowsSplit"
      hugeicons="GitBranchIcon"
      phosphor="GitForkIcon"
      remixicon="RiGitBranchLine"
      aria-hidden
    />
  ),
  "edge-straighten": (
    <IconPlaceholder
      lucide="SlashIcon"
      tabler="IconSlash"
      hugeicons="SlashIcon"
      phosphor="LineSegmentIcon"
      remixicon="RiSubtractLine"
      aria-hidden
    />
  ),
  paste: (
    <IconPlaceholder
      lucide="ClipboardPasteIcon"
      tabler="IconClipboard"
      hugeicons="ClipboardIcon"
      phosphor="ClipboardIcon"
      remixicon="RiClipboardLine"
      aria-hidden
    />
  ),
  "select-all": (
    <IconPlaceholder
      lucide="MousePointer2Icon"
      tabler="IconPointer"
      hugeicons="Cursor01Icon"
      phosphor="CursorIcon"
      remixicon="RiCursorLine"
      aria-hidden
    />
  ),
  fit: (
    <IconPlaceholder
      lucide="ScanIcon"
      tabler="IconScan"
      hugeicons="CenterFocusIcon"
      phosphor="FrameCornersIcon"
      remixicon="RiFullscreenLine"
      aria-hidden
    />
  ),
  "zoom-reset": (
    <IconPlaceholder
      lucide="SearchIcon"
      tabler="IconSearch"
      hugeicons="SearchIcon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiSearchLine"
      aria-hidden
    />
  ),
  "zoom-in": (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
      aria-hidden
    />
  ),
  "zoom-out": (
    <IconPlaceholder
      lucide="MinusIcon"
      tabler="IconMinus"
      hugeicons="MinusSignIcon"
      phosphor="MinusIcon"
      remixicon="RiSubtractLine"
      aria-hidden
    />
  ),
  search: (
    <IconPlaceholder
      lucide="SearchIcon"
      tabler="IconSearch"
      hugeicons="SearchIcon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiSearchLine"
      aria-hidden
    />
  ),
  tidy: (
    <IconPlaceholder
      lucide="NetworkIcon"
      tabler="IconHierarchy2"
      hugeicons="HierarchyIcon"
      phosphor="TreeStructureIcon"
      remixicon="RiNodeTree"
      aria-hidden
    />
  ),
  undo: (
    <IconPlaceholder
      lucide="Undo2Icon"
      tabler="IconArrowBackUp"
      hugeicons="Undo02Icon"
      phosphor="ArrowUUpLeftIcon"
      remixicon="RiArrowGoBackLine"
      aria-hidden
    />
  ),
  redo: (
    <IconPlaceholder
      lucide="Redo2Icon"
      tabler="IconArrowForwardUp"
      hugeicons="Redo02Icon"
      phosphor="ArrowUUpRightIcon"
      remixicon="RiArrowGoForwardLine"
      aria-hidden
    />
  ),
  delete: (
    <IconPlaceholder
      lucide="Trash2Icon"
      tabler="IconTrash"
      hugeicons="Delete02Icon"
      phosphor="TrashIcon"
      remixicon="RiDeleteBinLine"
      aria-hidden
    />
  ),
  select: (
    <IconPlaceholder
      lucide="MousePointer2Icon"
      tabler="IconPointer"
      hugeicons="Cursor01Icon"
      phosphor="CursorIcon"
      remixicon="RiCursorLine"
      aria-hidden
    />
  ),
  hand: (
    <IconPlaceholder
      lucide="HandIcon"
      tabler="IconHandStop"
      hugeicons="HandIcon"
      phosphor="HandIcon"
      remixicon="RiHand"
      aria-hidden
    />
  ),
  lock: (
    <IconPlaceholder
      lucide="LockIcon"
      tabler="IconLock"
      hugeicons="SquareLock02Icon"
      phosphor="LockKeyIcon"
      remixicon="RiLockLine"
      aria-hidden
    />
  ),
  unlock: (
    <IconPlaceholder
      lucide="LockOpenIcon"
      tabler="IconLockOpen"
      hugeicons="SquareUnlock02Icon"
      phosphor="LockOpenIcon"
      remixicon="RiLockUnlockLine"
      aria-hidden
    />
  ),
  add: (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
      aria-hidden
    />
  ),
  "select-mode": (
    <IconPlaceholder
      lucide="SquareDashedMousePointerIcon"
      tabler="IconPointerPlus"
      hugeicons="CursorRectangleSelectionIcon"
      phosphor="SelectionPlusIcon"
      remixicon="RiCheckboxMultipleLine"
      aria-hidden
    />
  ),
  tools: (
    <IconPlaceholder
      lucide="ShapesIcon"
      tabler="IconShape"
      hugeicons="ShapesIcon"
      phosphor="ShapesIcon"
      remixicon="RiShapesLine"
      aria-hidden
    />
  ),
  more: (
    <IconPlaceholder
      lucide="EllipsisIcon"
      tabler="IconDots"
      hugeicons="MoreHorizontalCircle01Icon"
      phosphor="DotsThreeIcon"
      remixicon="RiMoreLine"
      aria-hidden
    />
  ),
  menu: (
    <IconPlaceholder
      lucide="ChevronDownIcon"
      tabler="IconChevronDown"
      hugeicons="ArrowDown01Icon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      aria-hidden
    />
  ),
} satisfies Record<string, React.ReactNode>

/** A dot in a palette colour, or a ring for none. */
function CanvasSwatch({ color }: { color: string }) {
  const isNone = color === "none"
  return (
    <span
      aria-hidden
      data-slot="canvas-swatch"
      data-none={isNone || undefined}
      className="cn-canvas-swatch block shrink-0"
      style={isNone ? undefined : getPaletteVariables(color)}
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
