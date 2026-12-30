"use client"

import * as React from "react"

import { sketchIcons } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-icons"
import { type SketchesController } from "@/registry/bases/__base__/blocks/sketch-01/hooks/use-sketches"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  type CanvasController,
  useCanvas,
} from "@/registry/bases/__base__/ui/canvas"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { Input } from "@/registry/bases/__base__/ui/input"
import { toast } from "@/registry/bases/__base__/ui/toast"

/** What the canvas shows behind the drawing. */
export const PAPERS = [
  { value: "dots", label: "Dots" },
  { value: "lines", label: "Grid" },
  { value: "none", label: "Plain" },
] as const

export type SketchPaper = (typeof PAPERS)[number]["value"]

/** The sketch's name, and behind it everything about the whole of it. */
export function SketchMenu({
  canvas: controller,
  sketches,
  paper,
  onPaperChange,
}: {
  canvas: CanvasController
  sketches: SketchesController
  paper: SketchPaper
  onPaperChange: (paper: SketchPaper) => void
}) {
  const canvas = useCanvas(controller)
  const [isRenaming, setRenaming] = React.useState(false)
  const { name, status, openId } = sketches
  const isReady = status === "ready"

  const remove = () => {
    const undo = sketches.remove()
    if (!undo) return
    const id = toast.add({
      title: `Deleted ${name}`,
      actionProps: {
        children: "Undo",
        onClick: () => {
          undo()
          toast.close(id)
        },
      },
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              className="max-w-full min-w-0 text-foreground"
            />
          }
        >
          {sketchIcons.menu}
          <span className="sr-only">Sketch menu:</span>
          <span className="truncate">{name || "Sketch"}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={sketches.create}>
              {sketchIcons.add}
              New sketch
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {sketchIcons.sketches}
                Open
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-w-72">
                <DropdownMenuRadioGroup
                  value={openId}
                  onValueChange={(id: string) => sketches.open(id)}
                >
                  {sketches.sketches.map((item) => (
                    <DropdownMenuRadioItem
                      key={item.id}
                      value={item.id}
                      closeOnClick
                    >
                      <span className="truncate">{item.name}</span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem
              disabled={!isReady}
              onClick={() => setRenaming(true)}
            >
              {sketchIcons.rename}
              Rename…
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!isReady}
              onClick={() => canvas.openSearch()}
            >
              {sketchIcons.find}
              Find on the sketch
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!isReady}
              onClick={() => canvas.runCommand("import")}
            >
              {sketchIcons.upload}
              Add a picture or a file
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {sketchIcons.paper}
                Paper
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={paper}
                  onValueChange={(value: SketchPaper) => onPaperChange(value)}
                >
                  {PAPERS.map(({ value, label }) => (
                    <DropdownMenuRadioItem key={value} value={value}>
                      {label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={!isReady || sketches.sketches.length < 2}
            onClick={remove}
          >
            {sketchIcons.trash}
            Delete sketch
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RenameDialog
        name={name}
        open={isRenaming}
        onOpenChange={setRenaming}
        onRename={sketches.rename}
      />
    </>
  )
}

function RenameDialog({
  name,
  open,
  onOpenChange,
  onRename,
}: {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onRename: (name: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-100">
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault()
            const next = new FormData(event.currentTarget).get("name")
            if (typeof next !== "string" || next.trim() === "") return
            onRename(next.trim())
            onOpenChange(false)
          }}
        >
          <DialogHeader>
            <DialogTitle>Rename the sketch</DialogTitle>
            <DialogDescription>
              Everyone with the link sees the new name.
            </DialogDescription>
          </DialogHeader>
          <Input
            name="name"
            aria-label="Name"
            autoComplete="off"
            defaultValue={name}
            required
          />
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancel
            </DialogClose>
            <Button type="submit">Rename</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
