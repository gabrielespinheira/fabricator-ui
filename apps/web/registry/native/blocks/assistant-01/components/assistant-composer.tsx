// The composer: the question, the files going with it, and the model that
// answers. The draft and the files belong to the chat's view, so moving from
// a new chat to its conversation, or turning the device, keeps them. Inside a
// Thread it takes the thread's status, stop, queue and recall. Files come
// from a sheet of the sample's files, where the website opens a file picker.
import * as React from "react"
import { PaperclipIcon } from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { Keyboard, Pressable } from "react-native"
import { useCSSVariable } from "uniwind"

import { formatFileSize } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { type ThreadAttachment } from "@/registry/bases/__base__/lib/thread-model"
import { AssistantModelPicker } from "@/registry/native/blocks/assistant-01/components/assistant-model-picker"
import {
  ASSISTANT_SAMPLE_FILES,
  type AssistantSampleFile,
  toAssistantAttachments,
} from "@/registry/native/blocks/assistant-01/lib/assistant-sample-files"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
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
  type useChatInputAttachments,
} from "@/registry/native/ui/chat-input"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"

export type AssistantModelSettings = {
  modelId: string
  effort: string | null
}

/** The files riding along with the next question, kept by the screen. */
export type AssistantFiles = ReturnType<typeof useChatInputAttachments>

function SampleFileRow({
  file,
  onPick,
}: {
  file: AssistantSampleFile
  onPick: (file: AssistantSampleFile) => void
}) {
  const iconSize = parseNumber(useCSSVariable("--density-24"), 24)
  const description = `${file.description}, ${formatFileSize(file.size ?? 0)}`
  const { rowProps } = useFluidRow({
    itemKey: file.uri,
    onActivate: () => onPick(file),
  })
  return (
    <Item
      size="sm"
      render={
        <Pressable
          role="button"
          accessibilityLabel={`Attach ${file.name}, ${description}`}
          {...rowProps}
          onPress={() => onPick(file)}
        />
      }
      className="flex-nowrap gap-(--density-10) px-(--density-8)"
    >
      <ItemMedia>
        <FileTypeIcon name={file.name} size={iconSize} />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle className="font-normal">{file.name}</ItemTitle>
        <ItemDescription numberOfLines={2}>{description}</ItemDescription>
      </ItemContent>
    </Item>
  )
}

function AssistantAttachSheet({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (file: AssistantSampleFile) => void
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Attach files</DrawerTitle>
          <DrawerDescription>
            The sample&apos;s files. The assistant reads the revenue export.
          </DrawerDescription>
        </DrawerHeader>
        <SheetSurfaceScrollView contentContainerClassName="px-(--density-16) pb-(--density-16)">
          <FluidHoverList track="hold" className="-mx-(--density-8)">
            {ASSISTANT_SAMPLE_FILES.map((file) => (
              <SampleFileRow key={file.uri} file={file} onPick={onPick} />
            ))}
          </FluidHoverList>
        </SheetSurfaceScrollView>
      </DrawerContent>
    </Drawer>
  )
}

export function AssistantComposer({
  status,
  onSend,
  onStop,
  queue,
  onRecall,
  apiRef,
  draft,
  onDraftChange,
  files,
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
  draft: string
  onDraftChange: (draft: string) => void
  files: AssistantFiles
  settings: AssistantModelSettings
  onSettingsChange: (settings: AssistantModelSettings) => void
  placeholder: readonly string[]
  autoFocus?: boolean
}) {
  const [isPicking, setPicking] = React.useState(false)

  return (
    <>
      <ChatInput
        value={draft}
        onValueChange={onDraftChange}
        status={status}
        onStop={onStop}
        queue={queue}
        onRecall={onRecall}
        apiRef={apiRef}
        onAttach={files.attach}
        hasContent={files.hasContent}
        isUploading={files.isUploading}
        onSubmit={(text) => {
          onSend(text.trim(), toAssistantAttachments(files.attachments))
          files.clear()
        }}
      >
        <ChatInputAttachments>
          {files.attachments.map((entry) => (
            <ChatInputAttachment
              key={entry.id}
              name={entry.name}
              type={entry.type}
              size={entry.size}
              isUploading={entry.isUploading}
              onRemove={() => files.remove(entry.id)}
            />
          ))}
        </ChatInputAttachments>
        <ChatInputTextarea placeholder={placeholder} autoFocus={autoFocus} />
        <ChatInputFooter>
          <ChatInputTools>
            <ChatInputButton
              accessibilityLabel="Attach files"
              onPress={() => {
                // The sheet covers the field: the keyboard goes with it.
                Keyboard.dismiss()
                setPicking(true)
              }}
            >
              <PaperclipIcon />
            </ChatInputButton>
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
      <AssistantAttachSheet
        open={isPicking}
        onOpenChange={setPicking}
        onPick={(file) => {
          files.attach([file])
          setPicking(false)
        }}
      />
    </>
  )
}
