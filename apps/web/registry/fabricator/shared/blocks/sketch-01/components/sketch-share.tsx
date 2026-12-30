"use client"

import * as React from "react"

import { sketchIcons } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-icons"
import {
  getShareLink,
  setAccess,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-api"
import { type SketchAccess } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  type CanvasController,
  useCanvas,
} from "@/registry/bases/__base__/ui/canvas"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/registry/bases/__base__/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { toast } from "@/registry/bases/__base__/ui/toast"

const ACCESS: Record<SketchAccess, string> = {
  edit: "can edit",
  view: "can view",
  none: "can’t open it",
}

/** The files a sketch leaves in, by the id of the canvas's command. */
const FORMATS = [
  { id: "export-png", label: "PNG" },
  { id: "export-svg", label: "SVG" },
  { id: "export-json", label: "File" },
]

/** A link to the sketch and who it lets in, and the ways to save a copy. */
export function SketchShare({
  canvas: controller,
  id,
}: {
  canvas: CanvasController
  id: string
}) {
  const canvas = useCanvas(controller)
  const [access, setOwnAccess] = React.useState<SketchAccess>("edit")
  const [isCopied, setCopied] = React.useState(false)
  const link = getShareLink(id)

  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCopied])

  const changeAccess = (next: SketchAccess) => {
    setOwnAccess(next)
    setAccess(id, next).catch(() => {
      setOwnAccess(access)
      toast.add({ title: "Couldn’t change who can open it. Try again." })
    })
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button />}>Share</PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>Share the sketch</PopoverTitle>
        </PopoverHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="sketch-link">Link</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="sketch-link"
                readOnly
                value={link}
                onFocus={(event) => event.currentTarget.select()}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label={isCopied ? "Copied" : "Copy the link"}
                  onClick={() => {
                    navigator.clipboard.writeText(link).then(
                      () => setCopied(true),
                      () =>
                        toast.add({
                          title: "Couldn’t copy it. Select the link instead.",
                        })
                    )
                  }}
                >
                  {isCopied ? sketchIcons.check : sketchIcons.copy}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="sketch-access">
              Anyone with the link
            </FieldLabel>
            <Select
              items={ACCESS}
              value={access}
              onValueChange={(next) => {
                if (next) changeAccess(next)
              }}
            >
              <SelectTrigger id="sketch-access" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["edit", "view", "none"] as const).map((value) => (
                  <SelectItem key={value} value={value}>
                    {ACCESS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldTitle>Save a copy</FieldTitle>
            <div className="grid grid-cols-3 gap-(--density-gap-8)">
              {FORMATS.map((format) => (
                <Button
                  key={format.id}
                  variant="outline"
                  size="sm"
                  disabled={canvas.nodes.length === 0}
                  onClick={() => canvas.runCommand(format.id)}
                >
                  {format.label}
                </Button>
              ))}
            </div>
          </Field>
        </FieldGroup>
      </PopoverContent>
    </Popover>
  )
}
