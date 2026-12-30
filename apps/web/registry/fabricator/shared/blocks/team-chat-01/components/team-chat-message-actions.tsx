"use client"

import * as React from "react"
import { Emoji } from "@fabricator-ui/icons/emoji"
import { cn } from "cn"

import {
  AddReactionIcon,
  MoreIcon,
  SaveIcon,
  ThreadIcon,
  UnreadIcon,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-icons"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { PEOPLE } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  LAST_USED_EMOJI,
  ME,
  QUICK_REACTIONS,
  type TeamMessage,
  toPlainText,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { EmojiPicker } from "@/registry/bases/__base__/ui/emoji-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type MessageActions = {
  message: TeamMessage
  roomId: string
  onReact: (emoji: string) => void
  /** Left out inside a thread. */
  onReply: (() => void) | undefined
}

/** A button named by a tooltip. */
export function TeamChatIconButton({
  label,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Any emoji, behind a button. */
export function TeamChatEmojiPopover({
  label,
  size = "icon-sm",
  className,
  onPick,
  onOpenChange,
}: {
  label: string
  size?: "icon-sm" | "icon-xs"
  className?: string
  onPick: (emoji: string) => void
  onOpenChange?: (open: boolean) => void
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  const change = (open: boolean) => {
    setIsOpen(open)
    onOpenChange?.(open)
  }
  return (
    <Popover open={isOpen} onOpenChange={change}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size={size}
            aria-label={label}
            title={label}
            className={className}
          />
        }
      >
        <AddReactionIcon />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <EmojiPicker
          recent={LAST_USED_EMOJI}
          onEmojiSelect={(emoji) => {
            onPick(emoji)
            change(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** The last chip in a row of reactions. */
export function TeamChatReactionPicker({
  onReact,
}: {
  onReact: (emoji: string) => void
}) {
  return (
    <TeamChatEmojiPopover
      label="Add a reaction"
      size="icon-xs"
      className="rounded-full text-muted-foreground"
      onPick={onReact}
    />
  )
}

/** Everything a message's menus offer, under both of them. */
function useMessageMenu({ message, roomId, onReply }: MessageActions) {
  const { state, dispatch } = useTeamChatContext()
  const isSaved = state.savedIds.includes(message.id)
  const isMine = message.authorId === ME
  const { id: messageId } = message

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toPlainText(message, PEOPLE))
      toast.add({ title: "Text copied" })
    } catch {
      toast.add({ title: "The browser didn't allow copying" })
    }
  }

  return [
    ...(onReply
      ? [
          {
            id: "reply",
            label: "Reply in thread",
            icon: <ThreadIcon />,
            onSelect: onReply,
          },
        ]
      : []),
    {
      id: "save",
      label: isSaved ? "Remove from saved" : "Save for later",
      icon: <SaveIcon />,
      onSelect: () => dispatch({ type: "save", messageId }),
    },
    {
      id: "copy",
      label: "Copy text",
      icon: (
        <IconPlaceholder
          lucide="CopyIcon"
          tabler="IconCopy"
          hugeicons="Copy01Icon"
          phosphor="CopyIcon"
          remixicon="RiFileCopyLine"
        />
      ),
      onSelect: () => void copy(),
    },
    // A thread is read as a whole, so its answers can't be marked one by one.
    ...(onReply && !isMine
      ? [
          {
            id: "unread",
            label: "Mark unread from here",
            icon: <UnreadIcon />,
            onSelect: () => dispatch({ type: "unread", roomId, messageId }),
          },
        ]
      : []),
    ...(isMine
      ? [
          {
            id: "delete",
            label: "Delete message",
            isDestructive: true,
            icon: (
              <IconPlaceholder
                lucide="Trash2Icon"
                tabler="IconTrash"
                hugeicons="Delete02Icon"
                phosphor="TrashIcon"
                remixicon="RiDeleteBinLine"
              />
            ),
            onSelect: () => dispatch({ type: "delete", roomId, messageId }),
          },
        ]
      : []),
  ]
}

/** A right click, or a long press on touch, opens these at the point pressed. */
export function TeamChatMessageMenu({
  children,
  ...actions
}: MessageActions & { children: React.ReactElement }) {
  const entries = useMessageMenu(actions)
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={children}
        className="select-text pointer-coarse:select-none"
      />
      <ContextMenuContent className="min-w-56">
        <ContextMenuGroup className="flex justify-between">
          {[...QUICK_REACTIONS, { emoji: "🎉", name: "Celebrate" }].map(
            ({ emoji, name }) => (
              <ContextMenuItem
                key={emoji}
                aria-label={name}
                onClick={() => actions.onReact(emoji)}
                className="size-(--density-40) justify-center px-0"
              >
                <Emoji aria-hidden emoji={emoji} size={20} />
              </ContextMenuItem>
            )
          )}
        </ContextMenuGroup>
        <ContextMenuSeparator />
        <ContextMenuGroup>
          {entries.map(({ id, label, icon, isDestructive, onSelect }) => (
            <ContextMenuItem
              key={id}
              variant={isDestructive ? "destructive" : "default"}
              onClick={onSelect}
            >
              {icon}
              {label}
            </ContextMenuItem>
          ))}
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** For a message's scroller row: it clips to itself until its actions show. */
export const SHOWS_ACTIONS =
  "has-[[data-message-actions]]:relative has-[[data-message-actions]]:z-1 has-[[data-message-actions]]:[content-visibility:visible]"

/** The actions people use most, over the message's corner. */
export function TeamChatMessageToolbar({
  onOpenChange,
  className,
  ...actions
}: MessageActions & {
  /** A picker or the menu opened, so the toolbar has to stay. */
  onOpenChange: (open: boolean) => void
  className?: string
}) {
  const entries = useMessageMenu(actions)
  const { onReact, onReply } = actions
  return (
    <div
      role="group"
      aria-label="Message actions"
      data-message-actions=""
      className={cn(
        "flex animate-in items-center rounded-(--radius-control) bg-popover p-0.5 shadow-surface-3 duration-feedback fade-in-0 motion-reduce:animate-none",
        className
      )}
    >
      {QUICK_REACTIONS.map(({ emoji, name }) => (
        <TeamChatIconButton
          key={emoji}
          label={name}
          onClick={() => onReact(emoji)}
        >
          <Emoji aria-hidden emoji={emoji} size={16} />
        </TeamChatIconButton>
      ))}
      <TeamChatEmojiPopover
        label="Find another reaction"
        onPick={onReact}
        onOpenChange={onOpenChange}
      />
      {onReply && (
        <TeamChatIconButton label="Reply in thread" onClick={onReply}>
          <ThreadIcon />
        </TeamChatIconButton>
      )}
      <DropdownMenu onOpenChange={(open) => onOpenChange(open)}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="More actions"
              title="More actions"
            />
          }
        >
          <MoreIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            {entries.map(({ id, label, icon, isDestructive, onSelect }) => (
              <DropdownMenuItem
                key={id}
                variant={isDestructive ? "destructive" : "default"}
                onClick={onSelect}
              >
                {icon}
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
