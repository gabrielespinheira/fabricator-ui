// For someone at work who catches up on their conversations and answers. The
// transcript gets the main column, between the app's navigation as an icon
// rail with the conversations beside it, and a details panel that opens on
// the right, as on the website.
//
// A phone shows one screen at a time: the conversations first, then the one
// you open over them, whose back button (and Android's) returns to the list.
// The website's list is a full-screen App Shell panel there; the native
// panel's full-screen form is a sheet that rises, so the list is drawn as the
// phone's own screen instead. From tablets up the list docks beside the
// sidebar, or floats as a sheet the same back button opens.
//
// Everything a conversation holds lives above the layout, so rotating, the
// theme switch and going back to the list keep the open conversation, its
// draft and the files waiting to go with it.

import * as React from "react"
import * as Clipboard from "expo-clipboard"
import { BackHandler, Keyboard, type TextInput, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import {
  PEOPLE,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-data"
import {
  type ChatMessage,
  describeBody,
  filterConversations,
  getVisibleUnread,
  ME,
  type Person,
  sortConversations,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerComposer } from "@/registry/native/blocks/messenger-01/components/messenger-composer"
import {
  MessengerConfirmDialog,
  MessengerPhotoDialog,
  notifyMessenger,
} from "@/registry/native/blocks/messenger-01/components/messenger-controls"
import { MessengerConversationHeader } from "@/registry/native/blocks/messenger-01/components/messenger-conversation-header"
import { MessengerDetails } from "@/registry/native/blocks/messenger-01/components/messenger-details"
import {
  MessengerListPanel,
  type MessengerListProps,
  MessengerPhoneList,
} from "@/registry/native/blocks/messenger-01/components/messenger-list-pane"
import { type MessengerMessageHandlers } from "@/registry/native/blocks/messenger-01/components/messenger-message"
import { type Photo } from "@/registry/native/blocks/messenger-01/components/messenger-message-body"
import { MessengerSidebar } from "@/registry/native/blocks/messenger-01/components/messenger-sidebar"
import {
  MessengerNewConversation,
  MessengerTranscript,
} from "@/registry/native/blocks/messenger-01/components/messenger-transcript"
import { useMessenger } from "@/registry/native/blocks/messenger-01/hooks/use-messenger"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShell,
  AppShellMain,
  AppShellPanel,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { useChatInputAttachments } from "@/registry/native/ui/chat-input"
import { Text } from "@/registry/native/ui/text"

const NOW = SAMPLE_NOW
const TIME_FORMAT = SAMPLE_TIME_FORMAT

function getReplyTo(message: ChatMessage | undefined) {
  if (!message) return undefined
  const author = PEOPLE.find((person) => person.id === message.senderId)
  return {
    id: message.id,
    author: message.senderId === ME ? "yourself" : (author?.name ?? "someone"),
    text: describeBody(message.body),
  }
}

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | null) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== null
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!latest.current) return false
        latest.current()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

function BlockedNote({
  name,
  onUnblock,
}: {
  name: string
  onUnblock: () => void
}) {
  const { size } = useAppShell()
  const insets = useSafeAreaInsets()
  const space = parseNumber(useCSSVariable("--density-24"), 24)
  return (
    <View
      className="shrink-0 items-center gap-(--density-8) px-(--density-16) pt-(--density-8)"
      style={{
        paddingBottom:
          size === "phone" ? Math.max(space, insets.bottom) : space,
      }}
    >
      <Text tone="muted" className="text-center">
        You blocked {name}. They can&apos;t message or call you.
      </Text>
      <Button variant="outline" size="sm" onPress={onUnblock}>
        Unblock {name}
      </Button>
    </View>
  )
}

