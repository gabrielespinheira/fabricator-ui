"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRightIcon,
  CircleDashedIcon,
  CornerDownLeftIcon,
  FileTextIcon,
  SquareDashedIcon,
} from "@fabricator-ui/icons"
import { CLI_PACKAGE } from "@fabricator-ui/setup"
import { useDocsSearch } from "fumadocs-core/search/client"

import { compositeRoot } from "@/lib/composite"
import type { DocsScope } from "@/lib/docs-scope"
import { trackEvent } from "@/lib/events"
import { showMcpDocs } from "@/lib/flags"
import { getPagesFromFolder } from "@/lib/page-tree"
import { SearchIcon } from "@/lib/site-icons"
import { type source } from "@/lib/source"
import { useConfig } from "@/hooks/use-config"
import { copyToClipboardWithMeta } from "@/components/copy-button"
import { useShortcutLabel } from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandShortcut,
} from "@/styles/base-fabricator/ui/command"
import { Kbd, KbdGroup } from "@/styles/base-fabricator/ui/kbd"
import { Separator } from "@/styles/base-fabricator/ui/separator"
import {
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/styles/base-fabricator/ui/sidebar"

type Block = { name: string; description: string; categories: string[] }

/** What the highlighted item does: drives the footer hints and ⌘C. */
type ItemAction = {
  kind: "page" | "component" | "block"
  copy?: string
}

const PAGE_ACTION: ItemAction = { kind: "page" }

const ACTION_LABELS: Record<ItemAction["kind"], string> = {
  page: "Go to page",
  component: "Go to page",
  block: "Open block",
}

export function CommandMenu({
  tree,
  blocks,
  navItems,
  trigger = "default",
  scope,
}: {
  scope?: DocsScope
  tree: typeof source.pageTree
  blocks?: Block[]
  navItems?: { href: string; label: string }[]
  /**
   * icon: the site header button. sidebar: the docs sidebar's row, built
   * from Sidebar parts.
   */
  trigger?: "default" | "sidebar" | "icon"
}) {
  const router = useRouter()
  const [config] = useConfig()
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const shortcutLabel = useShortcutLabel({ keys: "mod+k" })
  const [inputValue, setInputValue] = React.useState("")
  const [renderDelayedGroups, setRenderDelayedGroups] = React.useState(false)
  const [highlighted, setHighlighted] = React.useState("")

  const { search, setSearch, query } = useDocsSearch({
    type: "fetch",
    tag: scope,
  })
  const runner = getRunner(config.packageManager || "bun")

  // Track search queries with debouncing to avoid excessive tracking.
  const searchTimeoutRef = React.useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined)
  const lastTrackedQueryRef = React.useRef<string>("")

  const trackSearchQuery = React.useCallback((query: string) => {
    const trimmedQuery = query.trim()

    // Only track if the query is different from the last tracked query and has content.
    if (trimmedQuery && trimmedQuery !== lastTrackedQueryRef.current) {
      lastTrackedQueryRef.current = trimmedQuery
      trackEvent({
        name: "search_query",
        properties: {
          query: trimmedQuery,
          query_length: trimmedQuery.length,
        },
      })
    }
  }, [])

  const handleSearchChange = React.useCallback(
    (value: string) => {
      // Clear existing timeout.
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }

      // Set new timeout to debounce both search and tracking.
      searchTimeoutRef.current = setTimeout(() => {
        React.startTransition(() => {
          setSearch(value)
          trackSearchQuery(value)
        })
      }, 500)
    },
    [setSearch, trackSearchQuery]
  )

  // Render the long groups one frame after opening, so the dialog opens fast.
  React.useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => setRenderDelayedGroups(true))
    return () => cancelAnimationFrame(frame)
  }, [open])

  // Cleanup timeout on unmount.
  React.useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [])

  const commandFilter = React.useCallback(
    (value: string, searchValue: string, keywords?: string[]) => {
      const extendValue = value + " " + (keywords?.join(" ") || "")
      if (extendValue.toLowerCase().includes(searchValue.toLowerCase())) {
        return 1
      }
      return 0
    },
    []
  )

  const pageGroups = React.useMemo(
    () =>
      tree.children.flatMap((group) => {
        if (group.type !== "folder") {
          return []
        }

        const pages = getPagesFromFolder(group).filter(
          (item) => showMcpDocs || !item.url.includes("/mcp")
        )

        return pages.length > 0 ? [{ group, pages }] : []
      }),
    [tree.children]
  )

  // cmdk reports the highlighted item by its value; this maps each value to
  // what Enter and ⌘C do for it. Search results fall back to "page".
  const actions = React.useMemo(() => {
    const map = new Map<string, ItemAction>()

    navItems?.forEach((item) => {
      map.set(navValue(item.label), { kind: "page" })
    })
    pageGroups.forEach(({ group, pages }) => {
      pages.forEach((item) => {
        map.set(
          pageValue(group.name, item.name),
          isComponentPage(item.url)
            ? {
                kind: "component",
                copy: `${runner} ${CLI_PACKAGE} add ${item.url.split("/").pop()}`,
              }
            : { kind: "page" }
        )
      })
    })
    blocks?.forEach((block) => {
      map.set(block.name, {
        kind: "block",
        copy: `${runner} ${CLI_PACKAGE} add ${block.name}`,
      })
    })

    return map
  }, [navItems, pageGroups, blocks, runner])

  const action = actions.get(highlighted) ?? PAGE_ACTION

  const runCommand = React.useCallback((command: () => unknown) => {
    setOpen(false)
    command()
  }, [])

  const navItemsSection = React.useMemo(() => {
    if (!navItems || navItems.length === 0) {
      return null
    }

    return (
      <CommandGroup heading="Pages">
        {navItems.map((item) => (
          <CommandItem
            key={item.href}
            value={navValue(item.label)}
            keywords={["nav", "navigation", item.label.toLowerCase()]}
            onSelect={() => {
              runCommand(() => router.push(item.href))
            }}
          >
            <ArrowRightIcon />
            {item.label}
          </CommandItem>
        ))}
      </CommandGroup>
    )
  }, [navItems, runCommand, router])

  const pageGroupsSection = React.useMemo(() => {
    return pageGroups.map(({ group, pages }) => (
      <CommandGroup key={group.$id} heading={group.name}>
        {pages.map((item) => {
          const isComponent = isComponentPage(item.url)

          return (
            <CommandItem
              key={item.url}
              value={pageValue(group.name, item.name)}
              keywords={isComponent ? ["component"] : undefined}
              onSelect={() => {
                runCommand(() => router.push(item.url))
              }}
            >
              {isComponent ? <CircleDashedIcon /> : <ArrowRightIcon />}
              {item.name}
            </CommandItem>
          )
        })}
      </CommandGroup>
    ))
  }, [pageGroups, runCommand, router])

  const blocksSection = React.useMemo(() => {
    if (!blocks || blocks.length === 0) {
      return null
    }

    return (
      <CommandGroup heading="Blocks">
        {blocks.map((block) => (
          <CommandItem
            key={block.name}
            value={block.name}
            keywords={[
              "block",
              block.name,
              block.description,
              ...block.categories,
            ]}
            onSelect={() => {
              runCommand(() => router.push(`/blocks/${block.name}`))
            }}
          >
            <SquareDashedIcon />
            <span className="truncate">{block.description}</span>
            <CommandShortcut className="font-mono">
              {block.name}
            </CommandShortcut>
          </CommandItem>
        ))}
      </CommandGroup>
    )
  }, [blocks, runCommand, router])

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/") {
        if (e.defaultPrevented || e.repeat) return
        if (
          (!open || e.key === "/") &&
          ((e.target instanceof HTMLElement && e.target.isContentEditable) ||
            e.target instanceof HTMLInputElement ||
            e.target instanceof HTMLTextAreaElement ||
            e.target instanceof HTMLSelectElement)
        ) {
          return
        }

        // Pages mount one menu per breakpoint; only the visible one opens.
        if (!open && !triggerRef.current?.checkVisibility()) {
          return
        }

        e.preventDefault()
        setOpen(!open)
      }

      // ⌘C copies the highlighted item's payload, unless the reader is
      // copying selected text.
      if (
        open &&
        action.copy &&
        e.key === "c" &&
        (e.metaKey || e.ctrlKey) &&
        !window.getSelection()?.toString()
      ) {
        e.preventDefault()
        const payload = action.copy
        runCommand(() =>
          copyToClipboardWithMeta(payload, {
            name: "copy_npm_command",
            properties: {
              command: payload,
              pm: config.packageManager || "bun",
            },
          })
        )
      }
    }

    // Let the page claim ⌘K first when closed. While open, capture Ctrl+K
    // before cmdk interprets it as moving to the previous result.
    window.addEventListener("keydown", down, { capture: open })
    return () => window.removeEventListener("keydown", down, { capture: open })
  }, [open, action, runCommand, config.packageManager])

  return (
    <>
      {trigger === "icon" ? (
        <Button
          variant="ghost"
          size="icon"
          ref={triggerRef}
          aria-label="Search documentation"
          title="Search documentation (⌘K / Ctrl+K)"
          onClick={() => setOpen(true)}
        >
          <SearchIcon />
        </Button>
      ) : trigger === "default" ? (
        <Button
          variant="outline"
          className="w-full justify-start text-muted-foreground md:w-48 lg:w-40 xl:w-64"
          ref={triggerRef}
          onClick={() => setOpen(true)}
        >
          <span className="hidden xl:inline-flex">Search documentation...</span>
          <span className="inline-flex xl:hidden">Search...</span>
        </Button>
      ) : (
        // A Sidebar row, so it follows the rows below it: height, density,
        // type, hover, focus and the icon rail's tooltip.
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              ref={triggerRef}
              data-trigger={trigger}
              icon={SearchIcon}
              tooltip="Search"
              onClick={() => setOpen(true)}
            >
              <span>Search</span>
            </SidebarMenuButton>
            {shortcutLabel && (
              <SidebarMenuBadge>
                <Kbd>{shortcutLabel}</Kbd>
              </SidebarMenuBadge>
            )}
          </SidebarMenuItem>
        </SidebarMenu>
      )}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          // Keep the current results in place until the fade finishes.
          if (isOpen) return
          clearTimeout(searchTimeoutRef.current)
          setInputValue("")
          setSearch("")
          setHighlighted("")
          setRenderDelayedGroups(false)
        }}
        title="Search documentation"
        description="Search pages, components, blocks, styles and colours."
        className="sm:max-w-xl"
      >
        <Command
          filter={commandFilter}
          value={highlighted}
          onValueChange={setHighlighted}
          loading={query.isLoading}
        >
          <CommandInput
            placeholder={
              scope === "composite"
                ? "Search Composite..."
                : "Search documentation..."
            }
            value={inputValue}
            onValueChange={(value) => {
              setInputValue(value)
              handleSearchChange(value)
            }}
          />
          <CommandList className="[&>[cmdk-list-sizer]]:min-h-80">
            <CommandEmpty description="Try a component name, such as Button or Dialog.">
              No results found
            </CommandEmpty>
            {navItemsSection}
            {renderDelayedGroups ? (
              <>
                {pageGroupsSection}
                {blocksSection}
                <SearchResults
                  setOpen={setOpen}
                  query={query}
                  search={search}
                />
              </>
            ) : null}
            <CommandLoading rows={2} />
          </CommandList>
          <CommandFooter hints={false} className="gap-3">
            <div className="flex items-center gap-2">
              <Kbd>
                <CornerDownLeftIcon />
              </Kbd>
              {ACTION_LABELS[action.kind]}
            </div>
            {action.copy && (
              <>
                <Separator
                  orientation="vertical"
                  className="h-4 data-vertical:self-center"
                />
                <div className="flex min-w-0 items-center gap-2">
                  <KbdGroup>
                    <Kbd>⌘</Kbd>
                    <Kbd>C</Kbd>
                  </KbdGroup>
                  <span className="truncate">{action.copy}</span>
                </div>
              </>
            )}
          </CommandFooter>
        </Command>
      </CommandDialog>
    </>
  )
}

