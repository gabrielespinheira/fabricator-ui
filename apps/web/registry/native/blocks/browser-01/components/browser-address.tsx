import * as React from "react"
import { Pressable, View } from "react-native"

import {
  type AddressTarget,
  BrowserContext,
  useBrowserContext,
} from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import {
  type Destination,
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
  BrowserIcon,
  BrowserIconButton,
  useFocusOnMount,
} from "@/registry/native/blocks/browser-01/components/browser-controls"
import {
  browserIcons,
  getPageIcon,
} from "@/registry/native/blocks/browser-01/components/browser-icons"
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
} from "@/registry/native/ui/command"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Text, TextStyle } from "@/registry/native/ui/text"

const TITLES: Record<AddressTarget, string> = {
  here: "Go to",
  "new tab": "New tab",
  beside: "Open beside this page",
}

/** How many open tabs the field offers. */
const MAX_TABS = 6

/** The address field, open: an address, words to search for, or a tab. */
export function BrowserAddress() {
  const browser = useBrowserContext()
  const { setOpenMobile } = useSidebar()
  const { stopAsking, target } = browser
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
      <BrowserContext value={browser}>
        <AddressCommand target={last} onGone={() => setOpenMobile(false)} />
      </BrowserContext>
    </CommandDialog>
  )
}

function AddressCommand({
  target,
  onGone,
}: {
  target: AddressTarget
  onGone: () => void
}) {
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
  const current =
    target === "here" && activeTab
      ? getFullAddress(getPage(activeTab).address)
      : ""
  const [text, setText] = React.useState(current)
  const field = useFocusOnMount()
  const read = (value: string) => {
    // The address it opened with is there to be read or changed. Until it is,
    // it says nothing about what someone's looking for.
    const typed = value === current ? "" : value
    const found = state
      ? findTabs(state, typed, getHost)
          .filter(({ tab }) => !shownIds.includes(tab.id))
          // This space's come first.
          .sort(
            (a, b) =>
              Number(b.space.id === space?.id) -
              Number(a.space.id === space?.id)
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
    return { areTabsFirst, destination: readDestination(typed), found }
  }
  const { areTabsFirst, destination, found } = read(text)
  const finish = (run: () => void) => {
    run()
    stopAsking()
    onGone()
  }
  const go = (to: Destination) => finish(() => open(to, target))
  const goTo = ({ space: home, tab }: (typeof found)[number]) =>
    finish(() =>
      target === "beside" && home.id === space?.id
        ? showBeside(tab.id)
        : select(tab.id)
    )
  const goGroup = destination ? (
    <CommandGroup key="go">
      <CommandItem value="go" onSelect={() => go(destination)}>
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
  ) : null
  const tabGroup = found.length ? (
    <CommandGroup key="tabs" heading="Your tabs">
      {found.map((entry) => (
        <CommandItem
          key={entry.tab.id}
          value={entry.tab.id}
          onSelect={() => goTo(entry)}
        >
          <CommandItemIcon>{getPageIcon(getPage(entry.tab))}</CommandItemIcon>
          <CommandItemContent>
            <CommandItemTitle>{getTabName(entry.tab)}</CommandItemTitle>
            <CommandItemDescription>
              {entry.space.id === space?.id
                ? getHost(getPage(entry.tab).address)
                : entry.space.name}
            </CommandItemDescription>
          </CommandItemContent>
        </CommandItem>
      ))}
    </CommandGroup>
  ) : null
  return (
    <Command shouldFilter={false} className="h-auto bg-transparent">
      <CommandInput
        ref={field}
        selectTextOnFocus
        keyboardType="web-search"
        returnKeyType="go"
        value={text}
        onValueChange={setText}
        placeholder="Search or enter an address"
        // Go is the first of what's listed for the words as they are now, which
        // the list may not have caught up with.
        onSubmitEditing={({ nativeEvent }) => {
          const now = read(nativeEvent.text)
          const [first] = now.found
          if (now.areTabsFirst && first) goTo(first)
          else if (now.destination) go(now.destination)
          else finish(() => {})
        }}
      />
      {/* As tall with one result as with six: the field stays where it is while
          someone types in it. */}
      <CommandList className="h-[416px] shrink">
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
  const { isMobile } = useSidebar()
  const page = tabId ? readTab(tabId) : undefined
  const query = page && getSearchQuery(page.address)
  const file = page && getFileName(page.address)
  const title = query ?? page?.title
  const site = page && !query && !file ? getHost(page.address) : null
  const host = site === title ? null : site
  return (
    <View
      data-phone={isMobile}
      className="corner-curve h-(--density-36) min-w-0 flex-1 flex-row items-center rounded-(--radius-control) bg-foreground/7 data-[phone=true]:h-11"
    >
      <Pressable
        role="button"
        accessibilityLabel={
          page ? `Address: ${title}${host ? `, ${host}` : ""}` : undefined
        }
        className="min-w-0 flex-1 flex-row items-center gap-(--density-8) self-stretch ps-(--density-12) pe-(--density-8) active:opacity-70"
        onPress={() => {
          if (tabId) select(tabId)
          ask(tabId ? "here" : "new tab")
        }}
      >
        {!page || query ? (
          <TextStyle className="text-muted-foreground">
            <BrowserIcon>{browserIcons.search}</BrowserIcon>
          </TextStyle>
        ) : null}
        <Text numberOfLines={1} className="min-w-0 flex-1">
          {page ? (
            <>
              {/* The page first: it's all a phone has to say where you are. */}
              <Text weight="medium">{title}</Text>
              {host ? <Text tone="muted">{`  ${host}`}</Text> : null}
            </>
          ) : (
            "Search or enter an address"
          )}
        </Text>
      </Pressable>
      {page && file ? (
        <BrowserIconButton
          label={`Download ${file}`}
          disabled={download?.status === "loading"}
          onPress={() => startDownload(page.address)}
        >
          {browserIcons.download}
        </BrowserIconButton>
      ) : null}
    </View>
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
        onPress={() => tab && step(tab.id, -1)}
      >
        {browserIcons.back}
      </BrowserIconButton>
      <BrowserIconButton
        label="Forward"
        disabled={!tab || tab.at === tab.trail.length - 1}
        onPress={() => tab && step(tab.id, 1)}
      >
        {browserIcons.forward}
      </BrowserIconButton>
      <BrowserIconButton
        label="Reload"
        disabled={!tab}
        onPress={() => tab && refresh(tab.id)}
      >
        {browserIcons.reload}
      </BrowserIconButton>
    </>
  )
}
