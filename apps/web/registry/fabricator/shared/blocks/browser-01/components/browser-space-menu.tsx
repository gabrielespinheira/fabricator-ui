"use client"

import { browserIcons } from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { SPACE_COLORS } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-color"
import type { BrowserSpace } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ColorPicker } from "@/registry/bases/__base__/ui/color-picker"
import { Field, FieldLabel } from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"

/** A space's name and colour. The window follows the colour as it's picked. */
export function SpaceMenu({ space }: { space: BrowserSpace }) {
  const { changeSpace, removeSpace, setEditing, editingId, spaces } =
    useBrowserContext()
  return (
    <Popover
      open={editingId === space.id}
      onOpenChange={(isOpen) => setEditing(isOpen ? space.id : null)}
    >
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Name and color of ${space.name}`}
            className="text-(--app-shell-frame-muted)"
          />
        }
      >
        {browserIcons.space}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={`${space.name} space`}
        className="w-auto"
      >
        <Field>
          <FieldLabel htmlFor={`${space.id}-name`}>Name</FieldLabel>
          <Input
            id={`${space.id}-name`}
            value={space.name}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) =>
              changeSpace(space.id, { name: event.target.value })
            }
            onBlur={() => {
              if (!space.name.trim())
                changeSpace(space.id, { name: "Untitled" })
            }}
          />
        </Field>
        <ColorPicker
          value={space.color}
          onValueChange={(color) => changeSpace(space.id, { color })}
          swatches={SPACE_COLORS}
        />
        {spaces.length > 1 && (
          <Button
            variant="ghost"
            className="justify-start text-destructive-text"
            onClick={() => {
              setEditing(null)
              removeSpace(space.id)
            }}
          >
            {browserIcons.remove}
            Delete space
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
