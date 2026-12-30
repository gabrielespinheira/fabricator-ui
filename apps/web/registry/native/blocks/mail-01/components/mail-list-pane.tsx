// The list of threads, in two places. From tablets up it is the website's
// start panel: docked beside the thread where the window has room, a sheet
// from the start edge where it doesn't. On a phone the website swaps it with
// the thread as the whole screen; the native panel's full-screen form is a
// sheet that rises, so the list is drawn as the phone's own screen instead,
// sliding aside for the thread and back.
import * as React from "react"
import { ScrollView, type TextInput, View } from "react-native"
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { type MailFilter } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MailFilterPanel,
  MailFilterTabs,
  MailMenuButton,
  type MailMenuGroup,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import {
  MailListToolbar,
  type MailSelection,
} from "@/registry/native/blocks/mail-01/components/mail-list-toolbar"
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
import { Button } from "@/registry/native/ui/button"
import { SidebarTrigger, useSidebar } from "@/registry/native/ui/sidebar"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** Everything the list needs, on a phone's screen and in the panel alike. */
export type MailListProps = {
  /** The folder's or label's name: "Inbox". */
  label: string
  isChecking: boolean
  menu: MailMenuGroup[]
  onCompose: () => void
  filter: MailFilter
  onFilterChange: (filter: MailFilter) => void
  searchRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>
  query: string
  onQueryChange: (query: string) => void
  selection: MailSelection | null
  isLoading: boolean
  /** The threads, or what stands for them: the skeleton, an empty state. */
  children: React.ReactNode
}

function CheckingSpinner({ isChecking }: { isChecking: boolean }) {
  return (
    <TextStyle className="text-muted-foreground">
      <View accessibilityLiveRegion="polite" className="shrink-0 flex-row">
        {isChecking ? <Spinner accessibilityLabel="Checking for mail" /> : null}
      </View>
    </TextStyle>
  )
}

/** The search, the filters or the selection, and the list. */
function ListBody({
  filter,
  onFilterChange,
  searchRef,
  query,
  onQueryChange,
  selection,
  list,
}: MailListProps & {
  /** The scroll view the threads go in. */
  list: React.ReactNode
}) {
  return (
    <MailFilterTabs value={filter} onValueChange={onFilterChange}>
      <MailListToolbar
        searchRef={searchRef}
        query={query}
        onQueryChange={onQueryChange}
        selection={selection}
      />
      <MailFilterPanel value={filter}>{list}</MailFilterPanel>
    </MailFilterTabs>
  )
}

/**
 * A phone's first screen: the threads over the open one, which slide aside
 * to show it and back when its header's back button asks.
 */
export function MailPhoneList({
  isShown,
  ...props
}: MailListProps & { isShown: boolean }) {
  const { width } = useAppShell()
  const insets = useSafeAreaInsets()
  const motion = useMotion("sheet")
  // The compose button is an `icon-lg` Button: `--density-36` square.
  const [edgeToken, fabToken] = useCSSVariable(["--density-16", "--density-36"])
  const edge = parseNumber(edgeToken, 16)
  const fab = parseNumber(fabToken, 36)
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
  const bottom = Math.max(edge, insets.bottom)

  return (
    <Animated.View
      pointerEvents={isShown ? "auto" : "none"}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? "auto" : "no-hide-descendants"}
      className="bg-app-shell-panel absolute inset-0"
      style={style}
    >
      <AppShellHeader className="gap-(--density-4)">
        <Text
          role="heading"
          variant="lg"
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 flex-1"
        >
          {props.label}
        </Text>
        <CheckingSpinner isChecking={props.isChecking} />
        <MailMenuButton
          label="List options"
          icon={mailIcons.more}
          groups={props.menu}
        />
      </AppShellHeader>
      <ListBody
        {...props}
        list={
          <ScrollView
            accessibilityState={{ busy: props.isLoading }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            // The last row clears the compose button, with the edge's gap.
            contentContainerStyle={{ paddingBottom: bottom + fab + edge }}
            contentContainerClassName="px-(--density-6)"
            className="flex-1"
          >
            {props.children}
          </ScrollView>
        }
      />
      {/* The page's one filled button, at the thumb. */}
      <Button
        size="icon-lg"
        accessibilityLabel="Compose"
        onPress={props.onCompose}
        className="absolute rounded-full shadow-surface-4"
        style={{ end: edge, bottom }}
      >
        <mailIcons.compose />
      </Button>
    </Animated.View>
  )
}

/**
 * The threads beside the thread, from tablets up: docked where the window
 * has room, a sheet from the start edge where it doesn't.
 */
export function MailListPanel({
  isNarrow,
  ...props
}: MailListProps & {
  /** A tablet, or an iPad under 1100pt: the sidebar is a rail. */
  isNarrow: boolean
}) {
  return (
    <AppShellPanel
      id="conversations"
      side="left"
      label="Conversations"
      defaultOpen
      defaultWidth={isNarrow ? 340 : 400}
      minWidth={320}
      maxWidth={isNarrow ? 360 : 520}
      // A phone shows the list as its own screen instead.
      mobile="none"
    >
      <MailListPanelHeader {...props} />
      <ListBody
        {...props}
        list={
          <AppShellPanelContent
            accessibilityState={{ busy: props.isLoading }}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="px-(--density-6) pb-(--density-16)"
          >
            {props.children}
          </AppShellPanelContent>
        }
      />
    </AppShellPanel>
  )
}

function MailListPanelHeader({
  label,
  isChecking,
  menu,
  onCompose,
}: MailListProps) {
  const { isFloating } = useShellPanel("conversations")
  const { state, isMobile } = useSidebar()
  const hasTrigger = isMobile || state === "collapsed"
  return (
    <AppShellPanelHeader
      className={
        hasTrigger
          ? "gap-(--density-6) ps-(--density-10)"
          : "gap-(--density-6) ps-(--density-16)"
      }
    >
      {hasTrigger ? <SidebarTrigger /> : null}
      <AppShellPanelTitle role="heading">{label}</AppShellPanelTitle>
      <CheckingSpinner isChecking={isChecking} />
      <Button size="sm" onPress={onCompose} className="shrink-0">
        <mailIcons.compose />
        Compose
      </Button>
      <MailMenuButton
        label="List options"
        icon={mailIcons.more}
        groups={menu}
      />
      {/* A sheet keeps its close button. */}
      {isFloating ? <AppShellPanelClose /> : null}
    </AppShellPanelHeader>
  )
}
