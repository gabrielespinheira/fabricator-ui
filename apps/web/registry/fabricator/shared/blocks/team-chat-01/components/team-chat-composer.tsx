"use client"

import * as React from "react"

import { TeamChatEmojiPopover } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-message-actions"
import { TeamChatAvatar } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { PEOPLE } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  formatFileSize,
  getFirstName,
  getPerson,
  ME,
  type TeamFile,
  toMessageText,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { splitChatInputParts } from "@/registry/bases/__base__/lib/chat-input-mentions-model"
import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputButton,
  type ChatInputCommand,
  ChatInputCommands,
  ChatInputFooter,
  type ChatInputPart,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  useChatInputAttachments,
} from "@/registry/bases/__base__/ui/chat-input"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const MENTIONS: ChatInputCommand[] = PEOPLE.filter(({ id }) => id !== ME).map(
  (person) => ({
    value: person.name,
    description: person.title,
    icon: <TeamChatAvatar person={person} size="sm" />,
    group: "People",
    target: { kind: "person", id: person.id },
  })
)

const NAMES = PEOPLE.map(({ id, name }) => ({
  label: `@${name}`,
  kind: "person",
  id,
}))

/**
 * Where a message is written: @ names someone, and files dropped or pasted ride
 * along. The draft is the room's own, so going away and back keeps it.
 */
export function TeamChatComposer({
  roomId,
  threadId,
  label,
}: {
  roomId: string
  threadId?: string
  /** "Message #launch" */
  label: string
}) {
  const { state, dispatch, send } = useTeamChatContext()
  const files = useChatInputAttachments()
  const pickerRef = React.useRef<HTMLInputElement>(null)
  const apiRef = React.useRef<ChatInputApi>(null)
  const key = threadId ?? roomId
  const typing = state.typing[key]
  // Read once: the field keeps the draft while it's here.
  const [draft] = React.useState(() => state.drafts[key] ?? "")
  // The field takes text, so the people a kept draft names are picked again.
  React.useEffect(() => {
    if (draft) apiRef.current?.setParts(splitChatInputParts(draft, NAMES))
  }, [draft])

  const submit = (parts: ChatInputPart[]) => {
    const sent = files.attachments.flatMap(({ id, name, src, file }) =>
      file
        ? {
            id,
            name,
            size: formatFileSize(file.size),
            // The preview's address goes when the composer lets go of it.
            src: src ? URL.createObjectURL(file) : undefined,
          }
        : []
    ) satisfies TeamFile[]
    const text = toMessageText(parts)
    if (!text && sent.length === 0) return
    send({ roomId, threadId }, text, sent)
    files.clear()
  }

  return (
    <div className="shrink-0 px-(--density-16) pb-[max(var(--density-12),env(safe-area-inset-bottom))]">
      <div
        role="status"
        className="h-(--density-20) type-xs text-muted-foreground"
      >
        {typing && (
          <span className="motion-shimmer">
            {getFirstName(getPerson(PEOPLE, typing))} is typing…
          </span>
        )}
      </div>
      <ChatInput
        apiRef={apiRef}
        defaultValue={draft}
        onValueChange={(text) => dispatch({ type: "draft", key, text })}
        hasContent={files.hasContent}
        isUploading={files.isUploading}
        onAttach={files.attach}
        onSubmit={(_text, parts) => submit(parts)}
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
        <ChatInputTextarea
          mentionChips
          aria-label={label}
          placeholder={label}
        />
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
            <TeamChatEmojiPopover
              label="Add an emoji"
              onPick={(emoji) => {
                const api = apiRef.current
                if (!api) return
                const next = `${api.getValue()}${emoji}`
                api.setValue(next, next.length)
              }}
            />
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
        <ChatInputCommands
          sigil="@"
          title="Mention"
          commands={MENTIONS}
          emptyText="Nobody by that name."
        />
      </ChatInput>
    </div>
  )
}
