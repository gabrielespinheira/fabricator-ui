import * as React from "react"
import { CheckIcon, CopyIcon } from "@fabricator-ui/icons-react-native"
import * as Clipboard from "expo-clipboard"
import { AccessibilityInfo, Platform, View } from "react-native"

import {
  getShareLink,
  setAccess,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-api"
import { type SketchAccess } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import { Button } from "@/registry/native/ui/button"
import { type CanvasController, useCanvas } from "@/registry/native/ui/canvas"
import { Field, FieldGroup, FieldLabel } from "@/registry/native/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
} from "@/registry/native/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Text } from "@/registry/native/ui/text"
import { toast } from "@/registry/native/ui/toast"

const ACCESS: { value: SketchAccess; label: string }[] = [
  { value: "edit", label: "can edit" },
  { value: "view", label: "can view" },
  { value: "none", label: "can’t open it" },
]

/**
 * The files a sketch leaves in, by the id of the canvas's command, for the
 * share sheet. Android's takes text, not a picture.
 */
const FORMATS = [
  { id: "export-png", label: "PNG", isPicture: true },
  { id: "export-svg", label: "SVG" },
  { id: "export-json", label: "File" },
].filter(({ isPicture }) => !isPicture || Platform.OS !== "android")

/** A link to the sketch and who it lets in, and the ways to save a copy. */
export function SketchShare({
  canvas: controller,
  id,
}: {
  canvas: CanvasController
  id: string
}) {
  const canvas = useCanvas(controller)
  const [isOpen, setOpen] = React.useState(false)
  const [access, setOwnAccess] = React.useState<SketchAccess>("edit")
  const [isCopied, setCopied] = React.useState(false)
  const link = getShareLink(id)
  const isEmpty = canvas.nodes.length === 0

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
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button />}>Share</PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>Share the sketch</PopoverTitle>
        </PopoverHeader>
        <FieldGroup>
          <Field>
            <FieldLabel>Link</FieldLabel>
            <InputGroup>
              <Text
                selectable
                numberOfLines={1}
                ellipsizeMode="middle"
                className="min-w-0 flex-1 ps-(--density-12)"
              >
                {link.replace("https://", "")}
              </Text>
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  accessibilityLabel={isCopied ? "Copied" : "Copy the link"}
                  onPress={() => {
                    void Clipboard.setStringAsync(link).then(() => {
                      setCopied(true)
                      AccessibilityInfo.announceForAccessibility("Copied")
                    })
                  }}
                >
                  {isCopied ? <CheckIcon /> : <CopyIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel>Anyone with the link</FieldLabel>
            <Select
              items={ACCESS}
              value={access}
              onValueChange={(next) => {
                const option = ACCESS.find(({ value }) => value === next)
                if (option) changeAccess(option.value)
              }}
            >
              <SelectTrigger
                accessibilityLabel="Anyone with the link"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACCESS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Save a copy</FieldLabel>
            <View className="flex-row gap-(--density-gap-8)">
              {FORMATS.map((format) => (
                <Button
                  key={format.id}
                  variant="outline"
                  size="sm"
                  disabled={isEmpty}
                  className="min-w-0 grow basis-0"
                  onPress={() => {
                    // The share sheet can't come up over an open popover.
                    setOpen(false)
                    canvas.runCommand(format.id)
                  }}
                >
                  {format.label}
                </Button>
              ))}
            </View>
          </Field>
        </FieldGroup>
      </PopoverContent>
    </Popover>
  )
}
