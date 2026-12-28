"use client"

import * as React from "react"

import { AssistantModelPicker } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-model-picker"
import { type ThreadAttachment } from "@/registry/bases/__base__/lib/thread-model"
import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputButton,
  ChatInputFooter,
  type ChatInputStatus,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  useChatInputAttachments,
} from "@/registry/bases/__base__/ui/chat-input"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export type AssistantModelSettings = {
  modelId: string
  effort: string | null
}

/**
 * Chat Input with files and the model picker. Inside a Thread, spread
 * useThreadComposer's status, stop, queue and recall into it.
 */
export function AssistantComposer({
  status,
  onSend,
  onStop,
  queue,
  onRecall,
  apiRef,
  settings,
  onSettingsChange,
  placeholder,
  autoFocus,
}: {
  status: ChatInputStatus
  onSend: (text: string, attachments: ThreadAttachment[]) => void
  onStop?: () => void
  /** Sending while a reply runs queues the message. */
  queue?: boolean
  onRecall?: () => void
  apiRef?: React.Ref<ChatInputApi>
  settings: AssistantModelSettings
  onSettingsChange: (settings: AssistantModelSettings) => void
  placeholder: string | readonly string[]
  autoFocus?: boolean
}) {
  const files = useChatInputAttachments()
  const pickerRef = React.useRef<HTMLInputElement>(null)

  return (
    <ChatInput
      status={status}
      onStop={onStop}
      queue={queue}
      onRecall={onRecall}
      apiRef={apiRef}
      onAttach={files.attach}
      hasContent={files.hasContent}
      isUploading={files.isUploading}
      onSubmit={(text) => {
        onSend(
          text.trim(),
          files.attachments.map((entry) => ({
            id: entry.id,
            name: entry.name,
            size: entry.file?.size,
            mediaType: entry.file?.type || undefined,
          }))
        )
        files.clear()
      }}
    >
      <ChatInputAttachments>
        {files.attachments.map((entry) => (
          <ChatInputAttachment
            key={entry.id}
            name={entry.name}
            src={entry.src}
            isUploading={entry.isUploading}
            onRemove={() => files.remove(entry.id)}
          />
        ))}
      </ChatInputAttachments>
      <ChatInputTextarea placeholder={placeholder} autoFocus={autoFocus} />
      <ChatInputFooter>
        <ChatInputTools>
          <ChatInputButton
            aria-label="Attach files"
            onClick={() => pickerRef.current?.click()}
          >
            <IconPlaceholder
              lucide="PaperclipIcon"
              tabler="IconPaperclip"
              hugeicons="Attachment01Icon"
              phosphor="PaperclipIcon"
              remixicon="RiAttachment2"
            />
          </ChatInputButton>
          <input
            ref={pickerRef}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              files.attach(Array.from(event.target.files ?? []))
              event.target.value = ""
            }}
          />
        </ChatInputTools>
        <ChatInputActions>
          <AssistantModelPicker
            modelId={settings.modelId}
            onModelChange={(modelId) =>
              onSettingsChange({ ...settings, modelId })
            }
            effort={settings.effort}
            onEffortChange={(effort) =>
              onSettingsChange({ ...settings, effort })
            }
          />
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}
