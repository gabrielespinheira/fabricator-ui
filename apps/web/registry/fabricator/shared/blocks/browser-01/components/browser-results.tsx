"use client"

import * as React from "react"

import {
  browserIcons,
  PageIcon,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getHost } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import {
  readPage,
  searchPages,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-api"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/bases/__base__/ui/item"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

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
      <Empty className="h-full">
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
        {isError && (
          <EmptyContent>
            <Button variant="outline" onClick={() => setFound("loading")}>
              Try again
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )
  }
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-160 flex-col gap-(--density-gap-12) px-(--density-16) py-(--density-24)">
        <h1 className="type-h4 text-balance">{query}</h1>
        {found === "loading" ? (
          <div
            role="status"
            aria-label="Searching"
            className="flex flex-col gap-(--density-gap-8)"
          >
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-16" />
            ))}
          </div>
        ) : (
          <ItemGroup className="-mx-(--density-12) w-auto">
            {found.map(({ address, title, icon, description }) => (
              <div role="listitem" key={address}>
                <Item
                  render={<button type="button" />}
                  className="w-full text-start hover:bg-hover"
                  onClick={() => go(readPage(address))}
                >
                  <ItemMedia variant="icon">
                    <PageIcon page={{ address, title, icon }} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{title}</ItemTitle>
                    <ItemDescription>
                      {getHost(address)}. {description}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              </div>
            ))}
          </ItemGroup>
        )}
      </div>
    </div>
  )
}

/** A site that won't be shown inside another page. */
export function BrowserRefused({ address }: { address: string }) {
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyTitle>{getHost(address)} opens on its own</EmptyTitle>
        <EmptyDescription>
          This site doesn’t allow being shown inside another one.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href={address} target="_blank" rel="noreferrer" />}
        >
          Open in a new window
        </Button>
      </EmptyContent>
    </Empty>
  )
}

/** A space with no tab on screen. */
export function BrowserStart() {
  const { ask, canReopen, reopen, space } = useBrowserContext()
  return (
    <Empty className="min-h-0 flex-1">
      <EmptyHeader>
        <EmptyTitle>{space?.name}</EmptyTitle>
        <EmptyDescription>
          Pick a tab, or go somewhere new in this space.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row justify-center">
        <Button onClick={() => ask("new tab")}>
          {browserIcons.search}
          New tab
        </Button>
        {canReopen && (
          <Button variant="outline" onClick={reopen}>
            {browserIcons.reopen}
            Reopen closed tab
          </Button>
        )}
      </EmptyContent>
    </Empty>
  )
}
