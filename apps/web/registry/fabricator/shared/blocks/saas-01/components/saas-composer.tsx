"use client"

import * as React from "react"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"

const EMOJI = ["👍", "❤️", "😂", "🎉", "👏", "🙌", "👀", "🙏", "✅", "🔥"]

/**
 * The field under a chat, a mail and a case. The draft is the caller's, so it
 * is still there after a look at another app.
 */
export function SaasComposer({
  label,
  draft,
  onDraftChange,
  onSend,
  tools,
  children,
  fieldRef,
}: {
  label: string
  draft: string
  onDraftChange: (draft: string) => void
  onSend: (text: string) => void
  /** Buttons beside the emoji. */
  tools?: React.ReactNode
  /** Above the field, like the message being answered. */
  children?: React.ReactNode
  fieldRef?: React.Ref<HTMLTextAreaElement>
}) {
  return (
    <ChatInput
      value={draft}
      onValueChange={onDraftChange}
      onSubmit={(text) => {
        if (!text.trim()) return
        onSend(text.trim())
        onDraftChange("")
      }}
    >
      {children}
      <ChatInputTextarea ref={fieldRef} placeholder={label} />
      <ChatInputFooter>
        <ChatInputTools>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<ChatInputButton aria-label="Add emoji" />}
            >
              {saasIcons.react}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="start"
              className="grid w-fit min-w-0 grid-cols-5"
            >
              {EMOJI.map((emoji) => (
                <DropdownMenuItem
                  key={emoji}
                  aria-label={emoji}
                  className="size-(--density-36) justify-center p-0 text-(length:--type-h3-size)"
                  onClick={() => onDraftChange(`${draft}${emoji}`)}
                >
                  {emoji}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {tools}
        </ChatInputTools>
        <ChatInputActions>
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}
