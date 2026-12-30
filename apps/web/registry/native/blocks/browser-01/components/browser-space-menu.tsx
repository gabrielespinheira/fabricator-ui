import * as React from "react"

import {
  BrowserContext,
  useBrowserContext,
} from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { SPACE_COLORS } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-color"
import type { BrowserSpace } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { browserIcons } from "@/registry/native/blocks/browser-01/components/browser-icons"
import { useIsAtRest } from "@/registry/native/blocks/browser-01/components/browser-swiper"
import { Button } from "@/registry/native/ui/button"
import { ColorPicker } from "@/registry/native/ui/color-picker"
import { Field, FieldLabel } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** A space's name and colour. The window follows the colour as it's picked. */
export function SpaceMenu({ space }: { space: BrowserSpace }) {
  const browser = useBrowserContext()
  const isAtRest = useIsAtRest(space.id)
  return (
    <Popover
      // A new space opens this by itself, once it has swiped into place.
      open={browser.editingId === space.id && isAtRest}
      onOpenChange={(isOpen) => browser.setEditing(isOpen ? space.id : null)}
    >
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            hitSlop={8}
            accessibilityLabel={`Name and color of ${space.name}`}
          />
        }
      >
        <TextStyle className="text-muted-foreground">
          {browserIcons.space}
        </TextStyle>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        accessibilityLabel={`${space.name} space`}
        className="gap-(--density-12)"
      >
        <BrowserContext value={browser}>
          <SpaceFields space={space} />
        </BrowserContext>
      </PopoverContent>
    </Popover>
  )
}

function SpaceFields({ space }: { space: BrowserSpace }) {
  const { changeSpace, removeSpace, setEditing, spaces } = useBrowserContext()
  return (
    <>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          selectTextOnFocus
          accessibilityLabel="Name"
          returnKeyType="done"
          value={space.name}
          onChangeText={(name) => changeSpace(space.id, { name })}
          onBlur={() => {
            if (!space.name.trim()) changeSpace(space.id, { name: "Untitled" })
          }}
        />
      </Field>
      <ColorPicker
        value={space.color}
        onValueChange={(color) => changeSpace(space.id, { color })}
        swatches={SPACE_COLORS}
      />
      {spaces.length > 1 ? (
        <Button
          variant="ghost"
          className="self-start"
          onPress={() => {
            setEditing(null)
            removeSpace(space.id)
          }}
        >
          <TextStyle className="text-destructive-text">
            {browserIcons.remove}
            <Text weight="medium">Delete space</Text>
          </TextStyle>
        </Button>
      ) : null}
    </>
  )
}
