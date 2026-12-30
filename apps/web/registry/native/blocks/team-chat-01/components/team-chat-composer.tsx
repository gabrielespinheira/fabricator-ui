import * as React from "react"
import { PaperclipIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { PEOPLE } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  formatFileSize,
  getFirstName,
  getPerson,
  ME,
  toMessageText,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { splitChatInputParts } from "@/registry/fabricator/shared/lib/chat-input-mentions-model"
import { TeamChatEmojiButton } from "@/registry/native/blocks/team-chat-01/components/team-chat-emoji-drawer"
import { TeamChatAvatar } from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputButton,
  type ChatInputCommand,
  ChatInputCommands,
  type ChatInputFile,
  ChatInputFooter,
  type ChatInputPart,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  useChatInputAttachments,
} from "@/registry/native/ui/chat-input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { Text } from "@/registry/native/ui/text"

const MENTIONS: ChatInputCommand[] = PEOPLE.filter(({ id }) => id !== ME).map(
  (person) => ({
    value: person.name,
    description: person.title,
    icon: <TeamChatAvatar person={person} size="sm" />,
    group: "People",
    target: { kind: "person", id: person.id },
  })
)

// Samples in place of the system's pickers: open expo-document-picker and
// expo-image-picker here.
const SAMPLE_FILES: ChatInputFile[] = [
  {
    uri: "sample://release-notes.pdf",
    name: "Release notes.pdf",
    mimeType: "application/pdf",
    size: 182_000,
  },
  {
    uri: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=960&h=640&fit=crop&auto=format&q=80",
    name: "The view from here.jpg",
    mimeType: "image/jpeg",
    size: 1_240_000,
  },
]

const NAMES = PEOPLE.map(({ id, name }) => ({
  label: `@${name}`,
  kind: "person",
  id,
}))

/**
 * Where a message is written: @ names someone, and files ride along. The draft
 * is the room's own, so going away and back keeps it.
 */
export function TeamChatComposer({
  roomId,
  threadId,
  label,
  isInSheet = false,
}: {
  roomId: string
  threadId?: string
  /** "Message #launch" */
  label: string
  /** A sheet clears the home indicator itself. */
  isInSheet?: boolean
}) {
  const { state, dispatch, send } = useTeamChatContext()
  const files = useChatInputAttachments()
  const api = React.useRef<ChatInputApi>(null)
  const { size } = useAppShell()
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardState((keyboard) => keyboard.isVisible)
  const gap = parseNumber(useCSSVariable("--density-12"), 12)
  const key = threadId ?? roomId
  const typing = state.typing[key]
  // Read once: the field keeps the draft while it's here.
  const [draft] = React.useState(() => state.drafts[key] ?? "")
  // The field takes text, so the people a kept draft names are picked again.
  React.useEffect(() => {
    if (draft) api.current?.setParts(splitChatInputParts(draft, NAMES))
  }, [draft])

  const submit = (parts: ChatInputPart[]) => {
    const sent = files.attachments.flatMap(({ id, name, file }) =>
      file
        ? {
            id,
            name,
            size: formatFileSize(file.size ?? 0),
            src: file.mimeType?.startsWith("image/") ? file.uri : undefined,
          }
        : []
    )
    const text = toMessageText(parts)
    if (!text && sent.length === 0) return
    send({ roomId, threadId }, text, sent)
    files.clear()
  }

  return (
    <View
      className="shrink-0 px-(--density-16)"
      style={{
        // A phone's composer clears the home indicator, until the keyboard
        // covers it. A tablet's column already stops above it.
        paddingBottom:
          size === "phone" && !isKeyboardVisible && !isInSheet
            ? Math.max(gap, insets.bottom)
            : gap,
      }}
    >
      <View
        accessibilityLiveRegion="polite"
        className="h-(--density-20) justify-center"
      >
        {typing ? (
          <Text variant="xs" tone="muted">
            {`${getFirstName(getPerson(PEOPLE, typing))} is typing…`}
          </Text>
        ) : null}
      </View>
      <ChatInput
        apiRef={api}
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
              src={entry.type?.startsWith("image/") ? entry.src : undefined}
              type={entry.type}
              size={entry.size}
              isUploading={entry.isUploading}
              onRemove={() => files.remove(entry.id)}
            />
          ))}
        </ChatInputAttachments>
        <ChatInputTextarea
          mentionChips
          accessibilityLabel={label}
          placeholder={label}
        />
        <ChatInputFooter>
          <ChatInputTools>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<ChatInputButton accessibilityLabel="Attach files" />}
              >
                <PaperclipIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start">
                <DropdownMenuGroup>
                  {SAMPLE_FILES.map((file) => (
                    <DropdownMenuItem
                      key={file.uri}
                      onPress={() => files.attach([file])}
                    >
                      {file.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </ChatInputTools>
          <ChatInputActions>
            <TeamChatEmojiButton
              label="Add an emoji"
              onPick={(emoji) => {
                const next = `${api.current?.getValue() ?? ""}${emoji}`
                api.current?.setValue(next, next.length)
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
    </View>
  )
}
