"use client"

import { SocialAlerts } from "@/registry/bases/__base__/blocks/social-01/components/social-alerts"
import { SocialComposerOverlay } from "@/registry/bases/__base__/blocks/social-01/components/social-composer"
import { notifySocial } from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import {
  SocialExplore,
  SocialSuggestions,
  SocialTrends,
} from "@/registry/bases/__base__/blocks/social-01/components/social-explore"
import { SocialHeader } from "@/registry/bases/__base__/blocks/social-01/components/social-header"
import {
  SocialChatView,
  SocialMessages,
} from "@/registry/bases/__base__/blocks/social-01/components/social-messages"
import {
  SocialSidebar,
  SocialTabs,
} from "@/registry/bases/__base__/blocks/social-01/components/social-nav"
import {
  SocialHome,
  SocialProfile,
  SocialSaved,
  SocialThread,
} from "@/registry/bases/__base__/blocks/social-01/components/social-pages"
import { SocialSkeleton } from "@/registry/bases/__base__/blocks/social-01/components/social-skeleton"
import {
  SocialContext,
  useSocial,
  useSocialContext,
} from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useAppShell,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

// A feed that holds its place. New posts wait behind a button and never move
// what you're reading, and coming back from a post returns to the same line.
//
// The feed draws only the posts on screen, so it can go on for as long as
// people keep writing.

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
      <Empty className="py-(--density-gap-64)">
        <EmptyHeader>
          <EmptyTitle>The feed didn’t load</EmptyTitle>
          <EmptyDescription>
            Check your connection. Anything you were writing is still here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={reload}>
            Try again
          </Button>
        </EmptyContent>
      </Empty>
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
      return <SocialThread id={view.id} viewKey={viewKey} />
    case "profile": {
      const person = getPerson(view.id)
      return person ? <SocialProfile person={person} viewKey={viewKey} /> : null
    }
    default:
      return <SocialHome isPhone={isPhone} />
  }
}

function Social() {
  const { size, width } = useAppShell()
  const isPhone = size === "phone"
  const hasAside = width >= ASIDE_FROM
  const { back, canGoBack, compose, getPerson, status, view, viewKey } =
    useSocialContext()
  const chat = view.kind === "chat" ? getPerson(view.id) : undefined

  useShellShortcut({ id: "social.new", keys: "n", label: "New post" }, () =>
    compose({})
  )
  useShellShortcut(
    { id: "social.back", keys: "Escape", label: "Back", enabled: canGoBack },
    back
  )

  return (
    <>
      {!isPhone && <SocialSidebar />}
      <AppShellMain>
        <SocialHeader isPhone={isPhone} />
        {chat ? (
          <SocialChatView key={viewKey} person={chat} />
        ) : (
          <AppShellContent key={viewKey}>
            <div className="flex w-full gap-(--density-16)">
              <div className="min-w-0 flex-1">
                <div className="mx-auto w-full max-w-160">
                  <SocialPage isPhone={isPhone} hasAside={hasAside} />
                </div>
              </div>
              {hasAside && status === "ready" && (
                <aside
                  aria-label="Trends and people"
                  // As wide as the search field over it, and in line with it.
                  className="sticky top-0 me-(--density-8) flex w-72 shrink-0 flex-col gap-(--density-gap-24) self-start pt-(--density-12)"
                >
                  <SocialTrends />
                  <SocialSuggestions />
                </aside>
              )}
            </div>
          </AppShellContent>
        )}
      </AppShellMain>
      {isPhone && <SocialTabs />}
      <SocialComposerOverlay isPhone={isPhone} />
    </>
  )
}

export default function SocialAppPage() {
  const social = useSocial({ notify: notifySocial })
  return (
    // Outside the shell, which draws the phone's bar and what's in it.
    <SocialContext value={social}>
      <AppShell storageKey="social-01">
        <Social />
      </AppShell>
    </SocialContext>
  )
}
