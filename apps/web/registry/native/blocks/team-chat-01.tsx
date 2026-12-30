// For someone back from half an hour away, who wants to know what needs them
// and answer it. The counts say where to go, a room opens at its New line, and
// a thread opens beside it so answering doesn't lose the conversation.
//
// A phone shows one screen at a time: the sidebar's rows become its Home tab,
// and a room slides in over the list it was opened from, which stays where it
// was scrolled. The room's back button and Android's both go back to it.

import * as React from "react"
import { BackHandler, Keyboard, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  SlideInRight,
  SlideOutRight,
} from "react-native-reanimated"

import {
  LIST_TITLES,
  type ListKind,
  TeamChatProvider,
  useTeamChatScreen,
} from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  getRoomName,
  type Room,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatComposer } from "@/registry/native/blocks/team-chat-01/components/team-chat-composer"
import {
  TeamChatJump,
  TeamChatJumpButton,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-jump"
import {
  TeamChatActivity,
  TeamChatDirects,
  TeamChatSaved,
  TeamChatThreads,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-lists"
import {
  TeamChatAccount,
  TeamChatNav,
  TeamChatSidebar,
  TeamChatTabs,
  TeamChatWorkspaces,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-nav"
import {
  TeamChatBackButton,
  TeamChatRoomHeader,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-room-header"
import { TeamChatSkeleton } from "@/registry/native/blocks/team-chat-01/components/team-chat-skeleton"
import {
  TeamChatThreadPanel,
  THREAD_PANEL,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-thread"
import { TeamChatTranscript } from "@/registry/native/blocks/team-chat-01/components/team-chat-transcript"
import { useMotion } from "@/registry/native/lib/motion"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"

const LISTS = {
  directs: TeamChatDirects,
  threads: TeamChatThreads,
  activity: TeamChatActivity,
  saved: TeamChatSaved,
}

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | undefined) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== undefined
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        latest.current?.()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

function RoomScreen({ room, onBack }: { room: Room; onBack?: () => void }) {
  return (
    <>
      <TeamChatRoomHeader room={room} onBack={onBack} />
      {/* The transcript and the composer make room for the keyboard. */}
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={{ flex: 1 }}
      >
        <TeamChatTranscript key={room.id} room={room} />
        <TeamChatComposer
          key={`composer-${room.id}`}
          roomId={room.id}
          label={`Message ${getRoomName(room)}`}
        />
      </KeyboardAvoidingView>
    </>
  )
}

function ListScreen({
  list,
  isPhone,
  nav,
  onHome,
  onJump,
}: {
  list: ListKind
  isPhone: boolean
  nav: Omit<React.ComponentProps<typeof TeamChatNav>, "view">
  onHome: () => void
  onJump: () => void
}) {
  const List = list === "home" ? undefined : LISTS[list]
  return (
    <>
      <AppShellHeader trigger={isPhone ? "never" : "auto"}>
        {isPhone && list === "home" ? <TeamChatWorkspaces size="mark" /> : null}
        {isPhone && list === "threads" ? (
          <TeamChatBackButton label="Back to Home" onPress={onHome} />
        ) : null}
        <AppShellPageTitle className="min-w-0 flex-1">
          {LIST_TITLES[list]}
        </AppShellPageTitle>
        {isPhone ? (
          <View className="flex-row items-center gap-(--density-4)">
            <TeamChatJumpButton onPress={onJump} />
            <TeamChatAccount variant="mark" />
          </View>
        ) : null}
      </AppShellHeader>
      <AppShellContent key={list}>
        {List ? (
          <List />
        ) : (
          <TeamChatNav {...nav} view={undefined} className="p-(--density-8)" />
        )}
      </AppShellContent>
    </>
  )
}

/** A phone's room, over the list it was opened from. */
function PhoneRoom({ children }: { children: React.ReactNode }) {
  const motion = useMotion("sheet")
  const Enter = motion.isReduced ? FadeIn : SlideInRight
  const Exit = motion.isReduced ? FadeOut : SlideOutRight
  return (
    <Animated.View
      entering={Enter.duration(motion.enterMs)
        .easing(motion.drawerEasing)
        .reduceMotion(ReduceMotion.Never)}
      exiting={Exit.duration(motion.exitMs)
        .easing(motion.drawerEasing)
        .reduceMotion(ReduceMotion.Never)}
      className="bg-app-shell-main absolute inset-0"
    >
      {children}
    </Animated.View>
  )
}

function TeamChat() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const screen = useTeamChatScreen({
    isPhone,
    panel: useShellPanel(THREAD_PANEL),
  })
  const { value, view, room, list, lastList, panelThread, nav } = screen
  const { status, reload, show } = value
  const [isJumping, setJumping] = React.useState(false)
  const back = () => {
    Keyboard.dismiss()
    screen.back()
  }
  const shownList = list ?? (isPhone ? lastList : undefined)
  const isReady = status === "ready"
  const goHome = () => show({ kind: "home" })
  useBackStep(
    isPhone && isReady
      ? room
        ? back
        : list && list !== "home"
          ? goHome
          : undefined
      : undefined
  )

  return (
    <TeamChatProvider value={value}>
      {isPhone ? null : (
        <TeamChatSidebar
          {...nav}
          view={isReady ? view : undefined}
          onJump={() => setJumping(true)}
        />
      )}
      <AppShellMain>
        {status === "loading" ? <TeamChatSkeleton isPhone={isPhone} /> : null}
        {status === "error" ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyTitle>Your messages didn&apos;t load</EmptyTitle>
              <EmptyDescription>
                Check your connection. Nothing you wrote is lost.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onPress={reload}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        ) : null}
        {isReady && shownList ? (
          <View
            accessibilityElementsHidden={room !== undefined}
            importantForAccessibility={room ? "no-hide-descendants" : "auto"}
            className="min-h-0 flex-1"
          >
            <ListScreen
              list={shownList}
              isPhone={isPhone}
              nav={nav}
              onHome={goHome}
              onJump={() => setJumping(true)}
            />
          </View>
        ) : null}
        {isReady && room ? (
          isPhone ? (
            <PhoneRoom key={room.id}>
              <RoomScreen room={room} onBack={back} />
            </PhoneRoom>
          ) : (
            <RoomScreen room={room} />
          )
        ) : null}
      </AppShellMain>
      {isReady ? <TeamChatThreadPanel thread={panelThread} /> : null}
      {isPhone && isReady && list ? <TeamChatTabs list={list} /> : null}
      <TeamChatJump isOpen={isJumping} onOpenChange={setJumping} />
    </TeamChatProvider>
  )
}

export function TeamChat01() {
  return (
    <AppShell storage={null} storageKey="team-chat-01">
      <TeamChat />
    </AppShell>
  )
}
