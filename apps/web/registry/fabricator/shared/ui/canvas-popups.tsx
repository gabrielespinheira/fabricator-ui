"use client"

// What opens over a Canvas's buttons: tooltips, menus and a group of tools.
// Only `canvas-popup-triggers` loads it, once there's a button to open one
// from, so a graph shows without waiting for it.
import * as React from "react"

import { getShortcutTip } from "@/registry/bases/__base__/lib/canvas-command-model"
import { type CanvasTool } from "@/registry/bases/__base__/lib/canvas-tool-model"
import {
  CANVAS_ICONS,
  getCanvasIcon,
} from "@/registry/bases/__base__/ui/canvas-icons"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  ControlMenu,
  ControlTooltip,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

type CanvasToolGroupProps = {
  /** The group's name, on its button and its popup. */
  name: string
  tools: readonly CanvasTool[]
  /** The tool in use. */
  tool: string
  /** Writes a shortcut the way this keyboard does. */
  format: (shortcut: string) => string
  /** The button it opens from. */
  render: React.ReactElement
  onChoose: (id: string) => void
}

/** The rest of a tool's group, over its button. */
function CanvasToolGroup({
  name,
  tools,
  tool,
  format,
  render,
  onChoose,
  isOpen,
  onOpenChange,
}: CanvasToolGroupProps & {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const isChosen = React.useRef(false)
  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        isChosen.current = false
        onOpenChange(open)
      }}
    >
      <ControlTooltip label={name}>
        <PopoverTrigger render={render}>{CANVAS_ICONS.menu}</PopoverTrigger>
      </ControlTooltip>
      <PopoverContent
        side="top"
        sideOffset={12}
        aria-label={name}
        // The canvas takes focus once there's a tool to use on it.
        finalFocus={() => !isChosen.current}
        className="cn-canvas-tool-group"
      >
        <ToggleGroup
          aria-label={name}
          value={[tool]}
          onValueChange={(value: string[]) => {
            isChosen.current = true
            onOpenChange(false)
            onChoose(value[0] ?? tool)
          }}
          className="grid grid-cols-5"
        >
          {tools.map((item) => (
            <ControlTooltip
              key={item.id}
              label={getShortcutTip(item.label, item.shortcut, format)}
            >
              <ToggleGroupItem
                value={item.id}
                aria-label={item.label}
                className="cn-canvas-tool-group-item"
              >
                {getCanvasIcon(item) ?? item.label}
              </ToggleGroupItem>
            </ControlTooltip>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  )
}

export { CanvasToolGroup, ControlMenu, ControlTooltip }
export { type CanvasToolGroupProps }
