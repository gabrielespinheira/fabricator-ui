"use client"

import * as React from "react"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { QUICK_REACTIONS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-chat-data"
import {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/registry/bases/__base__/ui/chat-input"
import { EmojiPicker } from "@/registry/bases/__base__/ui/emoji-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"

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
  const [isPicking, setPicking] = React.useState(false)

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
          <Popover open={isPicking} onOpenChange={setPicking}>
            <PopoverTrigger render={<ChatInputButton aria-label="Add emoji" />}>
              {saasIcons.react}
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-auto p-0">
              <EmojiPicker
                recent={QUICK_REACTIONS}
                onEmojiSelect={(emoji) => {
                  onDraftChange(`${draft}${emoji}`)
                  setPicking(false)
                }}
              />
            </PopoverContent>
          </Popover>
          {tools}
        </ChatInputTools>
        <ChatInputActions>
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}
