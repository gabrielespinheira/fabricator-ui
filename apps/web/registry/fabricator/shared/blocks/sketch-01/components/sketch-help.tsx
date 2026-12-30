"use client"

import { SketchBar } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-bar"
import { sketchIcons } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-icons"
import { Button } from "@/registry/bases/__base__/ui/button"
import { CanvasPanel, useCanvas } from "@/registry/bases/__base__/ui/canvas"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"

/** Keys the toolbar can't show, because they aren't tools. */
const MOVES = [
  { label: "Move the view", keys: "Space" },
  { label: "Zoom", keys: "⌘ scroll" },
  { label: "Keep the sides equal", keys: "⇧ drag" },
  { label: "Every command", keys: "⌘K" },
]

/** The key of every tool, read from the tools, so it's never out of date. */
export function SketchHelp() {
  const { tools } = useCanvas()
  const keys = [
    ...tools.flatMap(({ label, shortcut }) =>
      shortcut ? [{ label, keys: shortcut.toUpperCase() }] : []
    ),
    ...MOVES,
  ]
  return (
    <CanvasPanel position="bottom-end">
      <Popover>
        <SketchBar>
          <PopoverTrigger
            render={
              <Button variant="ghost" size="icon" aria-label="Keyboard keys" />
            }
          >
            {sketchIcons.help}
          </PopoverTrigger>
        </SketchBar>
        <PopoverContent side="top" align="end" className="w-64">
          <PopoverHeader>
            <PopoverTitle>Keyboard keys</PopoverTitle>
          </PopoverHeader>
          <dl className="grid gap-(--density-gap-8)">
            {keys.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-(--density-gap-12)"
              >
                <dt className="text-muted-foreground">{item.label}</dt>
                <dd>
                  <Kbd>{item.keys}</Kbd>
                </dd>
              </div>
            ))}
          </dl>
        </PopoverContent>
      </Popover>
    </CanvasPanel>
  )
}
