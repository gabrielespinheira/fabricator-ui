import * as React from "react"
import { PaperclipIcon, XIcon } from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { Image, Keyboard, Pressable, View } from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import {
  describeFile,
  formatFileSize,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerIconButton } from "@/registry/native/blocks/messenger-01/components/messenger-controls"
import {
  isPhoto,
  type MessengerSampleFile,
  SAMPLE_FILES,
} from "@/registry/native/blocks/messenger-01/hooks/use-messenger"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { AspectRatio } from "@/registry/native/ui/aspect-ratio"
import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputButton,
  type ChatInputFile,
  ChatInputFooter,
  ChatInputHeader,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  useChatInputAttachments,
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
import { Text } from "@/registry/native/ui/text"

/** The files riding along with the next message, kept by the screen. */
export type MessengerFiles = ReturnType<typeof useChatInputAttachments>

const PHOTOS = SAMPLE_FILES.filter(isPhoto)
const FILES = SAMPLE_FILES.filter((file) => !isPhoto(file))
const PHOTO_COLUMNS = 3

function SampleFileRow({
  file,
  onPick,
}: {
  file: MessengerSampleFile
  onPick: (file: MessengerSampleFile) => void
}) {
  const iconSize = parseNumber(useCSSVariable("--density-24"), 24)
  const description = describeFile(file.name, formatFileSize(file.size ?? 0))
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
        <ItemDescription numberOfLines={1}>{description}</ItemDescription>
      </ItemContent>
    </Item>
  )
}

/**
 * Where a file comes from here: a few of the photos and files the sample
 * conversations shared, as the website's file picker would offer yours.
 */
function MessengerAttachSheet({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (file: MessengerSampleFile) => void
}) {
  const rows = Array.from(
    { length: Math.ceil(PHOTOS.length / PHOTO_COLUMNS) },
    (_, index) =>
      PHOTOS.slice(index * PHOTO_COLUMNS, (index + 1) * PHOTO_COLUMNS)
  )
  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Attach files</DrawerTitle>
          <DrawerDescription>
            Photos and files from these conversations, as samples.
          </DrawerDescription>
        </DrawerHeader>
        <SheetSurfaceScrollView contentContainerClassName="gap-(--density-16) px-(--density-16) pb-(--density-16)">
          <View className="gap-(--density-8)">
            <Text variant="sm" tone="muted" role="heading">
              Photos
            </Text>
            <View role="list" className="gap-(--density-4)">
              {rows.map((row) => (
                <View key={row[0]?.uri} className="flex-row gap-(--density-4)">
                  {Array.from({ length: PHOTO_COLUMNS }, (_, index) => {
                    const photo = row[index]
                    if (!photo)
                      return <View key={`empty-${index}`} className="flex-1" />
                    return (
                      <Pressable
                        key={photo.uri}
                        role="button"
                        accessibilityLabel={`Attach photo: ${photo.alt ?? photo.name}`}
                        onPress={() => onPick(photo)}
                        className="flex-1 overflow-hidden rounded-(--radius-control) active:opacity-70"
                      >
                        <AspectRatio ratio={1}>
                          <Image
                            source={{ uri: photo.uri }}
                            resizeMode="cover"
                            className="size-full"
                          />
                        </AspectRatio>
                      </Pressable>
                    )
                  })}
                </View>
              ))}
            </View>
          </View>
          <View className="gap-(--density-4)">
            <Text variant="sm" tone="muted" role="heading">
              Files
            </Text>
            <FluidHoverList track="hold" className="-mx-(--density-8)">
              {FILES.map((file) => (
                <SampleFileRow key={file.uri} file={file} onPick={onPick} />
              ))}
            </FluidHoverList>
          </View>
        </SheetSurfaceScrollView>
      </DrawerContent>
    </Drawer>
  )
}

/**
 * The composer docked under the transcript. The draft is the conversation's
 * own, so switching away and back keeps it; files ride along with the next
 * message, and a reply quotes what it answers above the field.
 */
export function MessengerComposer({
  recipient,
  isNew,
  draft,
  replyTo,
  files,
  onDraftChange,
  onCancelReply,
  onSend,
}: {
  recipient: string
  /** I just started this conversation, so writing comes next. */
  isNew: boolean
  draft: string
  replyTo: { id: string; author: string; text: string } | undefined
  files: MessengerFiles
  onDraftChange: (text: string) => void
  onCancelReply: () => void
  onSend: (text: string, files: ChatInputFile[]) => void
}) {
  const api = React.useRef<ChatInputApi>(null)
  const [isPicking, setPicking] = React.useState(false)
  const { size } = useAppShell()
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const gap = parseNumber(useCSSVariable("--density-16"), 16)
  const replyToId = replyTo?.id

  // Reply is chosen in a menu, which closes first; the field takes the
  // keyboard after that.
  React.useEffect(() => {
    if (!replyToId) return
    const timer = setTimeout(() => api.current?.focus(), 200)
    return () => clearTimeout(timer)
  }, [replyToId])

  // A phone's composer clears the home indicator, until the keyboard covers
  // it. The tablet's main column is a card that already stops above it.
  const bottom =
    size === "phone" && !isKeyboardVisible ? Math.max(gap, insets.bottom) : gap

  return (
    <View
      className="w-full max-w-3xl shrink-0 self-center px-(--density-16)"
      style={{ paddingBottom: bottom }}
    >
      <ChatInput
        apiRef={api}
        value={draft}
        onValueChange={onDraftChange}
        hasContent={files.hasContent}
        isUploading={files.isUploading}
        onAttach={files.attach}
        onSubmit={(text) => {
          onSend(
            text.trim(),
            files.attachments.flatMap((entry) => entry.file ?? [])
          )
          files.clear()
        }}
      >
        {replyTo ? (
          <ChatInputHeader className="flex-nowrap gap-(--density-8) pe-(--density-8) pt-(--density-8)">
            <View className="min-w-0 flex-1">
              <Text variant="sm" weight="medium" numberOfLines={1}>
                Reply to {replyTo.author}
              </Text>
              <Text variant="sm" tone="muted" numberOfLines={1}>
                {replyTo.text}
              </Text>
            </View>
            <MessengerIconButton label="Cancel reply" onPress={onCancelReply}>
              <XIcon />
            </MessengerIconButton>
          </ChatInputHeader>
        ) : null}
        <ChatInputAttachments>
          {files.attachments.map((entry) => (
            <ChatInputAttachment
              key={entry.id}
              name={entry.name}
              // A sample file has no address to open: its chip says what it is.
              src={entry.type?.startsWith("image/") ? entry.src : undefined}
              type={entry.type}
              size={entry.size}
              isUploading={entry.isUploading}
              onRemove={() => files.remove(entry.id)}
            />
          ))}
        </ChatInputAttachments>
        <ChatInputTextarea
          autoFocus={isNew}
          placeholder={`Message ${recipient}`}
        />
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
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
      <MessengerAttachSheet
        open={isPicking}
        onOpenChange={setPicking}
        onPick={(file) => {
          files.attach([file])
          setPicking(false)
        }}
      />
    </View>
  )
}
