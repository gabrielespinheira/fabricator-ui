"use client"

// Message Actions' part that differs by base: an icon button that names
// itself in the base's own tooltip. Message Actions decides what each button
// does; this file only draws it.
import * as React from "react"
import { cn } from "cn"

import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

type MessageActionButtonProps = {
  /** Names the button, in its tooltip and to screen readers. */
  label: string
  /** For a toggle: whether it's on. Leave out for a plain button. */
  isPressed?: boolean
  disabled?: boolean
  onClick: () => void
  className?: string
  children: React.ReactNode
}

function MessageActionButton({
  label,
  isPressed,
  disabled,
  onClick,
  className,
  children,
}: MessageActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            // Filled says it's on, so a toggle's icon starts as an outline.
            data-icon-style={isPressed === undefined ? undefined : "outline"}
            disabled={disabled}
            data-slot="message-action"
            onClick={onClick}
            className={cn("cn-message-action", className)}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export { MessageActionButton, type MessageActionButtonProps }
