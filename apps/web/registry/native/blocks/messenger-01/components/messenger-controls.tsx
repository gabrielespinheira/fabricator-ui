// The messenger's controls: icon buttons, the confirmation and photo dialogs,
// the menus, the reactions and the toasts. A message's actions open from a
// long press, as a pointer's right click does on the website; there is no
// pointer to hover, so the website's toolbar beside a bubble isn't here.
import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { Image, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { QUICK_REACTIONS } from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { type Photo } from "@/registry/native/blocks/messenger-01/components/messenger-message-body"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import { Button } from "@/registry/native/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/registry/native/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { toast } from "@/registry/native/ui/sonner"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

export type MessengerMenuEntry = {
  id: string
  label: string
  icon: React.ReactNode
  isDestructive?: boolean
  onSelect: () => void
}

export function MessengerIconButton({
  label,
  onPress,
  size = "icon-sm",
  className,
  children,
}: {
  label: string
  onPress: () => void
  /** A phone's header takes a thumb's target. */
  size?: "icon" | "icon-sm"
  className?: string
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size={size}
            accessibilityLabel={label}
            onPress={onPress}
            className={className}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function MessengerConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel,
  actionLabel,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  cancelLabel: string
  actionLabel: string
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onPress={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** A photo at full size. */
export function MessengerPhotoDialog({
  photo,
  open,
  onOpenChange,
}: {
  photo: Photo | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="pe-(--density-36)">
            {photo?.caption ?? photo?.alt}
          </DialogTitle>
        </DialogHeader>
        {photo ? (
          <Image
            source={{ uri: photo.src }}
            alt={photo.alt}
            accessibilityLabel={photo.alt}
            resizeMode="contain"
            className="aspect-[4/3] w-full rounded-(--radius-control)"
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

/** The rows of a menu, for AppShellHeaderActions' `menu`. */
export function MessengerMenuItems({
  groups,
}: {
  groups: MessengerMenuEntry[][]
}) {
  return groups.map((entries, index) => (
    <React.Fragment key={entries[0]?.id}>
      {index > 0 && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        {entries.map((entry) => (
          <DropdownMenuItem
            key={entry.id}
            variant={entry.isDestructive ? "destructive" : "default"}
            onPress={entry.onSelect}
          >
            {entry.icon}
            {entry.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
    </React.Fragment>
  ))
}

/**
 * A message's menu, around the message: a long press opens it, with the quick
 * reactions above the actions. The message keeps its own parts (a photo, a
 * file, the player) as separate stops for a screen reader.
 */
export function MessengerMessageMenu({
  entries,
  onReact,
  children,
}: {
  entries: MessengerMenuEntry[]
  /** Left out, the message can't be reacted to yet. */
  onReact: ((emoji: string) => void) | undefined
  children: React.ReactNode
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger accessible={false}>{children}</ContextMenuTrigger>
      <ContextMenuContent className="min-w-56">
        {onReact ? (
          <>
            <View
              role="toolbar"
              aria-label="Reactions"
              className="flex-row justify-between"
            >
              {QUICK_REACTIONS.map(({ emoji, name }) => (
                <ContextMenuItem
                  key={emoji}
                  accessibilityLabel={name}
                  onPress={() => onReact(emoji)}
                  className="size-(--density-36) justify-center px-0"
                >
                  <Emoji emoji={emoji} size={24} aria-hidden />
                </ContextMenuItem>
              ))}
            </View>
            <ContextMenuSeparator />
          </>
        ) : null}
        <ContextMenuGroup>
          {entries.map((entry) => (
            <ContextMenuItem
              key={entry.id}
              variant={entry.isDestructive ? "destructive" : "default"}
              onPress={entry.onSelect}
            >
              {entry.icon}
              {entry.label}
            </ContextMenuItem>
          ))}
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** A message that didn't go out: in its conversation's row and under it. */
export function MessengerNotDelivered() {
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return (
    <TextStyle className="text-destructive-text">
      <View className="min-w-0 flex-row items-center gap-(--density-4)">
        <CircleAlertIcon size={iconSize} />
        <Text numberOfLines={1}>Not delivered</Text>
      </View>
    </TextStyle>
  )
}

/** A short report of what just happened, with Undo when it can be undone. */
export function notifyMessenger(message: string, undo?: () => void) {
  toast(message, undo && { action: { label: "Undo", onPress: undo } })
}
