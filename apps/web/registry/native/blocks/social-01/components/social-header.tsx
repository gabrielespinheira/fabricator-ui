import * as React from "react"
import {
  ArrowLeftIcon,
  SearchIcon,
  SquarePenIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"
import Animated, { ZoomIn } from "react-native-reanimated"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { type SocialTab } from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import {
  SocialAvatar,
  useIconSize,
} from "@/registry/native/blocks/social-01/components/social-controls"
import { SocialAccount } from "@/registry/native/blocks/social-01/components/social-nav"
import { useMotion } from "@/registry/native/lib/motion"
import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { AvatarGroup } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import { Tabs, TabsList, TabsTrigger } from "@/registry/native/ui/tabs"

const TITLES = {
  home: "Home",
  explore: "Explore",
  alerts: "Alerts",
  messages: "Messages",
  saved: "Saved",
  profile: "Profile",
  post: "Post",
}

function FeedTabs() {
  const { setTab, tab } = useSocialContext()
  return (
    <Tabs value={tab} onValueChange={(next) => setTab(next as SocialTab)}>
      <TabsList accessibilityLabel="Feed">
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
  const { enterMs, isOff, isReduced } = useMotion("popup")
  const count = waiting.length
  if (count === 0) return null
  const authors = [...new Set(waiting.map(({ authorId }) => authorId))]
  const label = `${count} new ${count === 1 ? "post" : "posts"}`
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      entering={isOff || isReduced ? undefined : ZoomIn.duration(enterMs)}
    >
      <Button
        size="sm"
        accessibilityLabel={`Show ${label}`}
        className="rounded-full"
        onPress={showWaiting}
      >
        {isPhone ? null : (
          <AvatarGroup pointerEvents="none">
            {authors.slice(0, 3).map((id) => (
              <SocialAvatar key={id} person={getPerson(id)} size="sm" />
            ))}
          </AvatarGroup>
        )}
        {isPhone ? `${count} new` : label}
      </Button>
    </Animated.View>
  )
}

/** Finds as you type, wherever you are. */
function SocialSearch() {
  const { back, canGoBack, search, view } = useSocialContext()
  const query = view.kind === "explore" ? view.query : ""
  function change(next: string) {
    if (next) search(next)
    // A search that opened over a page closes back to it.
    else if (canGoBack) back()
    else search("")
  }
  return (
    <InputGroup className="flex-1">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        accessibilityLabel="Search posts and people"
        placeholder="Search"
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        value={query}
        onChangeText={change}
      />
      {query ? (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            accessibilityLabel="Clear search"
            onPress={() => change("")}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  )
}

export function SocialHeader({ isPhone }: { isPhone: boolean }) {
  const { back, canGoBack, compose, getPerson, view } = useSocialContext()
  const iconSize = useIconSize()
  const title =
    view.kind === "chat" ? getPerson(view.id)?.name : TITLES[view.kind]
  const isHome = view.kind === "home"
  // On a phone the field to search with is the header.
  const isSearch = isPhone && view.kind === "explore"
  return (
    <AppShellHeader trigger={isPhone ? "never" : "auto"}>
      <View
        className={cn(
          "min-w-0 flex-row items-center gap-(--density-8)",
          // Even sides keep the tabs in the middle.
          !isSearch && "flex-1"
        )}
      >
        {canGoBack ? (
          <Button
            variant="ghost"
            size={iconSize}
            accessibilityLabel="Back"
            className="relative -start-(--density-8)"
            onPress={back}
          >
            <ArrowLeftIcon />
          </Button>
        ) : isPhone ? (
          <SocialAccount variant="mark" />
        ) : null}
        {isHome || isSearch ? null : (
          <AppShellPageTitle className="min-w-0 shrink">
            {title}
          </AppShellPageTitle>
        )}
        {isHome && !isPhone ? <FeedTabs /> : null}
      </View>
      {isPhone && isHome ? <FeedTabs /> : null}
      {isSearch ? (
        <View className="min-w-0 flex-1 flex-row">
          <SocialSearch />
        </View>
      ) : null}
      {isHome && !isPhone ? <Waiting isPhone={false} /> : null}
      {isPhone ? (
        // The button itself joins the bar under the page.
        <View className={cn("flex-row justify-end", isHome && "flex-1")}>
          {isHome ? <Waiting isPhone /> : null}
          {view.kind === "chat" ? null : (
            <AppShellHeaderActions
              primaryAction={{
                id: "post",
                label: "New post",
                icon: SquarePenIcon,
                onSelect: () => compose({}),
              }}
            />
          )}
        </View>
      ) : (
        <View className="min-w-0 flex-1 flex-row justify-end">
          <View className="w-72 min-w-0 shrink flex-row">
            <SocialSearch />
          </View>
        </View>
      )}
    </AppShellHeader>
  )
}
