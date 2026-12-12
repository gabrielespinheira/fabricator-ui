"use client"

import type * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import {
  compositeRoot,
  compositeSections,
  getCompositePath,
} from "@/lib/composite"
import { siteConfig } from "@/lib/config"
import type { DocsOverviewGroup } from "@/lib/docs-overview"
import { getDocsNavIcon } from "@/lib/explorer-icons"
import { ArrowRightIcon } from "@/lib/site-icons"
import { Icons } from "@/components/icons"
import { AppShellPageTitle } from "@/styles/base-fabricator/ui/app-shell"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"
import { SettingsCard } from "@/app/(view)/app-shell/_components/options-card"

type DocsOverviewProps = {
  groups: DocsOverviewGroup[]
  pageCount: number
  latestRelease?: { url: string; title: string }
}

/** The overview with links that keep the shell's layout choices in the URL. */
export function DocsOverviewWithSearch(props: DocsOverviewProps) {
  const searchParams = useSearchParams()
  return <DocsOverview {...props} search={searchParams.toString()} />
}

/** The top of /docs: what the library is, where its parts live, its look. */
export function DocsOverview({
  groups,
  pageCount,
  latestRelease,
  search,
}: DocsOverviewProps & {
  /** The current query string, kept on every link while browsing. */
  search: string
}) {
  const getHref = (href: string) => (search ? `${href}?${search}` : href)
  return (
    <div className="flex flex-col gap-10 pb-10">
      <header className="flex flex-col items-start gap-6">
        <div className="flex flex-col items-start gap-3">
          {latestRelease && (
            <Badge
              variant="secondary"
              render={<Link href={getHref(latestRelease.url)} />}
            >
              {latestRelease.title} is out
              <ArrowRightIcon />
            </Badge>
          )}
          <div className="flex flex-col gap-1">
            <AppShellPageTitle>Fabricator UI</AppShellPageTitle>
            <p className="max-w-2xl text-[15px] text-pretty text-muted-foreground">
              Accessible components for React, React Native and desktop. The CLI
              copies their source into your project, so every file is yours to
              read and change.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            nativeButton={false}
            render={<Link href={getHref("/docs/installation")} />}
          >
            Get started
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <a
                href={siteConfig.links.github}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <Icons.gitHub data-icon="inline-start" />
            GitHub
          </Button>
        </div>
      </header>
      <section
        aria-labelledby="docs-overview-components"
        className="flex flex-col gap-4"
      >
        <SectionHeading id="docs-overview-components" title="Components">
          {pageCount} pages in {groups.length} groups, each for the web and
          React Native.
        </SectionHeading>
        <ReferenceCards groups={groups} search={search} />
      </section>
      <section
        aria-labelledby="docs-overview-look"
        className="flex flex-col gap-4"
      >
        <SectionHeading id="docs-overview-look" title="Make it yours">
          Change the look and every page follows. The command sets up a project
          with the same choices.
        </SectionHeading>
        <SettingsCard />
      </section>
    </div>
  )
}

function SectionHeading({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2 id={id} className="text-base font-semibold tracking-tight">
        {title}
      </h2>
      <p className="text-[14px] text-pretty text-muted-foreground">
        {children}
      </p>
    </div>
  )
}

const compositeDescriptions = {
  primitives: "Lay out surfaces, style text and group controls.",
  traits: "Add motion, scrolling or drag and drop to an element.",
  examples: "Build a drawer, carousel or board from the same parts.",
}

export function CompositeOverview() {
  const groups = compositeSections.map(({ id, label, items }) => ({
    id: "composite-" + id,
    label,
    count: String(items.length),
    href:
      id === "examples"
        ? compositeRoot + "/examples"
        : getCompositePath(items[0]),
    description: compositeDescriptions[id],
  }))
  return <ReferenceCards groups={groups} />
}

function ReferenceCards({
  groups,
  search,
}: {
  groups: DocsOverviewGroup[]
  search?: string
}) {
  return (
    <div className="@container">
      <div className="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
        {groups.map((group) => {
          const GroupIcon = getDocsNavIcon(group.id)
          return (
            <Item
              key={group.id}
              className="items-start rounded-xl bg-card shadow-surface-2"
              render={
                <Link href={search ? group.href + "?" + search : group.href} />
              }
            >
              {GroupIcon && (
                <ItemMedia variant="icon">
                  <GroupIcon />
                </ItemMedia>
              )}
              <ItemContent>
                <ItemTitle>
                  {group.label}
                  <span className="font-normal text-muted-foreground tabular-nums">
                    {group.count}
                  </span>
                </ItemTitle>
                <ItemDescription className="line-clamp-none">
                  {group.description}
                </ItemDescription>
              </ItemContent>
            </Item>
          )
        })}
      </div>
    </div>
  )
}
