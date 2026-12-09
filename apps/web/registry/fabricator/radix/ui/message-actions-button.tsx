"use client"

// Message Actions' part that differs by base: an icon button that names
// itself in the base's own tooltip. Message Actions decides what each button
// does; this file only draws it.
import * as React from "react"
import { cn } from "cn"

import { Button } from "@/registry/bases/radix/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/registry/bases/radix/ui/tooltip"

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
  // Radix's Tooltip needs a provider; a part can't count on the app's.
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            disabled={disabled}
            data-slot="message-action"
            onClick={onClick}
            className={cn("cn-message-action", className)}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export { MessageActionButton, type MessageActionButtonProps }
