"use client"

import { COPILOT_COMPONENTS } from "@/registry/bases/__base__/blocks/copilot-01/components/copilot-proposal"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  ChatInput,
  ChatInputActions,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/registry/bases/__base__/ui/thread"

// The copilot beside the page: a small Thread in the App Shell's side panel,
// which becomes a sheet on narrow screens. The composer carries the page as
// context, so every question is about what's on screen.

function CopilotComposer({ page }: { page: string }) {
  const composer = useThreadComposer()
  return (
    <ChatInput {...composer}>
      <ChatInputAttachments aria-label="Context">
        <ChatInputAttachment name={`This page · ${page}`} type="text/html" />
      </ChatInputAttachments>
      <ChatInputTextarea
        aria-label="Message"
        placeholder="Ask about this page"
      />
      <ChatInputFooter>
        <ChatInputTools />
        <ChatInputActions>
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}

export function CopilotPanel({
  controller,
  page,
  suggestions,
}: {
  controller: ThreadController
  page: string
  suggestions: string[]
}) {
  return (
    <AppShellPanel id="copilot" label="Copilot" defaultOpen defaultWidth={380}>
      <AppShellPanelHeader>
        <AppShellPanelTitle>Copilot</AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent className="flex min-h-0 flex-col p-0">
        <Thread
          controller={controller}
          components={COPILOT_COMPONENTS}
          size="sm"
          assistant={{ id: "copilot", name: "Copilot" }}
          className="min-h-0 flex-1"
        >
          <ThreadViewport>
            <ThreadEmpty>
              <p className="text-(length:--type-base-size) leading-(--type-base-leading) weight-semibold">
                Ask about {page}
              </p>
              <ThreadSuggestions suggestions={suggestions} />
            </ThreadEmpty>
            <ThreadMessages />
          </ThreadViewport>
          <ThreadComposer>
            <CopilotComposer page={page} />
          </ThreadComposer>
        </Thread>
      </AppShellPanelContent>
    </AppShellPanel>
  )
}
