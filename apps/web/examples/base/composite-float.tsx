"use client"

import * as React from "react"
import { BellIcon, CheckIcon, XIcon } from "@fabricator-ui/icons"

import {
  Surface,
  Image,
  Float,
  Button,
  Icon,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeFloat({
  relativeTo = "parent",
  placement = "bottom",
  align = "center",
  gap = 12,
}: {
  relativeTo?: "parent" | "anchor" | "viewport"
  placement?: "top" | "bottom" | "left" | "right"
  align?: "start" | "center" | "end"
  gap?: number
} = {}) {
  const [anchor, setAnchor] = React.useState<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(true)
  const reference = relativeTo === "anchor" ? anchor : relativeTo
  React.useEffect(() => {
    if (!open || relativeTo !== "viewport") return
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", dismiss)
    return () => window.removeEventListener("keydown", dismiss)
  }, [open, relativeTo])
  return (
    <Surface
      className="relative h-full w-full max-w-md overflow-hidden"
      align="center"
      justify="center"
    >
      <Image
        src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=960&auto=format&fit=crop&q=85"
        alt="Mountains at sunset"
        className="absolute inset-0 size-full"
      />
      <Surface ref={setAnchor} className="relative">
        <Button
          aria-label={open ? "Hide notice" : "Show notice"}
          size="icon"
          onPress={() => setOpen(!open)}
        >
          <Icon icon={BellIcon} />
        </Button>
      </Surface>
      {open && reference && (
        <Float
          relativeTo={reference}
          placement={placement}
          align={align}
          gap={gap}
        >
          <Surface level={6} direction="row" align="center" padding={2} gap={1}>
            <Icon icon={CheckIcon} />
            <Text variant="label">Saved</Text>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Close notice"
              onPress={() => setOpen(false)}
            >
              <Icon icon={XIcon} />
            </Button>
          </Surface>
        </Float>
      )}
    </Surface>
  )
}
