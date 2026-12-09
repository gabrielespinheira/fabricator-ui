"use client"

import {
  ChatInput,
  ChatInputActions,
  ChatInputContextMeter,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  formatTokenCount,
} from "@/styles/base-fabricator/ui/chat-input"
import { ContextWindow } from "@/styles/base-fabricator/ui/context-window"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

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
            <Popover>
              <PopoverTrigger
                render={
                  <ChatInputContextMeter
                    value={USED / LIMIT}
                    label={formatTokenCount(USED)}
                  />
                }
              />
              <PopoverContent align="end" className="w-80">
                <ContextWindow
                  model="claude-opus-5-5"
                  limit={LIMIT}
                  categories={CATEGORIES}
                  onClear={() => {}}
                  onCompact={() => {}}
                />
              </PopoverContent>
            </Popover>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    </div>
  )
}
