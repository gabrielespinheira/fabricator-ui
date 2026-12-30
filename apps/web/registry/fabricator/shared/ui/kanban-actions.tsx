"use client"

// What can be done to cards and columns, as menus. Each one is drawn from the
// board's commands, so a card's menu, its context menu, a column's menu and
// the selection bar follow whatever an app changed about them.
import * as React from "react"

import type { KanbanController } from "@/registry/bases/__base__/hooks/use-kanban"
import {
  getKanbanEditableProperties,
  type KanbanCommandDetails,
  type KanbanCommandSurface,
} from "@/registry/bases/__base__/hooks/use-kanban-commands"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/bases/__base__/lib/command-set"
import type { KanbanColumn } from "@/registry/bases/__base__/lib/kanban-model"
import {
  getPaletteName,
  PALETTE_NAMES,
} from "@/registry/bases/__base__/lib/palette-model"
import {
  isMultiProperty,
  type PropertyDefinition,
  readPropertyKeys,
  togglePropertyOption,
} from "@/registry/bases/__base__/lib/property-model"
import type {
  ControlMenuGroup,
  ControlMenuItem,
} from "@/registry/bases/__base__/ui/control-menu"
import {
  PropertyAvatar,
  PropertyIcon,
  PropertyMark,
} from "@/registry/bases/__base__/ui/property-icons"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** The icon of a command of ours. */
function getKanbanCommandIcon(id: string): React.ReactNode {
  switch (id) {
    case "open":
      return (
        <IconPlaceholder
          lucide="MaximizeIcon"
          tabler="IconMaximize"
          hugeicons="ArrowExpandIcon"
          phosphor="CornersOutIcon"
          remixicon="RiFullscreenLine"
        />
      )
    case "move":
    case "move-column-right":
      return (
        <IconPlaceholder
          lucide="ArrowRightIcon"
          tabler="IconArrowForward"
          hugeicons="ArrowRightIcon"
          phosphor="ShareFatIcon"
          remixicon="RiShareForwardLine"
        />
      )
    case "edit":
      return (
        <IconPlaceholder
          lucide="SquarePenIcon"
          tabler="IconEdit"
          hugeicons="PencilEdit02Icon"
          phosphor="NotePencilIcon"
          remixicon="RiEditBoxLine"
        />
      )
    case "move-to-top":
      return (
        <IconPlaceholder
          lucide="ArrowUpIcon"
          tabler="IconArrowUp"
          hugeicons="ArrowUpIcon"
          phosphor="ArrowUpIcon"
          remixicon="RiArrowUpLine"
        />
      )
    case "move-to-bottom":
      return (
        <IconPlaceholder
          lucide="ArrowDownIcon"
          tabler="IconArrowDown"
          hugeicons="ArrowDown02Icon"
          phosphor="ArrowDownIcon"
          remixicon="RiArrowDownLine"
        />
      )
    case "duplicate":
      return (
        <IconPlaceholder
          lucide="CopyIcon"
          tabler="IconCopy"
          hugeicons="Copy01Icon"
          phosphor="CopyIcon"
          remixicon="RiFileCopyLine"
        />
      )
    case "select":
      return (
        <IconPlaceholder
          lucide="SquareCheckIcon"
          tabler="IconSquareCheck"
          hugeicons="CheckmarkSquare02Icon"
          phosphor="CheckSquareIcon"
          remixicon="RiCheckboxLine"
        />
      )
    case "archive":
      return (
        <IconPlaceholder
          lucide="ArchiveIcon"
          tabler="IconArchive"
          hugeicons="Archive01Icon"
          phosphor="ArchiveIcon"
          remixicon="RiArchiveLine"
        />
      )
    case "delete":
    case "delete-column":
      return (
        <IconPlaceholder
          lucide="Trash2Icon"
          tabler="IconTrash"
          hugeicons="Delete02Icon"
          phosphor="TrashIcon"
          remixicon="RiDeleteBinLine"
        />
      )
    case "clear-selection":
      return (
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      )
    case "undo":
      return (
        <IconPlaceholder
          lucide="Undo2Icon"
          tabler="IconArrowBackUp"
          hugeicons="Undo02Icon"
          phosphor="ArrowUUpLeftIcon"
          remixicon="RiArrowGoBackLine"
        />
      )
    case "search":
      return (
        <IconPlaceholder
          lucide="SearchIcon"
          tabler="IconSearch"
          hugeicons="SearchIcon"
          phosphor="MagnifyingGlassIcon"
          remixicon="RiSearchLine"
        />
      )
    case "add-card":
    case "add-column":
      return (
        <IconPlaceholder
          lucide="PlusIcon"
          tabler="IconPlus"
          hugeicons="PlusSignIcon"
          phosphor="PlusIcon"
          remixicon="RiAddLine"
        />
      )
    case "rename-column":
      return (
        <IconPlaceholder
          lucide="PencilIcon"
          tabler="IconPencil"
          hugeicons="EditIcon"
          phosphor="PencilIcon"
          remixicon="RiPencilLine"
        />
      )
    case "color-column":
      return (
        <IconPlaceholder
          lucide="PaletteIcon"
          tabler="IconPalette"
          hugeicons="PaintBoardIcon"
          phosphor="PaletteIcon"
          remixicon="RiPaletteLine"
        />
      )
    case "limit-column":
      return (
        <IconPlaceholder
          lucide="CircleAlertIcon"
          tabler="IconExclamationCircle"
          hugeicons="AlertCircleIcon"
          phosphor="WarningCircleIcon"
          remixicon="RiErrorWarningLine"
        />
      )
    case "move-column-left":
      return (
        <IconPlaceholder
          lucide="ArrowLeftIcon"
          tabler="IconArrowLeft"
          hugeicons="ArrowLeft02Icon"
          phosphor="ArrowLeftIcon"
          remixicon="RiArrowLeftLine"
        />
      )
    case "collapse-column":
      return (
        <IconPlaceholder
          lucide="MinusIcon"
          tabler="IconMinus"
          hugeicons="MinusSignIcon"
          phosphor="MinusIcon"
          remixicon="RiSubtractLine"
        />
      )
    case "hide-column":
      return (
        <IconPlaceholder
          lucide="EyeOffIcon"
          tabler="IconEyeClosed"
          hugeicons="ViewOffIcon"
          phosphor="EyeSlashIcon"
          remixicon="RiEyeOffLine"
        />
      )
    default:
      return undefined
  }
}

