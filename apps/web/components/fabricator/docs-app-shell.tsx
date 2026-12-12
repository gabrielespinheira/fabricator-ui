"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useQueryStates } from "nuqs"

import { APP_SHELL_NAV_ID } from "@/lib/component-explorer"
import { compositeRoot } from "@/lib/composite"
import { siteConfig } from "@/lib/config"
import {
  ADVANCED_REFERENCE_PATH,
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

export function DocsAppShell({
  pages,
  scope,
  tree,
  children,
}: {
  scope: DocsScope
  pages: ExplorerPage[]
  tree: typeof source.pageTree
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const composite = scope === "composite"
  const brand = composite ? "Composite" : "Fabricator UI"
  const isAppShellOverview = pathname === "/docs/components/app-shell"
  const isCompositeOverview = pathname === compositeRoot
  const searchParams = useSearchParams()
  const getHref = (href: string) =>
    searchParams.size ? `${href}?${searchParams}` : href
  const [urlOptions] = useQueryStates(explorerParsers)
  const options = getDocsExplorerOptions(urlOptions)
  const groups = React.useMemo(
    () =>
      getDocsExplorerGroups(pages, scope).map((group) => ({
        ...group,
        items: group.items.map((item) => ({
          ...item,
          icon: getDocsNavIcon(item.id),
          defaultOpen:
            (item.id === APP_SHELL_NAV_ID && isAppShellOverview) ||
            (item.id === "composite-primitives" && isCompositeOverview),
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
          const isAdvancedReference = href.startsWith(ADVANCED_REFERENCE_PATH)
          return (
            <Link
              href={getHref(href)}
              data-release={getReleaseBadgeFromLabel(item.badge)}
              prefetch={isAdvancedReference ? false : null}
              className={
                isAdvancedReference
                  ? "data-[sidebar=menu-sub-button]:ps-[calc(var(--density-20)+(var(--density-icon-16)+var(--density-8))*var(--sidebar-menu-depth,1))]"
                  : undefined
              }
            />
          )
        }}
        brand={
          <Link
            href={composite ? "/composite" : "/"}
            className="flex h-8 items-center rounded-lg px-2 text-lg font-semibold tracking-tight"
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
