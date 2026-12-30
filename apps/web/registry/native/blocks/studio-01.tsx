// A creative studio: the showcase for chat components. The agent asks the
// format, makes poster takes to choose from, and renders a launch film with
// versions and notes. A take or a moment in the film goes back as a chip in
// the composer. The film opens in a sheet or full screen, and docks above the
// composer when its card scrolls away while it plays. runStudio stands in for
// your agent, with the studio's components as its tools.
//
// The conversation lives above the layout, so turning the device keeps it.

import * as React from "react"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { runStudio } from "@/registry/bases/__base__/blocks/studio-01/lib/studio-run"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import { STUDIO_COMPONENTS } from "@/registry/native/blocks/studio-01/components/studio-components"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Text } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadPanel,
  ThreadSuggestions,
  ThreadViewport,
} from "@/registry/native/ui/thread"

const SUGGESTIONS = [
  "A launch poster, 4 options",
  "Now a launch film",
  "Export the press kit",
]

const ASSISTANT = { id: "studio", name: "Studio" }

function Studio() {
  const thread = useLocalThread({ run: runStudio })
  const isPhone = useAppShell().size === "phone"
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const gap = parseNumber(useCSSVariable("--density-16"), 16)
  // A phone's composer clears the home indicator, until the keyboard covers it.
  const composerBottom =
    isPhone && !isKeyboardVisible ? Math.max(gap, insets.bottom) : gap

  return (
    <AppShellMain>
      <AppShellHeader trigger="never">
        <AppShellPageTitle>Launch campaign</AppShellPageTitle>
      </AppShellHeader>
      {/* The conversation and the composer make room for the keyboard. */}
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={{ flex: 1 }}
      >
        <Thread
          controller={thread}
          components={STUDIO_COMPONENTS}
          assistant={ASSISTANT}
        >
          <ThreadViewport>
            <ThreadEmpty>
              <Text variant="h4" className="text-center">
                What are we making?
              </Text>
              <ThreadSuggestions suggestions={SUGGESTIONS} />
            </ThreadEmpty>
            <ThreadMessages />
          </ThreadViewport>
          <ThreadComposer
            className="shrink-0 pt-0"
            style={{ paddingBottom: composerBottom }}
          />
          <ThreadPanel />
        </Thread>
      </KeyboardAvoidingView>
    </AppShellMain>
  )
}

export function Studio01() {
  return (
    <AppShell storage={null} storageKey="studio-01">
      <Studio />
    </AppShell>
  )
}