/** A command with its icon: the app's, or ours. */
function withIcon(view: CommandView): CommandView {
  return { ...view, icon: view.icon ?? getKanbanCommandIcon(view.id) }
}

function getCards<Item>(board: KanbanController<Item>, ids: readonly string[]) {
  return ids.flatMap((id) => {
    const item = board.byId.get(id)
    return item === undefined ? [] : [item]
  })
}

/** Every column and lane a card can go to, as checks with its own place marked. */
function getKanbanMoveItems<Item>(
  board: KanbanController<Item>,
  ids: readonly string[],
  details: KanbanCommandDetails<Item> = {}
): ControlMenuItem[] {
  const { labels } = board
  const cards = getCards(board, ids)
  const lanes = board.lanes?.length
    ? [...board.lanes, { id: null, name: labels.noLane }]
    : [{ id: null, name: "" }]
  return lanes.flatMap((lane) =>
    board.groups.map(({ column, items }) => {
      const inside = items.filter(
        (item) => !board.getLaneId || board.getLaneId(item) === lane.id
      )
      const here = new Set(inside.map(board.getId))
      const isHere = ids.length > 0 && ids.every((id) => here.has(id))
      const target = {
        ...details,
        items: cards,
        column,
        laneId: lane.id,
        index: inside.length,
      }
      return {
        type: "check" as const,
        id: `${column.id}/${lane.id ?? ""}`,
        label: lane.name ? labels.place(column.name, lane.name) : column.name,
        icon: <PropertyMark mark={column} />,
        isChecked: isHere,
        isDisabled:
          !isHere &&
          (board.getMoveBlock(ids, column.id, inside.length, lane.id) !==
            null ||
            !board.canRunCommand("move", target)),
        onSelect: () => {
          if (!isHere) board.runCommand("move", { source: "menu", ...target })
        },
      }
    })
  )
}

