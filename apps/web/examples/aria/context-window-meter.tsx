"use client"

import { Pressable } from "react-aria-components"

import {
  ChatInput,
  ChatInputActions,
  ChatInputContextMeter,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  formatTokenCount,
} from "@/styles/aria-fabricator/ui/chat-input"
import { ContextWindow } from "@/styles/aria-fabricator/ui/context-window"
import { Popover, PopoverTrigger } from "@/styles/aria-fabricator/ui/popover"

const CATEGORIES = [
  { id: "system", label: "System prompt", tokens: 3_100 },
  { id: "tools", label: "Tools", tokens: 9_600 },
  { id: "files", label: "Files", tokens: 31_500 },
  { id: "conversation", label: "Conversation", tokens: 128_000 },
]
const USED = CATEGORIES.reduce((sum, category) => sum + category.tokens, 0)
const LIMIT = 200_000

export function ContextWindowMeter() {
  return (
    <div className="mx-auto w-full max-w-xl">
      <ChatInput>
        <ChatInputTextarea placeholder="Ask for anything…" />
        <ChatInputFooter>
          <ChatInputActions>
            {/* The ring opens the breakdown; the ring itself doesn't change. */}
            {/* The meter is a plain button: Pressable lets it open the
                popover. */}
            <PopoverTrigger>
              <Pressable>
                <ChatInputContextMeter
                  value={USED / LIMIT}
                  label={formatTokenCount(USED)}
                />
              </Pressable>
              <Popover placement="top end" className="w-80">
                <ContextWindow
                  model="claude-opus-5-5"
                  limit={LIMIT}
                  categories={CATEGORIES}
                  onClear={() => {}}
                  onCompact={() => {}}
                />
              </Popover>
            </PopoverTrigger>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    </div>
  )
}
