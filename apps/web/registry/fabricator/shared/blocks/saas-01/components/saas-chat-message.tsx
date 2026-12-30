"use client"

import * as React from "react"
import { cn } from "cn"

import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { PersonAvatar } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  QUICK_REACTIONS,
  VOICE_PEAKS,
  VOICE_SOURCE,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-chat-data"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  ME,
  type SaasChatMessage,
  type SaasLink,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { AudioPlayer } from "@/registry/bases/__base__/ui/audio-player"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { EmojiPicker } from "@/registry/bases/__base__/ui/emoji-picker"
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageReactions,
} from "@/registry/bases/__base__/ui/message"
import { Popover, PopoverContent } from "@/registry/bases/__base__/ui/popover"

export function SaasChatBubble({
  message,
  isFirst,
  isGroup,
  onReact,
  onReply,
}: {
  message: SaasChatMessage
  /** The first of a run by one person carries their name and picture. */
  isFirst: boolean
  isGroup: boolean
  onReact: (emoji: string) => void
  onReply: () => void
}) {
  const isMine = message.author === ME
  const { name } = PEOPLE[message.author]

  return (
    <Message
      align={isMine ? "end" : "start"}
      role="article"
      aria-label={`${isMine ? "You" : name}, ${message.time}`}
      className={cn("group/chat", isFirst && "mt-(--density-8)")}
    >
      {isGroup && !isMine && (
        <MessageAvatar className="self-start">
          {isFirst && <PersonAvatar id={message.author} />}
        </MessageAvatar>
      )}
      <MessageContent>
        <div
          className={cn(
            "flex max-w-full items-center gap-(--density-4)",
            isMine && "flex-row-reverse"
          )}
        >
          <MessageBubble
            align={isMine ? "end" : "start"}
            className={cn(
              "max-w-[min(85%,32rem)]",
              message.reactions?.length && "mb-(--density-20)",
              // Yours carry the theme's own colour.
              isMine
                ? "*:data-[slot=message-bubble-content]:bg-primary *:data-[slot=message-bubble-content]:text-primary-foreground dark:*:data-[slot=message-bubble-content]:bg-primary"
                : "*:data-[slot=message-bubble-content]:bg-surface-3 *:data-[slot=message-bubble-content]:shadow-surface-1 dark:*:data-[slot=message-bubble-content]:bg-surface-4"
            )}
          >
            <MessageBubbleContent className="flex flex-col gap-(--density-6) px-(--density-10) py-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading)">
              {isGroup && !isMine && isFirst && (
                <span className="text-(length:--type-sm-size) leading-(--type-sm-leading) font-medium text-muted-foreground">
                  {name}
                </span>
              )}
              {message.replyTo && (
                <SaasQuote reply={message.replyTo} isMine={isMine} />
              )}
              {message.link && (
                <SaasLinkCard link={message.link} isMine={isMine} />
              )}
              {message.voice !== undefined && (
                <AudioPlayer
                  variant="compact"
                  src={VOICE_SOURCE}
                  peaks={VOICE_PEAKS}
                  preload="none"
                  title={`Voice message from ${name}, ${message.voice} seconds`}
                  className="w-60 max-w-full bg-transparent shadow-none! ring-0 data-[variant=compact]:rounded-none"
                />
              )}
              <span className="flex flex-wrap items-end justify-end gap-x-(--density-10)">
                {message.text && (
                  <span className="min-w-0 flex-1 basis-auto wrap-break-word whitespace-pre-line">
                    {message.text}
                  </span>
                )}
                <span
                  className={cn(
                    "flex items-center gap-(--density-4) text-(length:--type-xs-size) leading-(--type-xs-leading) tabular-nums [&_svg]:size-(--density-icon-14)",
                    isMine
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground"
                  )}
                >
                  {message.time}
                  {message.receipt &&
                    (message.receipt === "read"
                      ? saasIcons.read
                      : saasIcons.check)}
                  {message.receipt && (
                    <span className="sr-only">
                      {message.receipt === "read" ? "Read" : "Sent"}
                    </span>
                  )}
                </span>
              </span>
            </MessageBubbleContent>
            {message.reactions && message.reactions.length > 0 && (
              <MessageReactions align={isMine ? "end" : "start"}>
                {message.reactions.map(({ emoji, count, isMine: isOn }) => (
                  <Button
                    key={emoji}
                    variant="ghost"
                    size="xs"
                    aria-pressed={isOn ?? false}
                    aria-label={`${emoji}, ${count}`}
                    className="rounded-full aria-pressed:bg-active"
                    onClick={() => onReact(emoji)}
                  >
                    {emoji} {count}
                  </Button>
                ))}
              </MessageReactions>
            )}
          </MessageBubble>
          <MessageMenu
            message={message}
            onReact={onReact}
            onReply={onReply}
            label={`Actions for ${isMine ? "your" : `${name}’s`} message`}
          />
        </div>
      </MessageContent>
    </Message>
  )
}

