import * as React from "react"
import {
  ArrowLeftIcon,
  FileIcon,
  LayoutGridIcon,
  MenuIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"

import { type SketchesController } from "@/registry/bases/__base__/blocks/sketch-01/hooks/use-sketches"
import { Button } from "@/registry/native/ui/button"
import { type CanvasController, useCanvas } from "@/registry/native/ui/canvas"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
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
} from "@/registry/native/ui/dropdown-menu"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"
import { toast } from "@/registry/native/ui/toast"

/** What the canvas shows behind the drawing. */
const PAPERS = [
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
  onBack,
}: {
  canvas: CanvasController
  sketches: SketchesController
  paper: SketchPaper
  onPaperChange: (paper: SketchPaper) => void
  /** Leaves for where the person came from. */
  onBack?: () => void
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
        onPress: () => {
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
              accessibilityLabel={`Sketch menu: ${name}`}
              className="min-w-0 shrink"
            />
          }
        >
          <MenuIcon />
          <Text
            weight="medium"
            numberOfLines={1}
            className="min-w-0 shrink text-foreground"
          >
            {name || "Sketch"}
          </Text>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={sketches.create}>
              <PlusIcon />
              New sketch
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <FileIcon />
                Open
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={openId}
                  onValueChange={(id: string) => sketches.open(id)}
                >
                  {sketches.sketches.map((item) => (
                    <DropdownMenuRadioItem key={item.id} value={item.id}>
                      {item.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem
              disabled={!isReady}
              onPress={() => setRenaming(true)}
            >
              <PencilIcon />
              Rename…
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!isReady}
              onPress={() => canvas.openSearch()}
            >
              <SearchIcon />
              Find on the sketch
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <LayoutGridIcon />
                Paper
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={paper}
                  onValueChange={(value: string) => {
                    const next = PAPERS.find((item) => item.value === value)
                    if (next) onPaperChange(next.value)
                  }}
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
          <DropdownMenuGroup>
            {onBack ? (
              <DropdownMenuItem onPress={onBack}>
                <ArrowLeftIcon />
                Leave the sketch
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              variant="destructive"
              disabled={!isReady || sketches.sketches.length < 2}
              onPress={remove}
            >
              <Trash2Icon />
              Delete sketch
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={isRenaming} onOpenChange={setRenaming}>
        <DialogContent>
          <RenameForm
            name={name}
            onRename={(next) => {
              sketches.rename(next)
              setRenaming(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

function RenameForm({
  name,
  onRename,
}: {
  name: string
  onRename: (name: string) => void
}) {
  const [value, setValue] = React.useState(name)
  const submit = (text: string) => {
    const next = text.trim()
    if (next) onRename(next)
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>Rename the sketch</DialogTitle>
        <DialogDescription>
          Everyone with the link sees the new name.
        </DialogDescription>
      </DialogHeader>
      <Input
        accessibilityLabel="Name"
        autoFocus
        value={value}
        onChangeText={setValue}
        returnKeyType="done"
        // The field's own words: a quick Done comes before the last letter is here.
        onSubmitEditing={({ nativeEvent }) => submit(nativeEvent.text)}
      />
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button disabled={value.trim() === ""} onPress={() => submit(value)}>
          Rename
        </Button>
      </DialogFooter>
    </>
  )
}
