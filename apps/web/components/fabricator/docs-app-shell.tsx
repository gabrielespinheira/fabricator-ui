"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { createLoader } from "nuqs"

import { siteConfig } from "@/lib/config"
import {
  ADVANCED_REFERENCE_PATH,
  APP_SHELL_REFERENCE_PATH,
  type ExplorerPage,
  getDocsExplorerGroups,
} from "@/lib/docs-explorer"
import { countComponentPages } from "@/lib/docs-overview"
import { isWideDocsPage } from "@/lib/docs-wide-pages"
import { getDocsNavIcon } from "@/lib/explorer-icons"
import { getReleaseBadgeFromLabel } from "@/lib/release-badges"
import type { source } from "@/lib/source"
import { CommandMenu } from "@/components/command-menu"
import { Icons } from "@/components/icons"
import { AppShellContent } from "@/styles/base-fabricator/ui/app-shell"
import { OptionShell } from "@/app/(view)/app-shell/_components/option-shell"
import {
  DOCS_EXPLORER_PARTS,
  explorerParsers,
  getDocsExplorerOptions,
} from "@/app/(view)/desktop/_lib/explorer-options"

const loadExplorerOptions = createLoader(explorerParsers)

// Static pages can render the full shell while Next resolves the query string.
function DocsSearchReader({
  onChange,
}: {
  onChange: (search: string) => void
}) {
  const search = useSearchParams().toString()
  React.useEffect(() => onChange(search), [onChange, search])
  return null
}

export function DocsAppShell({
  pages,
  tree,
  children,
}: {
  pages: ExplorerPage[]
  tree: typeof source.pageTree
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const isAppShellOverview = pathname === "/docs/components/app-shell"
  const [search, setSearch] = React.useState("")
  const getHref = (href: string) => (search ? `${href}?${search}` : href)
  const options = getDocsExplorerOptions(loadExplorerOptions(search))
  const groups = React.useMemo(
    () =>
      getDocsExplorerGroups(pages).map((group) => ({
        ...group,
        items: group.items.map((item) => ({
          ...item,
          icon: getDocsNavIcon(item.id),
          defaultOpen:
            isAppShellOverview && item.href === "/docs/components/app-shell",
        })),
      })),
    [pages, isAppShellOverview]
  )
  const componentPageCount = countComponentPages(
    groups.find((group) => group.id === "components")?.items ?? []
  )
  const isOverview = pathname === "/docs"
  const title = isOverview
    ? "Overview"
    : (pages.find((page) => page.url === pathname)?.title ?? "Documentation")
  return (
    <div data-slot="docs-shell" className="w-full">
      <React.Suspense fallback={null}>
        <DocsSearchReader onChange={setSearch} />
      </React.Suspense>
      <OptionShell
        options={options}
        parts={DOCS_EXPLORER_PARTS}
        storageKey="docs-explorer"
        groups={groups}
        navLabel="Documentation"
        sidebarTools={
          <CommandMenu
            tree={tree}
            navItems={siteConfig.navItems}
            trigger="sidebar"
          />
        }
        pathname={pathname}
        renderLink={(item) => {
          const href = item.href ?? "/docs"
          const isNested =
            href.startsWith(ADVANCED_REFERENCE_PATH) ||
            href === "/docs/components/record-view"
          return (
            <Link
              href={getHref(href)}
              data-release={getReleaseBadgeFromLabel(item.badge)}
              prefetch={
                isNested || href.startsWith(APP_SHELL_REFERENCE_PATH)
                  ? false
                  : null
              }
              className={
                isNested
                  ? "data-[sidebar=menu-sub-button]:ps-[calc(var(--density-20)+(var(--density-icon-18)+var(--density-8))*var(--sidebar-menu-depth,1))]"
                  : undefined
              }
            />
          )
        }}
        brand={
          <Link
            href="/"
            className="flex h-8 items-center gap-(--density-8) rounded-lg px-(--density-8) text-lg font-semibold tracking-tight whitespace-nowrap transition-[padding] duration-feedback outline-none group-data-[collapsible=icon]:w-(--density-32) group-data-[collapsible=icon]:px-[calc((var(--density-32)-var(--density-icon-20))/2)] focus-visible:ring-1 focus-visible:ring-focus-ring"
          >
            <Icons.logo className="size-(--density-icon-20) shrink-0" />
            <span className="group-data-[collapsible=icon]:sr-only">
              Fabricator UI
            </span>
          </Link>
        }
        pageTitle={title}
        tabStrip={null}
        panelId="details"
        panelLabel="Details"
        panel={null}
        status={
          <>
            <span>Website · Documentation</span>
            <span>{componentPageCount} component pages</span>
          </>
        }
      >
        <AppShellContent
          size={isOverview || isWideDocsPage(pathname) ? "lg" : "md"}
        >
          {children}
        </AppShellContent>
      </OptionShell>
    </div>
  )
}
