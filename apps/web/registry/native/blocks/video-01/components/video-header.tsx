import * as React from "react"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  SearchIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  VIDEO_LISTS,
  type VideoView,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { useIconSize } from "@/registry/native/blocks/video-01/components/video-controls"
import { VideoAccount } from "@/registry/native/blocks/video-01/components/video-nav"
import {
  AppShellHeader,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"

const TITLES = {
  home: "Home",
  shorts: "Shorts",
  subscriptions: "Subscriptions",
  library: "You",
  search: "Search",
}

/** A channel's page has its own title, next to its picture. */
function getTitle(view: VideoView) {
  if (view.kind === "channel") return null
  if (view.kind === "list")
    return VIDEO_LISTS.find(({ id }) => id === view.list)?.label
  return TITLES[view.kind]
}

/** Finds as you type. Cleared on a tablet, it goes back to where you were. */
function VideoSearch({ isPhone = false }: { isPhone?: boolean }) {
  const { back, search, view } = useVideoContext()
  const query = view.kind === "search" ? view.query : ""
  const change = (next: string) => {
    if (next || isPhone) search(next)
    else if (view.kind === "search") back()
  }
  return (
    <InputGroup className="flex-1">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        accessibilityLabel="Search videos"
        placeholder="Search"
        autoFocus={isPhone}
        returnKeyType="search"
        autoCorrect={false}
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

export function VideoHeader({ isPhone }: { isPhone: boolean }) {
  const { back, canGoBack, minimize, open, view, viewing } = useVideoContext()
  const size = useIconSize()
  const title = getTitle(view)
  const isWatching = !isPhone && viewing?.place === "page"
  const backButton = (
    <Button
      variant="ghost"
      size={size}
      accessibilityLabel="Back"
      className="relative -start-(--density-8)"
      onPress={back}
    >
      <ChevronLeftIcon />
    </Button>
  )

  if (isPhone && view.kind === "search")
    return (
      <AppShellHeader trigger="never">
        {backButton}
        <VideoSearch isPhone />
      </AppShellHeader>
    )

  return (
    <AppShellHeader trigger={isPhone ? "never" : "auto"}>
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-4)">
        {isWatching ? (
          <Button
            variant="ghost"
            size={size}
            accessibilityLabel="Keep playing in the corner"
            className="relative -start-(--density-8)"
            onPress={minimize}
          >
            <ChevronDownIcon />
          </Button>
        ) : (
          <>
            {canGoBack ? backButton : null}
            {title ? (
              <AppShellPageTitle className="min-w-0 shrink">
                {title}
              </AppShellPageTitle>
            ) : null}
          </>
        )}
      </View>
      {isPhone ? (
        <View className="flex-row items-center gap-(--density-4)">
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Search"
            onPress={() => open({ kind: "search", query: "" })}
          >
            <SearchIcon />
          </Button>
          <VideoAccount variant="mark" />
        </View>
      ) : (
        <>
          <View className="w-96 max-w-1/2 flex-row">
            <VideoSearch />
          </View>
          <View className="flex-1" />
        </>
      )}
    </AppShellHeader>
  )
}
