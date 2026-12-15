"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { createLoader } from "nuqs"

import { compositeRoot } from "@/lib/composite"
import { siteConfig } from "@/lib/config"
import {
  ADVANCED_REFERENCE_PATH,
  APP_SHELL_REFERENCE_PATH,
  getDocsExplorerGroups,
  type ExplorerPage,
} from "@/lib/docs-explorer"
import { countComponentPages } from "@/lib/docs-overview"
import type { DocsScope } from "@/lib/docs-scope"
import { isWideDocsPage } from "@/lib/docs-wide-pages"
import { getDocsNavIcon } from "@/lib/explorer-icons"
import { getReleaseBadgeFromLabel } from "@/lib/release-badges"
import type { source } from "@/lib/source"
import { CommandMenu } from "@/components/command-menu"
import { SiteSettingsMenu } from "@/components/fabricator/site-settings"
import { AppShellContent } from "@/styles/base-fabricator/ui/app-shell"
import { OptionShell } from "@/app/(view)/app-shell/_components/option-shell"
import {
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
  scope = "docs",
  tree,
  children,
}: {
  scope?: DocsScope
  pages: ExplorerPage[]
  tree: typeof source.pageTree
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const composite = scope === "composite"
  const brand = composite ? "Composite" : "Fabricator UI"
  const isAppShellOverview = pathname === "/docs/components/app-shell"
  const isCompositeOverview = pathname === compositeRoot
  const [search, setSearch] = React.useState("")
  const getHref = (href: string) => (search ? `${href}?${search}` : href)
  const options = getDocsExplorerOptions(loadExplorerOptions(search))
  const groups = React.useMemo(
    () =>
      getDocsExplorerGroups(pages, scope).map((group) => ({
        ...group,
        items: group.items.map((item) => ({
          ...item,
          icon: getDocsNavIcon(item.id),
          defaultOpen:
            (isAppShellOverview &&
              item.href === "/docs/components/app-shell") ||
            (isCompositeOverview && item.id === "composite-primitives"),
        })),
      })),
    [pages, scope, isAppShellOverview, isCompositeOverview]
  )
  const componentPageCount = countComponentPages(
    groups.find((group) => group.id === "components")?.items ?? []
  )
  const title =
    pathname === "/docs" || isCompositeOverview
      ? "Overview"
      : (pages.find((page) => page.url === pathname)?.title ?? "Documentation")
  return (
    <div data-slot="docs-shell" className="w-full">
      <React.Suspense fallback={null}>
        <DocsSearchReader onChange={setSearch} />
      </React.Suspense>
      <OptionShell
        options={options}
        storageKey={composite ? "composite-explorer" : "docs-explorer"}
        groups={groups}
        navLabel={composite ? "Composite documentation" : "Documentation"}
        sidebarTools={
          <CommandMenu
            tree={tree}
            scope={scope}
            navItems={
              composite
                ? [
                    { href: "/composite", label: "Playground" },
                    { href: "/docs", label: "Fabricator UI docs" },
                  ]
                : siteConfig.navItems
            }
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
                  ? "data-[sidebar=menu-sub-button]:ps-[calc(var(--density-20)+(var(--density-icon-16)+var(--density-8))*var(--sidebar-menu-depth,1))]"
                  : undefined
              }
            />
          )
        }}
        brand={
          <Link
            href={composite ? "/composite" : "/"}
            className="flex h-8 items-center rounded-lg px-2 text-lg font-semibold tracking-tight group-data-[collapsible=icon]:hidden"
          >
            {brand}
          </Link>
        }
        rootCrumb={brand}
        crumbs={[{ label: title }]}
        pageTitle={title}
        tabStrip={null}
        panelId="details"
        panelLabel="Details"
        panel={null}
        status={
          <>
            {composite ? (
              <>
                <span>
                  <Link className="hover:text-foreground" href="/composite">
                    Playground
                  </Link>
                </span>
                <span>
                  <Link className="hover:text-foreground" href="/docs">
                    Fabricator UI docs
                  </Link>
                </span>
              </>
            ) : (
              <>
                <span>Website · Documentation</span>
                <span>{componentPageCount} component pages</span>
              </>
            )}
            <div className="ms-auto">
              <SiteSettingsMenu size="icon-sm" />
            </div>
          </>
        }
      >
        <AppShellContent
          size={isWideDocsPage(pathname) ? "lg" : options.contentSize}
        >
          {children}
        </AppShellContent>
      </OptionShell>
    </div>
  )
}
