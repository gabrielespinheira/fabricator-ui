import * as React from "react"
import { Pressable, ScrollView, View } from "react-native"

import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getHost } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import {
  readPage,
  searchPages,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-api"
import {
  browserIcons,
  getPageIcon,
} from "@/registry/native/blocks/browser-01/components/browser-icons"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

type Found = Awaited<ReturnType<typeof searchPages>>

/** What a search found. It's a page of a tab, so Back returns to it. */
export function BrowserResults({ query }: { query: string }) {
  const { go } = useBrowserContext()
  const [found, setFound] = React.useState<Found | "loading" | "error">(
    "loading"
  )
  React.useEffect(() => {
    if (found !== "loading") return
    let isCurrent = true
    searchPages(query).then(
      (pages) => {
        if (isCurrent) setFound(pages)
      },
      () => {
        if (isCurrent) setFound("error")
      }
    )
    return () => {
      isCurrent = false
    }
  }, [found, query])

  if (found === "error" || (found !== "loading" && !found.length)) {
    const isError = found === "error"
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>
            {isError ? "The search didn’t load" : `Nothing for “${query}”`}
          </EmptyTitle>
          <EmptyDescription>
            {isError
              ? "Check your connection and try again."
              : "Try fewer or other words."}
          </EmptyDescription>
        </EmptyHeader>
        {isError ? (
          <EmptyContent>
            <Button variant="outline" onPress={() => setFound("loading")}>
              Try again
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    )
  }
  return (
    <ScrollView className="flex-1">
      <View className="w-full max-w-160 gap-(--density-12) self-center px-(--density-16) py-(--density-24)">
        <Text role="heading" aria-level={1} variant="h4">
          {query}
        </Text>
        {found === "loading" ? (
          <View
            accessible
            accessibilityLabel="Searching"
            className="gap-(--density-8)"
          >
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-16" />
            ))}
          </View>
        ) : (
          <ItemGroup className="-mx-(--density-12) gap-0">
            {found.map(({ address, title, icon, description }) => (
              <Item
                key={address}
                render={
                  <Pressable
                    role="link"
                    className="active:bg-hover"
                    onPress={() => go(readPage(address))}
                  />
                }
              >
                <ItemMedia variant="icon">
                  {getPageIcon({ address, title, icon })}
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{title}</ItemTitle>
                  <ItemDescription>
                    {getHost(address)}. {description}
                  </ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        )}
      </View>
    </ScrollView>
  )
}

/** A page that didn't come. */
export function BrowserFailed({
  address,
  onRetry,
}: {
  address: string
  onRetry: () => void
}) {
  return (
    <Empty className="absolute inset-0 bg-surface-1">
      <EmptyHeader>
        <EmptyTitle>{getHost(address)} didn’t load</EmptyTitle>
        <EmptyDescription>
          Check your connection or the address.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" onPress={onRetry}>
          Try again
        </Button>
      </EmptyContent>
    </Empty>
  )
}

/** A space with no tab on screen. */
export function BrowserStart() {
  const { ask, canReopen, reopen, space } = useBrowserContext()
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{space?.name}</EmptyTitle>
        <EmptyDescription>
          Pick a tab, or go somewhere new in this space.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center">
        <Button onPress={() => ask("new tab")}>
          {browserIcons.search}
          New tab
        </Button>
        {canReopen ? (
          <Button variant="outline" onPress={reopen}>
            {browserIcons.reopen}
            Reopen closed tab
          </Button>
        ) : null}
      </EmptyContent>
    </Empty>
  )
}
