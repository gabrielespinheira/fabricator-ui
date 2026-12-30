// The assistant's controls: icon buttons, the title's menu, the sources'
// popover and the toasts. Nothing
// hovers on a touch screen, so the website's hover washes are presses here.
import * as React from "react"
import { ChevronDownIcon } from "@fabricator-ui/icons-react-native"
import { useWindowDimensions } from "react-native"
import { useCSSVariable } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { toast } from "@/registry/native/ui/sonner"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

/**
 * An icon button named by a tooltip; `isPressed` makes it a toggle. A phone
 * gives it a thumb's target, as the website's coarse pointer does.
 */
export function AssistantIconButton({
  label,
  isPressed,
  onPress,
  children,
}: {
  label: string
  isPressed?: boolean
  onPress: () => void
  children: React.ReactNode
}) {
  const { size } = useAppShell()
  const isToggle = isPressed !== undefined
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={isPressed ? "secondary" : "ghost"}
            size={size === "phone" ? "icon" : "icon-sm"}
            accessibilityLabel={label}
            {...(isToggle
              ? {
                  accessibilityRole: "togglebutton" as const,
                  accessibilityState: { checked: isPressed },
                }
              : {})}
            onPress={onPress}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** The chat's name, opening its menu. */
export function AssistantTitleMenu({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            accessibilityLabel={`${title}, chat options`}
            className="min-w-0 shrink px-(--density-8)"
          />
        }
      >
        <Text
          role="heading"
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 shrink text-foreground"
        >
          {title}
        </Text>
        <TextStyle className="text-muted-foreground">
          <ChevronDownIcon />
        </TextStyle>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A quiet button that opens a titled popover above it. */
export function AssistantPopover({
  title,
  label,
  trigger,
  children,
}: {
  title: string
  /** The button's name: the trigger's marks aren't read. */
  label: string
  trigger: React.ReactNode
  children: React.ReactNode
}) {
  const { width } = useWindowDimensions()
  const margin = parseNumber(useCSSVariable("--density-32"), 32)
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            accessibilityLabel={label}
            className="px-(--density-6)"
          />
        }
      >
        {trigger}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-110 max-w-full gap-(--density-4) p-(--density-8)"
        // The website's max-w-[calc(100vw-2rem)].
        style={{ maxWidth: width - margin }}
      >
        <PopoverTitle className="px-(--density-8) pt-(--density-4)">
          {title}
        </PopoverTitle>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A short report of what just happened. */
export function notifyAssistant(message: string) {
  toast(message)
}