function SaasQuote({
  reply,
  isMine,
}: {
  reply: NonNullable<SaasChatMessage["replyTo"]>
  isMine: boolean
}) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-col rounded-(--radius-mark) border-s-2 border-current/50 px-(--density-8) py-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading)",
        isMine ? "bg-primary-foreground/10" : "bg-hover"
      )}
    >
      <span className="font-medium">
        {reply.author === ME ? "You" : PEOPLE[reply.author].name}
      </span>
      <span className="truncate">{reply.text}</span>
    </span>
  )
}

/** A record in another app, shown the way chats preview a link. */
function SaasLinkCard({ link, isMine }: { link: SaasLink; isMine: boolean }) {
  const { open } = useSaas()
  return (
    <button
      type="button"
      onClick={() => open(link.app, link.recordId)}
      className={cn(
        "flex w-full min-w-0 items-center gap-(--density-10) rounded-(--radius-mark) p-(--density-8) text-start outline-none focus-visible:ring-1 focus-visible:ring-ring",
        isMine
          ? "bg-primary-foreground/10 hover:bg-primary-foreground/15"
          : "bg-hover hover:bg-active"
      )}
    >
      <span className="shrink-0 [&_svg]:size-(--density-icon-20)">
        {APP_ICONS[link.app]}
      </span>
      <span className="flex min-w-0 flex-col text-(length:--type-sm-size) leading-(--type-sm-leading)">
        <span className="truncate font-medium">{link.title}</span>
        <span className="truncate opacity-80">{link.detail}</span>
      </span>
    </button>
  )
}

function MessageMenu({
  message,
  label,
  onReact,
  onReply,
}: {
  message: SaasChatMessage
  label: string
  onReact: (emoji: string) => void
  onReply: () => void
}) {
  const [isPicking, setPicking] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={label}
              data-picking={isPicking || undefined}
              className="text-muted-foreground opacity-0 group-focus-within/chat:opacity-100 group-hover/chat:opacity-100 aria-expanded:opacity-100 data-picking:opacity-100 pointer-coarse:opacity-100"
            />
          }
        >
          {saasIcons.more}
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-fit min-w-44">
          <DropdownMenuGroup className="flex">
            {QUICK_REACTIONS.map((emoji) => (
              <DropdownMenuItem
                key={emoji}
                aria-label={`React with ${emoji}`}
                className="flex-1 justify-center text-(length:--type-h3-size)"
                onClick={() => onReact(emoji)}
              >
                {emoji}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              aria-label="Find another reaction"
              className="flex-1 justify-center"
              onClick={() => setPicking(true)}
            >
              {saasIcons.react}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onReply}>
            {saasIcons.comment}
            Reply
          </DropdownMenuItem>
          {message.text && (
            <DropdownMenuItem
              onClick={() => navigator.clipboard.writeText(message.text ?? "")}
            >
              {saasIcons.doc}
              Copy text
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover open={isPicking} onOpenChange={setPicking}>
        <PopoverContent
          anchor={triggerRef}
          finalFocus={triggerRef}
          className="w-auto p-0"
        >
          <EmojiPicker
            recent={QUICK_REACTIONS}
            onEmojiSelect={(emoji) => {
              onReact(emoji)
              setPicking(false)
            }}
          />
        </PopoverContent>
      </Popover>
    </>
  )
}