function Messenger() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const list = useShellPanel("conversations")
  const details = useShellPanel("details")
  // A phone starts on the list and shows one screen or the other: with the
  // list up, nothing is being read.
  const [isListShown, setListShown] = React.useState(true)
  const isAway = isPhone && isListShown
  const { state, dispatch, clock, send, transmit } = useMessenger({
    isReading: !isAway,
  })
  // The files riding along with the next message, kept up here so a phone
  // going back to the list, or a rotation, doesn't drop them.
  const files = useChatInputAttachments()
  const [query, setQuery] = React.useState("")
  const [isPickingPerson, setPickingPerson] = React.useState(false)
  const [confirming, setConfirming] = React.useState<"block" | "report">(
    "block"
  )
  const [isConfirmOpen, setConfirmOpen] = React.useState(false)
  const [photo, setPhoto] = React.useState<Photo>()
  const [isPhotoOpen, setPhotoOpen] = React.useState(false)
  const searchRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)

  const conversation =
    state.conversations.find(({ id }) => id === state.openId) ??
    state.conversations[0]
  // The seed has conversations and none is ever removed.
  if (!conversation) throw new RangeError("The messenger has no conversations")
  const { id } = conversation
  const members = conversation.memberIds.flatMap(
    (memberId) => PEOPLE.find((person) => person.id === memberId) ?? []
  )
  const contact = conversation.kind === "direct" ? members[0] : undefined
  const contactName = contact?.name.split(" ")[0] ?? conversation.title
  const visible = filterConversations(
    sortConversations(state.conversations),
    query,
    PEOPLE
  )
  const unread = state.conversations.filter(
    (entry) => !entry.isMuted && getVisibleUnread(entry, isAway ? null : id) > 0
  ).length

  // Where the list covers the conversation, opening one steps it aside. A
  // phone remembers it, so turning it sideways and back keeps the
  // conversation up.
  const showConversation = () => {
    // The search keeps the keyboard otherwise, and takes it back with the list.
    searchRef.current?.blur()
    setListShown(false)
    if (!isPhone && list.isFloating) list.setOpen(false)
  }

  const showList = () => {
    Keyboard.dismiss()
    if (isPhone) setListShown(true)
    else list.setOpen(true)
  }

  const open = (nextId: string) => {
    if (nextId !== id) files.clear()
    dispatch({ type: "open", id: nextId })
    showConversation()
  }

  const stopPicking = () => {
    setPickingPerson(false)
    setQuery("")
  }

  const startWith = (person: Person) => {
    files.clear()
    dispatch({ type: "start", person, at: clock() })
    stopPicking()
    showConversation()
  }

  useBackStep(
    isPickingPerson && (isAway || !isPhone)
      ? stopPicking
      : isPhone && !isListShown
        ? showList
        : null
  )

  const openPhoto = (next: Photo) => {
    setPhoto(next)
    setPhotoOpen(true)
  }

  const confirm = (next: "block" | "report") => {
    setConfirming(next)
    setConfirmOpen(true)
  }

  const copyText = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text)
      notifyMessenger("Text copied")
    } catch {
      notifyMessenger("The text couldn't be copied")
    }
  }

  const unblock = () => dispatch({ type: "block", id, isBlocked: false })

  const handlers: MessengerMessageHandlers = {
    onAction: (action, message) => {
      switch (action) {
        case "reply":
          return dispatch({ type: "reply", id, messageId: message.id })
        case "copy":
          return void copyText(describeBody(message.body))
        case "unread":
          return dispatch({ type: "unread", id, messageId: message.id })
        case "retry":
          dispatch({ type: "retry", id, messageId: message.id, at: clock() })
          return transmit(id, [message.id])
        case "delete": {
          const index = conversation.messages.indexOf(message)
          dispatch({ type: "delete", id, messageId: message.id })
          return notifyMessenger("Message deleted", () =>
            dispatch({ type: "restore", id, message, index })
          )
        }
      }
    },
    onReact: (message, emoji) =>
      dispatch({ type: "react", id, messageId: message.id, emoji }),
    onOpenPhoto: openPhoto,
    // Download from your file storage.
    onDownload: (name) => notifyMessenger(`${name} downloads here.`),
  }

  const listProps: MessengerListProps = {
    conversations: visible,
    openId: id,
    isAway,
    typing: state.typing,
    now: NOW,
    timeFormat: TIME_FORMAT,
    query,
    onQueryChange: setQuery,
    isPickingPerson,
    onTogglePicking: () => {
      if (isPickingPerson) return stopPicking()
      setPickingPerson(true)
      setQuery("")
      searchRef.current?.focus()
    },
    searchRef,
    onOpen: open,
    onPick: startWith,
  }

  return (
    <>
      <MessengerSidebar unread={unread} />
      <MessengerListPanel {...listProps} />

      <AppShellMain>
        <View
          accessibilityElementsHidden={isAway}
          importantForAccessibility={isAway ? "no-hide-descendants" : "auto"}
          className="min-h-0 flex-1"
        >
          <MessengerConversationHeader
            conversation={conversation}
            members={members}
            now={NOW}
            timeFormat={TIME_FORMAT}
            // On a phone, and where the list floats or was closed, a button
            // brings it back.
            canShowList={isPhone || list.isFloating || !list.open}
            onShowList={showList}
            handlers={{
              // Start a call with your calling service.
              onCall: (kind) =>
                notifyMessenger(
                  `A ${kind} call with ${conversation.title} starts here.`
                ),
              onShowDetails: () => details.setOpen(true),
              onTogglePin: () =>
                dispatch({
                  type: "pin",
                  id,
                  isPinned: !conversation.isPinned,
                }),
              onToggleMute: () =>
                dispatch({ type: "mute", id, isMuted: !conversation.isMuted }),
              onBlock: () => confirm("block"),
              onUnblock: unblock,
              onReport: () => confirm("report"),
            }}
          />
          {/* The transcript and the composer make room for the keyboard. */}
          <KeyboardAvoidingView
            behavior="padding"
            automaticOffset
            style={{ flex: 1 }}
          >
            {conversation.messages.length === 0 ? (
              <MessengerNewConversation
                conversation={conversation}
                onWave={() => send(id, "👋", [])}
              />
            ) : (
              <MessengerTranscript
                key={id}
                conversation={conversation}
                people={PEOPLE}
                unreadFromId={state.unreadFrom[id]}
                typingId={state.typing[id]}
                now={NOW}
                timeFormat={TIME_FORMAT}
                handlers={handlers}
              />
            )}
            {conversation.isBlocked ? (
              <BlockedNote name={contactName} onUnblock={unblock} />
            ) : (
              <MessengerComposer
                key={`composer-${id}`}
                recipient={contactName}
                isNew={conversation.startedAt !== undefined}
                draft={state.drafts[id] ?? ""}
                replyTo={getReplyTo(
                  conversation.messages.find(
                    (message) => message.id === state.replyTo[id]
                  )
                )}
                files={files}
                onDraftChange={(text) => dispatch({ type: "draft", id, text })}
                onCancelReply={() =>
                  dispatch({ type: "reply", id, messageId: undefined })
                }
                onSend={(text, picked) => send(id, text, picked)}
              />
            )}
          </KeyboardAvoidingView>
        </View>
        {isPhone ? (
          <MessengerPhoneList {...listProps} isShown={isListShown} />
        ) : null}
      </AppShellMain>

      <AppShellPanel id="details" label="Details" defaultWidth={320}>
        <MessengerDetails
          conversation={conversation}
          members={members}
          now={NOW}
          timeFormat={TIME_FORMAT}
          onMutedChange={(isMuted) => dispatch({ type: "mute", id, isMuted })}
          onOpenPhoto={openPhoto}
        />
      </AppShellPanel>

      <MessengerPhotoDialog
        photo={photo}
        open={isPhotoOpen}
        onOpenChange={setPhotoOpen}
      />
      <MessengerConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setConfirmOpen}
        {...(confirming === "block"
          ? {
              title: `Block ${conversation.title}?`,
              description:
                "They can't message or call you, and won't see when you're online. You can unblock them here at any time.",
              cancelLabel: "Keep in touch",
              actionLabel: `Block ${contactName}`,
              onConfirm: () => dispatch({ type: "block", id, isBlocked: true }),
            }
          : {
              title: `Report ${conversation.title}?`,
              description:
                "The last 20 messages go to your workspace admins. They aren't told who reported them.",
              cancelLabel: "Don't report",
              actionLabel: `Report ${contactName}`,
              onConfirm: () => notifyMessenger("Report sent to your admins"),
            })}
      />
    </>
  )
}

export function Messenger01() {
  return (
    <AppShell storage={null} storageKey="messenger-01" defaultOpen={false}>
      <Messenger />
    </AppShell>
  )
}
