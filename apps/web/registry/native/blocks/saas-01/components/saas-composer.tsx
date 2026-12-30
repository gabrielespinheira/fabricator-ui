import * as React from "react"

import { SaasEmojiDrawer } from "@/registry/native/blocks/saas-01/components/saas-emoji"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/registry/native/ui/chat-input"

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
  fieldRef?: React.ComponentProps<typeof ChatInputTextarea>["ref"]
}) {
  const [isPicking, setPicking] = React.useState(false)

  return (
    <>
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
        <ChatInputTextarea
          ref={fieldRef}
          aria-label={label}
          placeholder={label}
        />
        <ChatInputFooter>
          <ChatInputTools>
            <ChatInputButton
              accessibilityLabel="Add emoji"
              onPress={() => setPicking(true)}
            >
              {saasIcons.react}
            </ChatInputButton>
            {tools}
          </ChatInputTools>
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
      <SaasEmojiDrawer
        label="Add emoji"
        isOpen={isPicking}
        onOpenChange={setPicking}
        onPick={(emoji) => onDraftChange(`${draft}${emoji}`)}
      />
    </>
  )
}
