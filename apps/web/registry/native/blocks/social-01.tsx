// A feed that holds its place. New posts wait behind a button and never move
// what you're reading, and coming back from a post returns to the same line.
//
// The feed draws only the posts on screen, so it can go on for as long as
// people keep writing. Toasts report what happened: mount your Toaster once,
// beside the app's portal host.

import * as React from "react"
import { BackHandler, Keyboard, ScrollView, View } from "react-native"

import {
  SocialContext,
  useSocial,
  useSocialContext,
} from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { SocialAlerts } from "@/registry/native/blocks/social-01/components/social-alerts"
import { SocialComposerOverlay } from "@/registry/native/blocks/social-01/components/social-composer"
import { notifySocial } from "@/registry/native/blocks/social-01/components/social-controls"
import {
  SocialExplore,
  SocialSuggestions,
  SocialTrends,
} from "@/registry/native/blocks/social-01/components/social-explore"
import { SocialHeader } from "@/registry/native/blocks/social-01/components/social-header"
import {
  SocialChatView,
  SocialMessages,
} from "@/registry/native/blocks/social-01/components/social-messages"
import {
  SocialSidebar,
  SocialTabs,
} from "@/registry/native/blocks/social-01/components/social-nav"
import {
  SocialHome,
  SocialProfile,
  SocialSaved,
  SocialThread,
} from "@/registry/native/blocks/social-01/components/social-pages"
import { SocialSkeleton } from "@/registry/native/blocks/social-01/components/social-skeleton"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"

/** Android's back button steps back inside the block while there's a way. */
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

/** The narrowest app with room for trends beside the feed. */
const ASIDE_FROM = 1120

function SocialPage({
  isPhone,
  hasAside,
}: {
  isPhone: boolean
  hasAside: boolean
}) {
  const { getPerson, reload, status, view, viewKey } = useSocialContext()
  if (status === "loading") return <SocialSkeleton isPhone={isPhone} />
  if (status === "error")
    return (
      <AppShellContent>
        <Empty className="py-(--density-gap-64)">
          <EmptyHeader>
            <EmptyTitle>The feed didn’t load</EmptyTitle>
            <EmptyDescription>
              Check your connection. Anything you were writing is still here.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onPress={reload}>
              Try again
            </Button>
          </EmptyContent>
        </Empty>
      </AppShellContent>
    )
  switch (view.kind) {
    case "explore":
      return (
        <SocialExplore
          query={view.query}
          viewKey={viewKey}
          hasAside={hasAside}
        />
      )
    case "alerts":
      return <SocialAlerts />
    case "messages":
      return <SocialMessages />
    case "saved":
      return <SocialSaved />
    case "post":
      return <SocialThread id={view.id} viewKey={viewKey} isPhone={isPhone} />
    case "chat":
    case "profile": {
      const person = getPerson(view.id)
      if (!person) return null
      return view.kind === "chat" ? (
        <SocialChatView person={person} />
      ) : (
        <SocialProfile person={person} viewKey={viewKey} />
      )
    }
    default:
      return <SocialHome isPhone={isPhone} />
  }
}

function Social() {
  const { size, width } = useAppShell()
  const isPhone = size === "phone"
  const { back, canGoBack, status, view, viewKey } = useSocialContext()
  const hasAside = width >= ASIDE_FROM && view.kind !== "chat"
  useBackStep(
    canGoBack
      ? () => {
          Keyboard.dismiss()
          back()
        }
      : undefined
  )

  return (
    <>
      {isPhone ? null : <SocialSidebar />}
      <AppShellMain>
        <SocialHeader isPhone={isPhone} />
        <View className="min-h-0 flex-1 flex-row">
          <View key={viewKey} className="min-w-0 flex-1">
            <SocialPage isPhone={isPhone} hasAside={hasAside} />
          </View>
          {hasAside && status === "ready" ? (
            <ScrollView
              accessibilityLabel="Trends and people"
              // As wide as the search field over it, and in line with it.
              className="me-(--density-16) w-72 grow-0"
              contentContainerClassName="gap-(--density-gap-24) py-(--density-12)"
            >
              <SocialTrends />
              <SocialSuggestions />
            </ScrollView>
          ) : null}
        </View>
      </AppShellMain>
      {isPhone ? <SocialTabs /> : null}
      <SocialComposerOverlay isPhone={isPhone} />
    </>
  )
}

export function Social01() {
  const social = useSocial({ notify: notifySocial })
  return (
    // Outside the shell, which draws the phone's bar and what's in it.
    <SocialContext value={social}>
      <AppShell storage={null} storageKey="social-01">
        <Social />
      </AppShell>
    </SocialContext>
  )
}
