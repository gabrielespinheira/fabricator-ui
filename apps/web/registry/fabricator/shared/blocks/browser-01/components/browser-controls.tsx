"use client"

import * as React from "react"

import type { SaveFile } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { Input } from "@/registry/bases/__base__/ui/input"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

/** A short report of what just happened, with a way back. */
export function notifyBrowser(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  const id = toast.add({
    title: message,
    actionProps: action && {
      children: action.label,
      onClick: () => {
        action.onSelect()
        toast.close(id)
      },
    },
  })
}

/** Reads a file as it arrives, then hands it to the person's own browser. */
export const saveFile: SaveFile = async ({ address, name }, onProgress) => {
  const response = await fetch(address)
  if (!response.ok || !response.body) throw new Error("The file didn't load.")
  const total = Number(response.headers.get("content-length"))
  const chunks: BlobPart[] = []
  let received = 0
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    if (total) onProgress(Math.min(received / total, 1))
  }
  const url = URL.createObjectURL(new Blob(chunks))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  // The download has its own copy once it has started.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** An icon button named by a tooltip. */
export function BrowserIconButton({
  label,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            {...props}
          />
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** A name being typed over its own row. Escape leaves it as it was. */
export function NameField({
  label,
  value,
  onDone,
}: {
  label: string
  value: string
  onDone: (name: string | null) => void
}) {
  // Leaving the field keeps the name, but not once Escape has said no.
  const isOver = React.useRef(false)
  const finish = (name: string | null) => {
    if (isOver.current) return
    isOver.current = true
    onDone(name)
  }
  return (
    <Input
      autoFocus
      aria-label={label}
      defaultValue={value}
      className="h-(--density-32)"
      data-sortable-ignore
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => finish(event.currentTarget.value)}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (isImeComposing(event.nativeEvent)) return
        if (event.key === "Enter") finish(event.currentTarget.value)
        if (event.key === "Escape") finish(null)
      }}
    />
  )
}

export type MenuEntry = {
  id: string
  label: string
  icon?: React.ReactNode
  isDisabled?: boolean
  isDestructive?: boolean
  /** Starts a new group. */
  isFirst?: boolean
  onSelect?: () => void
  entries?: readonly MenuEntry[]
}

const DROPDOWN = {
  Group: DropdownMenuGroup,
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
}
const CONTEXT: typeof DROPDOWN = {
  Group: ContextMenuGroup,
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
}

/** One list for a row's ⋯ button and for its right click. */
export function MenuEntries({
  entries,
  kind,
}: {
  entries: readonly MenuEntry[]
  kind: "dropdown" | "context"
}) {
  const parts = kind === "dropdown" ? DROPDOWN : CONTEXT
  const groups: MenuEntry[][] = []
  for (const entry of entries) {
    if (entry.isFirst || !groups.length) groups.push([])
    groups.at(-1)?.push(entry)
  }
  return groups.map((group, index) => (
    <React.Fragment key={group[0]?.id}>
      {index > 0 && <parts.Separator />}
      <parts.Group>
        {group.map((entry) =>
          entry.entries ? (
            <parts.Sub key={entry.id}>
              <parts.SubTrigger>
                {entry.icon}
                {entry.label}
              </parts.SubTrigger>
              <parts.SubContent>
                <MenuEntries entries={entry.entries} kind={kind} />
              </parts.SubContent>
            </parts.Sub>
          ) : (
            <parts.Item
              key={entry.id}
              disabled={entry.isDisabled}
              variant={entry.isDestructive ? "destructive" : "default"}
              onClick={entry.onSelect}
            >
              {entry.icon}
              {entry.label}
            </parts.Item>
          )
        )}
      </parts.Group>
    </React.Fragment>
  ))
}