/** One choice property as a submenu. Several values keep it open. */
function getPropertyMenuItem<Item>(
  board: KanbanController<Item>,
  property: PropertyDefinition,
  ids: readonly string[],
  details: KanbanCommandDetails<Item>
): ControlMenuItem {
  const items = getCards(board, ids)
  const [first] = items
  const values = items.map((item) =>
    readPropertyKeys(board.getValue(item, property.id))
  )
  const canEdit = board.canRunCommand("edit", { ...details, items, property })
  return {
    type: "submenu",
    id: property.id,
    label: property.name,
    icon: <PropertyIcon property={property} />,
    groups: [
      {
        id: property.id,
        items: (property.options ?? [])
          .filter(({ isArchived }) => !isArchived)
          .map((option) => ({
            type: "check" as const,
            id: option.value,
            label: option.label,
            icon:
              property.type === "person" ? (
                <PropertyAvatar person={option} />
              ) : (
                <PropertyMark mark={option} />
              ),
            isChecked:
              values.length > 0 &&
              values.every((keys) => keys.includes(option.value)),
            isDisabled: !canEdit,
            staysOpen: isMultiProperty(property),
            onSelect: () => {
              board.runCommand("edit", {
                source: "menu",
                ...details,
                items,
                property,
                value: togglePropertyOption(
                  property,
                  first === undefined
                    ? null
                    : board.getValue(first, property.id),
                  option.value
                ),
              })
            },
          })),
      },
    ],
  }
}

function getKanbanChoiceItems<Item>(
  board: KanbanController<Item>,
  ids: readonly string[],
  details: KanbanCommandDetails<Item> = {}
) {
  return getKanbanEditableProperties(board).map((property) =>
    getPropertyMenuItem(board, property, ids, details)
  )
}

/** The colors a column can take, with its own checked. */
function getKanbanColorItems<Item>(
  board: KanbanController<Item>,
  column: KanbanColumn
): ControlMenuItem[] {
  return (board.colors ?? PALETTE_NAMES).map((color) => ({
    type: "check" as const,
    id: color,
    label: board.labels.colorName(color, getPaletteName(color)),
    icon: <PropertyMark mark={{ color }} />,
    isChecked: column.color === color,
    onSelect: () => {
      board.runCommand("color-column", { column, value: color, source: "menu" })
    },
  }))
}

/**
 * What a menu offers: the commands on its surface, in their groups. Moving,
 * editing and a color open their choices in place, unless the app gave the
 * command `items` of its own.
 */
function getKanbanCommandGroups<Item>(
  board: KanbanController<Item>,
  surface: KanbanCommandSurface | (string & {}),
  details: KanbanCommandDetails<Item>
): ControlMenuGroup[] {
  const own = { source: "menu" as const, ...details, surface }
  const ids = (own.items ?? []).map(board.getId)
  const open = (item: ControlMenuItem): ControlMenuItem[] => {
    if (item.type === "submenu") return [item]
    if (item.id === "move")
      return [
        {
          type: "submenu",
          id: item.id,
          label: item.label,
          icon: item.icon,
          groups: [{ id: item.id, items: getKanbanMoveItems(board, ids, own) }],
        },
      ]
    if (item.id === "edit") return getKanbanChoiceItems(board, ids, own)
    if (item.id === "color-column" && own.column)
      return [
        {
          type: "submenu",
          id: item.id,
          label: item.label,
          icon: item.icon,
          groups: [
            { id: item.id, items: getKanbanColorItems(board, own.column) },
          ],
        },
      ]
    return [item]
  }
  return getCommandMenu(board.getCommands(surface, own).map(withIcon), (id) =>
    board.runCommand(id, own)
  ).map((group) => ({ ...group, items: group.items.flatMap(open) }))
}

function getKanbanCardGroups<Item>(
  board: KanbanController<Item>,
  id: string,
  {
    onOpen,
    extra = [],
  }: { onOpen?: () => void; extra?: readonly ControlMenuItem[] }
): ControlMenuGroup[] {
  const item = board.byId.get(id)
  if (item === undefined) return []
  // A menu on a selected card acts on the whole selection.
  const ids =
    board.selectedIds.has(id) && board.selectedIds.size > 1
      ? [...board.selectedIds]
      : [id]
  const groups = getKanbanCommandGroups(board, "card-menu", {
    item,
    items: getCards(board, ids),
    openCard: onOpen,
  })
  if (ids.length > 1 || !extra.length) return groups
  // The app's items for one card go with Open.
  const open = groups.find((group) => group.id === "open")
  return [
    { id: "open", items: [...(open?.items ?? []), ...extra] },
    ...groups.filter((group) => group !== open),
  ]
}

export {
  getKanbanCardGroups,
  getKanbanChoiceItems,
  getKanbanColorItems,
  getKanbanCommandGroups,
  getKanbanCommandIcon,
  getKanbanMoveItems,
}
