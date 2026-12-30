"use client"

import * as React from "react"

import { BrowserIconButton } from "@/registry/bases/__base__/blocks/browser-01/components/browser-controls"
import {
  browserIcons,
  PageIcon,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import {
  type AddressTarget,
  useBrowserContext,
} from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import {
  getFileName,
  getFullAddress,
  getHost,
  getSearchQuery,
  readDestination,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import {
  findTabs,
  getPage,
  getTabName,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemContent,
  CommandItemDescription,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
} from "@/registry/bases/__base__/ui/command"
import { useSidebar } from "@/registry/bases/__base__/ui/sidebar"

const TITLES: Record<AddressTarget, string> = {
  here: "Go to",
  "new tab": "New tab",
  beside: "Open beside this page",
}

/** How many open tabs the field offers. */
const MAX_TABS = 6

/** The address field, open: an address, words to search for, or a tab. */
export function BrowserAddress() {
  const { stopAsking, target } = useBrowserContext()
  // It keeps its last words while it closes.
  const [last, setLast] = React.useState<AddressTarget>("here")
  if (target && target !== last) setLast(target)
  return (
    <CommandDialog
      open={target !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) stopAsking()
      }}
      title={TITLES[last]}
      description="Type an address, words to search for or the name of a tab."
    >
      <AddressCommand target={last} />
    </CommandDialog>
  )
}

function AddressCommand({ target }: { target: AddressTarget }) {
  const {
    activeTab,
    open,
    select,
    shownIds,
    showBeside,
    space,
    state,
    stopAsking,
  } = useBrowserContext()
  const { setOpenMobile } = useSidebar()
  const current =
    target === "here" && activeTab
      ? getFullAddress(getPage(activeTab).address)
      : ""
  const [text, setText] = React.useState(current)
  // The address it opened with is there to be read or changed. Until it is,
  // it says nothing about what someone's looking for.
  const typed = text === current ? "" : text
  const destination = readDestination(typed)
  const found = state
    ? findTabs(state, typed, getHost)
        .filter(({ tab }) => !shownIds.includes(tab.id))
        // This space's come first.
        .toSorted(
          (a, b) =>
            Number(b.space.id === space?.id) - Number(a.space.id === space?.id)
        )
        .slice(0, MAX_TABS)
    : []
  // The start of a tab's name means that tab. Any other words are a search,
  // with the tabs that have them below it.
  const wanted = typed.trim().toLocaleLowerCase()
  const areTabsFirst =
    target === "beside" ||
    (wanted.length > 1 &&
      found.some(({ tab }) =>
        getTabName(tab).toLocaleLowerCase().startsWith(wanted)
      ))
  const finish = (run: () => void) => {
    run()
    stopAsking()
    setOpenMobile(false)
  }
  const goGroup = destination && (
    <CommandGroup key="go">
      <CommandItem
        value="go"
        onSelect={() => finish(() => open(destination, target))}
      >
        <CommandItemIcon>
          {destination.kind === "search"
            ? browserIcons.search
            : browserIcons.forward}
        </CommandItemIcon>
        <CommandItemContent>
          <CommandItemTitle>
            {destination.kind === "search"
              ? `Search for “${destination.query}”`
              : `Go to ${destination.address.replace(/^https?:\/\//, "")}`}
          </CommandItemTitle>
        </CommandItemContent>
      </CommandItem>
    </CommandGroup>
  )
  const tabGroup = found.length > 0 && (
    <CommandGroup key="tabs" heading="Your tabs">
      {found.map(({ space: home, tab }) => (
        <CommandItem
          key={tab.id}
          value={tab.id}
          onSelect={() =>
            finish(() =>
              target === "beside" && home.id === space?.id
                ? showBeside(tab.id)
                : select(tab.id)
            )
          }
        >
          <CommandItemIcon>
            <PageIcon page={getPage(tab)} />
          </CommandItemIcon>
          <CommandItemContent>
            <CommandItemTitle>{getTabName(tab)}</CommandItemTitle>
            <CommandItemDescription>
              {home.id === space?.id
                ? getHost(getPage(tab).address)
                : home.name}
            </CommandItemDescription>
          </CommandItemContent>
        </CommandItem>
      ))}
    </CommandGroup>
  )
  return (
    <Command shouldFilter={false}>
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder="Search or enter an address"
        onFocus={(event) => event.currentTarget.select()}
      />
      <CommandList>
        {areTabsFirst ? [tabGroup, goGroup] : [goGroup, tabGroup]}
      </CommandList>
    </Command>
  )
}

/** The site a tab is on. Pressing it opens the field to go somewhere else. */
export function AddressButton({ tabId }: { tabId?: string }) {
  const {
    ask,
    download,
    getPage: readTab,
    select,
    startDownload,
  } = useBrowserContext()
  const page = tabId ? readTab(tabId) : undefined
  const query = page && getSearchQuery(page.address)
  const file = page && getFileName(page.address)
  const title = query ?? page?.title
  const host = page && !query && !file ? getHost(page.address) : null
  return (
    <div className="flex min-w-0 flex-1 items-center rounded-(--radius-control) bg-foreground/7 transition-colors duration-feedback hover:bg-foreground/10">
      <button
        type="button"
        aria-keyshortcuts="l"
        className="flex h-(--density-32) min-w-0 flex-1 items-center gap-(--density-gap-8) rounded-(--radius-control) ps-(--density-10) pe-(--density-8) text-start type-sm ring-ring outline-none focus-visible:ring-1 [&_svg]:size-(--density-icon-14) [&_svg]:shrink-0 [&_svg]:text-(--app-shell-frame-muted)"
        onClick={() => {
          if (tabId) select(tabId)
          ask(tabId ? "here" : "new tab")
        }}
      >
        {!page || query ? browserIcons.search : null}
        {page ? (
          <>
            {/* The page first: it's all a phone has to say where you are. */}
            <span className="max-w-full shrink-0 truncate font-medium">
              {title}
            </span>
            {host && host !== title && (
              <span className="min-w-0 truncate text-(--app-shell-frame-muted)">
                {host}
              </span>
            )}
          </>
        ) : (
          "Search or enter an address"
        )}
      </button>
      {page && file && (
        <BrowserIconButton
          label={`Download ${file}`}
          disabled={download?.status === "loading"}
          onClick={() => startDownload(page.address)}
        >
          {browserIcons.download}
        </BrowserIconButton>
      )}
    </div>
  )
}

/** Back, forward and reload, for one tab. */
export function PageSteps({ tabId }: { tabId?: string }) {
  const { refresh, step, tabs } = useBrowserContext()
  const tab = tabId ? tabs[tabId] : undefined
  return (
    <>
      <BrowserIconButton
        label="Back"
        disabled={!tab || tab.at === 0}
        onClick={() => tab && step(tab.id, -1)}
      >
        {browserIcons.back}
      </BrowserIconButton>
      <BrowserIconButton
        label="Forward"
        disabled={!tab || tab.at === tab.trail.length - 1}
        onClick={() => tab && step(tab.id, 1)}
      >
        {browserIcons.forward}
      </BrowserIconButton>
      <BrowserIconButton
        label="Reload"
        disabled={!tab}
        onClick={() => tab && refresh(tab.id)}
      >
        {browserIcons.reload}
      </BrowserIconButton>
    </>
  )
}
