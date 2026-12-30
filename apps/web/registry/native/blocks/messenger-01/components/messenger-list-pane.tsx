import * as React from "react"
import { SquarePenIcon, XIcon } from "@fabricator-ui/icons-react-native"
import { ScrollView, TextInput, View } from "react-native"
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { PEOPLE } from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-data"
import {
  type Conversation,
  filterPeople,
  type Person,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerIconButton } from "@/registry/native/blocks/messenger-01/components/messenger-controls"
import { MessengerConversationList } from "@/registry/native/blocks/messenger-01/components/messenger-conversation-list"
import { MessengerPeopleList } from "@/registry/native/blocks/messenger-01/components/messenger-people-list"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShellHeader,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { InputSearch } from "@/registry/native/ui/input-group"
import { SidebarTrigger } from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"

/** Everything the list needs, on a phone's screen and in the panel alike. */
export type MessengerListProps = {
  conversations: Conversation[]
  openId: string
  /** The open conversation isn't on screen: a phone is showing the list. */
  isAway: boolean
  typing: Record<string, string | undefined>
  now: number
  timeFormat: TimeFormat
  query: string
  onQueryChange: (query: string) => void
  isPickingPerson: boolean
  /** New message, or back to the conversations while picking someone. */
  onTogglePicking: () => void
  searchRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>
  onOpen: (id: string) => void
  onPick: (person: Person) => void
}

function NewMessageButton({
  isPickingPerson,
  isPhone,
  onPress,
}: {
  isPickingPerson: boolean
  isPhone: boolean
  onPress: () => void
}) {
  return (
    <MessengerIconButton
      label={isPickingPerson ? "Back to messages" : "New message"}
      size={isPhone ? "icon" : "icon-sm"}
      onPress={onPress}
    >
      {isPickingPerson ? <XIcon /> : <SquarePenIcon />}
    </MessengerIconButton>
  )
}

function Search({
  query,
  onQueryChange,
  isPickingPerson,
  searchRef,
}: Pick<
  MessengerListProps,
  "query" | "onQueryChange" | "isPickingPerson" | "searchRef"
>) {
  return (
    <View
      accessibilityRole="search"
      className="shrink-0 px-(--density-8) pb-(--density-12)"
    >
      <InputSearch
        ref={searchRef}
        accessibilityLabel={
          isPickingPerson ? "Search people" : "Search conversations"
        }
        placeholder={isPickingPerson ? "Who to" : "Search"}
        value={query}
        onValueChange={onQueryChange}
        returnKeyType="search"
      />
    </View>
  )
}

function ListBody({
  conversations,
  openId,
  isAway,
  typing,
  now,
  timeFormat,
  query,
  onQueryChange,
  isPickingPerson,
  onOpen,
  onPick,
}: MessengerListProps) {
  if (isPickingPerson)
    return (
      <MessengerPeopleList
        people={filterPeople(PEOPLE, query)}
        query={query}
        onPick={onPick}
        onClearQuery={() => onQueryChange("")}
      />
    )
  return (
    <MessengerConversationList
      conversations={conversations}
      people={PEOPLE}
      openId={openId}
      isAway={isAway}
      typing={typing}
      query={query}
      now={now}
      timeFormat={timeFormat}
      onOpen={onOpen}
      onClearQuery={() => onQueryChange("")}
    />
  )
}

/**
 * A phone's first screen: the conversations over the open one, which slide
 * aside to show it and back when its header's back button asks.
 */
export function MessengerPhoneList({
  isShown,
  ...props
}: MessengerListProps & { isShown: boolean }) {
  const { width } = useAppShell()
  const insets = useSafeAreaInsets()
  const motion = useMotion("sheet")
  const offset = useSharedValue(isShown ? 0 : -width)
  // Reduce Motion keeps the fade and drops the travel.
  const opacity = useSharedValue(isShown ? 1 : 0)
  React.useEffect(() => {
    const config = {
      duration: isShown ? motion.enterMs : motion.exitMs,
      easing: motion.drawerEasing,
      reduceMotion: ReduceMotion.Never,
    }
    if (motion.isReduced) {
      offset.set(isShown ? 0 : -width)
      opacity.set(withTiming(isShown ? 1 : 0, config))
      return
    }
    opacity.set(1)
    offset.set(withTiming(isShown ? 0 : -width, config))
  }, [isShown, motion, offset, opacity, width])
  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: offset.get() }],
  }))

  return (
    <Animated.View
      pointerEvents={isShown ? "auto" : "none"}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? "auto" : "no-hide-descendants"}
      className="bg-app-shell-panel absolute inset-0"
      style={style}
    >
      <AppShellHeader>
        <Text
          role="heading"
          variant="lg"
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 flex-1"
        >
          {props.isPickingPerson ? "New message" : "Messages"}
        </Text>
        <NewMessageButton
          isPickingPerson={props.isPickingPerson}
          isPhone
          onPress={props.onTogglePicking}
        />
      </AppShellHeader>
      <Search {...props} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        className="flex-1"
      >
        <ListBody {...props} />
      </ScrollView>
    </Animated.View>
  )
}

/**
 * The conversations beside the conversation, from tablets up: docked where
 * the window has room, a sheet from the start edge where it doesn't.
 */
export function MessengerListPanel(props: MessengerListProps) {
  const { isFloating } = useShellPanel("conversations")
  return (
    <AppShellPanel
      id="conversations"
      side="left"
      label="Conversations"
      defaultOpen
      defaultWidth={340}
      minWidth={280}
      maxWidth={440}
      // A phone shows the list as its own screen instead.
      mobile="none"
    >
      <MessengerListPanelHeader {...props} isFloating={isFloating} />
      <Search {...props} />
      <AppShellPanelContent keyboardShouldPersistTaps="handled">
        <ListBody {...props} />
      </AppShellPanelContent>
    </AppShellPanel>
  )
}

function MessengerListPanelHeader({
  isPickingPerson,
  onTogglePicking,
  isFloating,
}: MessengerListProps & { isFloating: boolean }) {
  const inset = parseNumber(useCSSVariable("--density-8"), 8)
  return (
    // The details panel's toggle is pinned on the other side of the shell,
    // so a docked list's header keeps no room for it.
    <AppShellPanelHeader
      className="gap-(--density-4) ps-(--density-8)"
      style={isFloating ? undefined : { paddingRight: inset }}
    >
      <SidebarTrigger />
      <AppShellPanelTitle role="heading">
        {isPickingPerson ? "New message" : "Messages"}
      </AppShellPanelTitle>
      <NewMessageButton
        isPickingPerson={isPickingPerson}
        isPhone={false}
        onPress={onTogglePicking}
      />
      {/* A sheet keeps its close button. */}
      {isFloating ? <AppShellPanelClose /> : null}
    </AppShellPanelHeader>
  )
}