type Query = Awaited<ReturnType<typeof useDocsSearch>>["query"]

function SearchResults({
  setOpen,
  query,
  search,
}: {
  setOpen: (open: boolean) => void
  query: Query
  search: string
}) {
  const router = useRouter()

  const uniqueResults = React.useMemo(() => {
    if (!query.data || !Array.isArray(query.data)) {
      return []
    }

    return query.data.filter(
      (item, index, self) =>
        !(
          item.type === "text" &&
          stripMarks(item.content).trim().split(/\s+/).length <= 1
        ) &&
        index ===
          self.findIndex(
            (t) =>
              t.content === item.content &&
              t.url.split("#")[0] === item.url.split("#")[0]
          )
    )
  }, [query.data])

  if (!search.trim()) {
    return null
  }

  if (!query.data || query.data === "empty") {
    return null
  }

  if (query.data && uniqueResults.length === 0) {
    return null
  }

  return (
    <CommandGroup heading="Search Results">
      {uniqueResults.map((item) => {
        const text = stripMarks(item.content)

        return (
          <CommandItem
            key={item.id}
            data-type={item.type}
            onSelect={() => {
              router.push(item.url)
              setOpen(false)
            }}
            keywords={[text]}
            value={`${text} ${item.type} ${item.url}`}
          >
            <FileTextIcon />
            <span className="line-clamp-1">
              <Highlighted content={item.content} />
              {item.type === "page" &&
                item.url.startsWith(compositeRoot + "/") && (
                  <span className="text-muted-foreground"> · Composite</span>
                )}
              {item.type === "page" && isComponentPage(item.url) && (
                <span className="text-muted-foreground"> · Components</span>
              )}
            </span>
          </CommandItem>
        )
      })}
    </CommandGroup>
  )
}

// Fumadocs marks query matches in `content` with <mark> tags.
function Highlighted({ content }: { content: string }) {
  return content.split(/(<mark>.*?<\/mark>)/g).map((part, index) =>
    part.startsWith("<mark>") ? (
      <mark key={index} className="bg-transparent text-foreground">
        {stripMarks(part)}
      </mark>
    ) : (
      part
    )
  )
}

function stripMarks(content: string) {
  return content.replace(/<\/?mark>/g, "")
}

function navValue(label: string) {
  return `Navigation ${label}`
}

function nodeText(node: React.ReactNode) {
  return typeof node === "string" || typeof node === "number"
    ? String(node)
    : ""
}

function pageValue(group: React.ReactNode, name: React.ReactNode) {
  const label = nodeText(name)
  return label ? `${nodeText(group)} ${label}` : ""
}

function isComponentPage(url: string) {
  return url.includes("/components/")
}

function getRunner(packageManager: string) {
  switch (packageManager) {
    case "pnpm":
      return "pnpm dlx"
    case "yarn":
      return "yarn dlx"
    case "bun":
      return "bunx --bun"
    default:
      return "npx"
  }
}
