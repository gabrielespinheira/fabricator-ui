"use client"

// Message Actions' part that differs by base: an icon button that names
// itself in the base's own tooltip. Message Actions decides what each button
// does; this file only draws it.
import * as React from "react"
import { cn } from "cn"

import { Button } from "@/registry/bases/aria/ui/button"
import { Tooltip, TooltipTrigger } from "@/registry/bases/aria/ui/tooltip"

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
    <TooltipTrigger>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        aria-pressed={isPressed}
        isDisabled={disabled}
        data-slot="message-action"
        onPress={onClick}
        className={cn("cn-message-action", className)}
      >
        {children}
      </Button>
      <Tooltip>{label}</Tooltip>
    </TooltipTrigger>
  )
}

export { MessageActionButton, type MessageActionButtonProps }
