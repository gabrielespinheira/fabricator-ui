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
import { Badge } from "@/registry/bases/__base__/ui/badge"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputHeader,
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
  useThreadPlaceholder,
} from "@/registry/bases/__base__/ui/thread"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The copilot beside the page: a small Thread in the App Shell's side panel,
// which becomes a sheet on narrow screens. The composer sits at the bottom
// from the start, so the first message doesn't move it, and carries the page
// as context, so every question is about what's on screen.

function CopilotComposer({ page }: { page: string }) {
  const composer = useThreadComposer()
  const placeholder = useThreadPlaceholder("Ask about this page")
  return (
    <ChatInput {...composer}>
      <ChatInputHeader>
        <Badge variant="secondary" title={page}>
          <IconPlaceholder
            lucide="FileTextIcon"
            tabler="IconFileText"
            hugeicons="File02Icon"
            phosphor="FileTextIcon"
            remixicon="RiFileTextLine"
            data-icon="inline-start"
            aria-hidden="true"
          />
          This page
        </Badge>
      </ChatInputHeader>
      <ChatInputTextarea aria-label="Message" placeholder={placeholder} />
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
            <ThreadEmpty placement="bottom">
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
