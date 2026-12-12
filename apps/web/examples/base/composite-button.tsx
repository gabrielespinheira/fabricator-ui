"use client"

import * as React from "react"
import { CheckIcon, BookmarkIcon } from "@fabricator-ui/icons"

import { Button, Icon } from "@/styles/base-fabricator/lib/composite"

export function CompositeButton({
  variant = "default",
  size = "default",
  disabled = false,
  link = false,
}: {
  variant?:
    | "default"
    | "outline"
    | "ghost"
    | "secondary"
    | "link"
    | "destructive"
  size?: "default" | "sm" | "xs" | "lg"
  disabled?: boolean
  link?: boolean
} = {}) {
  const [saved, setSaved] = React.useState(false)
  return link ? (
    <Button size={size} disabled={disabled} variant={variant} href="/docs">
      Read docs
    </Button>
  ) : (
    <Button
      size={size}
      disabled={disabled}
      variant={variant}
      aria-pressed={saved}
      onPress={() => setSaved(!saved)}
    >
      <Icon icon={saved ? CheckIcon : BookmarkIcon} />
      {saved ? "Saved" : "Save project"}
    </Button>
  )
}
