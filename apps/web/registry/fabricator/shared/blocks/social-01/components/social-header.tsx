"use client"

import * as React from "react"
import { cn } from "cn"

import {
  SocialAvatar,
  SocialIconButton,
} from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import { SocialAccount } from "@/registry/bases/__base__/blocks/social-01/components/social-nav"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { type SocialTab } from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPageTitle,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"
import { AvatarGroup } from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import { Tabs, TabsList, TabsTrigger } from "@/registry/bases/__base__/ui/tabs"

const TITLES = {
  home: "Home",
  explore: "Explore",
  alerts: "Alerts",
  messages: "Messages",
  saved: "Saved",
  post: "Post",
}

function FeedTabs() {
  const { setTab, tab } = useSocialContext()
  return (
    <Tabs value={tab} onValueChange={(next) => setTab(next as SocialTab)}>
      <TabsList aria-label="Feed">
        <TabsTrigger value="for-you">For you</TabsTrigger>
        <TabsTrigger value="following">Following</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}

/**
 * What came in since. It waits up here, where it covers nothing and moves
 * nothing, until it's asked for.
 */
function Waiting({ isPhone }: { isPhone: boolean }) {
  const { getPerson, showWaiting, waiting } = useSocialContext()
  const count = waiting.length
  const authors = [...new Set(waiting.map(({ authorId }) => authorId))]
  const label = `${count} new ${count === 1 ? "post" : "posts"}`
  return (
    <>
      <span role="status" className="sr-only">
        {count > 0 && label}
      </span>
      {count > 0 && (
        <Button
          size="sm"
          aria-label={`Show ${label}`}
          className="ease-popup rounded-full tabular-nums transition-[opacity,scale] duration-popup starting:scale-90 starting:opacity-0"
          onClick={showWaiting}
        >
          {!isPhone && (
            <AvatarGroup aria-hidden className="pointer-events-none">
              {authors.slice(0, 3).map((id) => (
                <SocialAvatar key={id} person={getPerson(id)} size="sm" />
              ))}
            </AvatarGroup>
          )}
          {isPhone ? `${count} new` : label}
        </Button>
      )}
    </>
  )
}

/** Finds as you type, wherever you are. */
function SocialSearch() {
  const { back, canGoBack, search, view } = useSocialContext()
  const ref = React.useRef<HTMLInputElement>(null)
  const query = view.kind === "explore" ? view.query : ""
  useShellShortcut({ id: "social.search", keys: "/", label: "Search" }, () =>
    ref.current?.focus()
  )
  function clear() {
    // A search that opened over a page closes back to it.
    if (canGoBack) back()
    else search("")
    ref.current?.focus()
  }
  return (
    <InputGroup role="search">
      <InputGroupAddon>{socialIcons.explore}</InputGroupAddon>
      <InputGroupInput
        ref={ref}
        aria-label="Search posts and people"
        aria-keyshortcuts="/"
        placeholder="Search"
        enterKeyHint="search"
        autoComplete="off"
        value={query}
        onChange={(event) => {
          if (event.target.value) search(event.target.value)
          else clear()
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && query) {
            event.preventDefault()
            clear()
          }
          if (event.key === "Enter") ref.current?.blur()
        }}
      />
      <InputGroupAddon align="inline-end">
        {query ? (
          <InputGroupButton
            size="icon-xs"
            aria-label="Clear search"
            onClick={clear}
          >
            {socialIcons.close}
          </InputGroupButton>
        ) : (
          <Kbd className="max-sm:hidden">/</Kbd>
        )}
      </InputGroupAddon>
    </InputGroup>
  )
}

export function SocialHeader({ isPhone }: { isPhone: boolean }) {
  const { back, canGoBack, compose, getPerson, view } = useSocialContext()
  const title =
    view.kind === "profile"
      ? view.id && "Profile"
      : view.kind === "chat"
        ? getPerson(view.id)?.name
        : TITLES[view.kind]
  const isHome = view.kind === "home"
  // On a phone the field to search with is the header.
  const isSearch = isPhone && view.kind === "explore"
  return (
    <AppShellHeader trigger={isPhone ? "never" : "auto"}>
      <div
        className={cn(
          "flex min-w-0 items-center gap-(--density-8)",
          !isSearch && "flex-1",
          // Even sides keep the tabs in the middle.
          isHome && "basis-0"
        )}
      >
        {canGoBack ? (
          <SocialIconButton
            label="Back"
            className="-ms-(--density-8)"
            onClick={back}
          >
            {socialIcons.back}
          </SocialIconButton>
        ) : (
          isPhone && <SocialAccount variant="mark" />
        )}
        {isHome ? (
          <h1 className="sr-only">Home</h1>
        ) : isSearch ? (
          <h1 className="sr-only">Explore</h1>
        ) : (
          <AppShellPageTitle className="block truncate">
            {title}
          </AppShellPageTitle>
        )}
        {isHome && !isPhone && <FeedTabs />}
      </div>
      {isPhone && isHome && <FeedTabs />}
      {isSearch && (
        <div className="min-w-0 flex-1">
          <SocialSearch />
        </div>
      )}
      {isHome && !isPhone && <Waiting isPhone={false} />}
      {isPhone ? (
        // The button itself joins the bar under the page.
        <div className={cn("flex justify-end", isHome && "flex-1 basis-0")}>
          {isHome && <Waiting isPhone />}
          {view.kind !== "chat" && (
            <AppShellHeaderActions
              primaryAction={{
                id: "post",
                label: "New post",
                icon: socialIcons.write,
                onSelect: () => compose({}),
              }}
            />
          )}
        </div>
      ) : (
        // Before the page is measured, a phone gets this header too.
        <div className="flex min-w-0 flex-1 basis-0 justify-end @max-[48rem]/app-shell:hidden">
          <div className="w-72 min-w-0">
            <SocialSearch />
          </div>
        </div>
      )}
    </AppShellHeader>
  )
}
