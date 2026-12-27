"use client"

import type * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  AstroIcon,
  ElectronIcon,
  ExpoIcon,
  LaravelIcon,
  NextJsIcon,
  ReactIcon,
  TanstackIcon,
  TauriIcon,
  ViteIcon,
} from "@fabricator-ui/icons/brands"

import type { DocsOverviewGroup } from "@/lib/docs-overview"
import {
  ArrowRightIcon,
  PaletteIcon,
  PlugIcon,
  ShapesIcon,
  SmartphoneIcon,
  TerminalIcon,
  WandSparklesIcon,
} from "@/lib/site-icons"
import {
  BlocksPreview,
  GROUP_PREVIEWS,
} from "@/components/fabricator/docs-home/group-previews"
import { LookStage } from "@/components/fabricator/docs-home/look-stage"
import { LookBar } from "@/components/fabricator/look/look-bar"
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
import { CopyCommand } from "@/app/(app)/blocks/_components/copy-command"

const FRAMEWORKS = [
  { name: "Next.js", icon: NextJsIcon, href: "/docs/installation/next" },
  { name: "Vite", icon: ViteIcon, href: "/docs/installation/vite" },
  {
    name: "TanStack Start",
    icon: TanstackIcon,
    href: "/docs/installation/tanstack",
  },
  {
    name: "React Router",
    icon: ReactIcon,
    href: "/docs/installation/react-router",
  },
  { name: "Astro", icon: AstroIcon, href: "/docs/installation/astro" },
  { name: "Laravel", icon: LaravelIcon, href: "/docs/installation/laravel" },
  { name: "Expo", icon: ExpoIcon, href: "/docs/installation/react-native" },
  {
    name: "Electron",
    icon: ElectronIcon,
    href: "/docs/installation/install-methods",
  },
  {
    name: "Tauri",
    icon: TauriIcon,
    href: "/docs/installation/install-methods",
  },
]

const GUIDES = [
  {
    title: "Theme",
    description: "Set colour, shape, density, motion and fonts in one file.",
    icon: PaletteIcon,
    href: "/docs/foundations/theme",
  },
  {
    title: "React Native",
    description: "Use the same names, props and look on iOS and Android.",
    icon: SmartphoneIcon,
    href: "/docs/installation/react-native",
  },
  {
    title: "Icons",
    description: "Outline, Fill and Duotone, animated on the web.",
    icon: ShapesIcon,
    href: "/docs/icons",
  },
  {
    title: "CLI",
    description: "Create a project, add components and keep them updated.",
    icon: TerminalIcon,
    href: "/docs/cli",
  },
  {
    title: "Agent skill",
    description: "Teach your coding agent to design with the library.",
    icon: WandSparklesIcon,
    href: "/docs/skills",
  },
  {
    title: "MCP server",
    description: "Let an agent browse the registry and install from it.",
    icon: PlugIcon,
    href: "/docs/mcp",
  },
]

type DocsOverviewProps = {
  groups: DocsOverviewGroup[]
  pageCount: number
  blockCount: number
  latestRelease?: { url: string; title: string }
}

/** The overview with links that keep the shell's layout choices in the URL. */
export function DocsOverviewWithSearch(props: DocsOverviewProps) {
  const searchParams = useSearchParams()
  return <DocsOverview {...props} search={searchParams.toString()} />
}

/**
 * The top of /docs: how to start, the site's look on live components, and
 * where everything is. The introduction follows it.
 */
export function DocsOverview({
  groups,
  pageCount,
  blockCount,
  latestRelease,
  search,
}: DocsOverviewProps & {
  /** The current query string, kept on every docs link while browsing. */
  search: string
}) {
  const getHref = (href: string) => (search ? `${href}?${search}` : href)
  return (
    <div className="@container pb-16">
      <div className="flex flex-col gap-14">
        <header className="grid items-center gap-8 pt-2 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] @4xl:gap-14 @4xl:pt-6">
          <div className="flex min-w-0 flex-col items-start gap-6">
            <div className="flex flex-col items-start gap-4">
              {latestRelease && (
                <Badge
                  variant="secondary"
                  render={<Link href={getHref(latestRelease.url)} />}
                >
                  {latestRelease.title} is out
                  <ArrowRightIcon />
                </Badge>
              )}
              <AppShellPageTitle className="text-[34px] leading-[1.1] tracking-[calc(var(--font-tracking,1)*-0.022em)] text-balance @lg:text-[44px]">
                Build with Fabricator UI
              </AppShellPageTitle>
              <p className="max-w-[34rem] text-base/relaxed text-pretty text-muted-foreground">
                Accessible components for React, React Native and desktop.
                Install them as one package themed by one file, or copy their
                source into your project.
              </p>
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <Button
                nativeButton={false}
                render={<Link href={getHref("/docs/installation")} />}
              >
                Get started
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
              <CopyCommand args="create my-app" />
            </div>
          </div>
          <nav aria-label="Install guides">
            <ul className="grid grid-cols-3 gap-2">
              {FRAMEWORKS.map(({ name, icon: Icon, href }) => (
                <li key={name}>
                  <Link
                    href={getHref(href)}
                    className="flex h-20 flex-col items-center justify-center gap-2 rounded-xl bg-card text-[13px] font-medium shadow-surface-2 transition-colors duration-feedback ease-feedback outline-none hover:bg-surface-4 focus-visible:ring-2 focus-visible:ring-focus-ring [&_svg]:size-6"
                  >
                    <Icon color="brand" aria-hidden="true" />
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        <section
          aria-labelledby="docs-overview-look"
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-4 @4xl:flex-row @4xl:items-end @4xl:justify-between @4xl:gap-10">
            <SectionHeading id="docs-overview-look" title="Make it yours">
              Change the look here and the whole site follows.
            </SectionHeading>
            <LookBar className="@4xl:w-[34rem] @4xl:shrink-0" />
          </div>
          <LookStage />
        </section>

        <section
          aria-labelledby="docs-overview-components"
          className="flex flex-col gap-5"
        >
          <SectionHeading id="docs-overview-components" title="Components">
            {pageCount} components in {groups.length} groups, and {blockCount}{" "}
            whole screens built from them.
          </SectionHeading>
          <ul className="grid grid-cols-2 gap-3 @lg:gap-4 @4xl:grid-cols-4">
            {groups.map(({ id, group, label, href, description, count }) => {
              const Preview = GROUP_PREVIEWS[group]
              return (
                <PreviewTile
                  key={id}
                  label={label}
                  count={count}
                  description={description}
                  href={getHref(href)}
                >
                  <div className="flex w-full max-w-54 justify-center">
                    <Preview />
                  </div>
                </PreviewTile>
              )
            })}
            <PreviewTile
              label="Blocks"
              count={`${blockCount} screens`}
              description="Dashboards, inboxes, calendars, settings and sign in."
              href="/blocks"
            >
              <BlocksPreview />
            </PreviewTile>
          </ul>
        </section>

        <section
          aria-labelledby="docs-overview-guides"
          className="flex flex-col gap-5"
        >
          <SectionHeading id="docs-overview-guides" title="Guides">
            The pages most projects need after the first install.
          </SectionHeading>
          <ul className="grid gap-x-4 gap-y-2 @lg:grid-cols-2 @4xl:grid-cols-3">
            {GUIDES.map(({ title, description, icon: Icon, href }) => (
              <li key={title}>
                <Item
                  className="-mx-3 w-auto items-start"
                  render={<Link href={getHref(href)} />}
                >
                  <ItemMedia variant="icon">
                    <Icon />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{title}</ItemTitle>
                    <ItemDescription>{description}</ItemDescription>
                  </ItemContent>
                </Item>
              </li>
            ))}
          </ul>
        </section>
      </div>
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
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="text-[15px] text-pretty text-muted-foreground">
        {children}
      </p>
    </div>
  )
}

/**
 * A place to go with a picture of what is there. The picture is real
 * components, so it follows the look; it stays out of the tab order and the
 * accessibility tree, and the title's link covers the tile.
 */
function PreviewTile({
  label,
  count,
  description,
  href,
  children,
}: {
  label: string
  count: string
  description: string
  href: string
  children: React.ReactNode
}) {
  return (
    <li className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl bg-card shadow-surface-2 transition-colors duration-feedback ease-feedback hover:bg-surface-4 focus-within:has-focus-visible:ring-2 focus-within:has-focus-visible:ring-focus-ring">
      <div
        aria-hidden="true"
        inert
        className="relative flex h-40 items-center justify-center overflow-hidden px-3 @lg:h-44"
      >
        {children}
      </div>
      <div className="flex flex-col gap-1 p-3 @lg:p-4 @lg:pt-2">
        <div className="flex flex-col @lg:flex-row @lg:items-baseline @lg:justify-between @lg:gap-2">
          <h3 className="text-[15px] font-medium">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0"
            >
              {label}
            </Link>
          </h3>
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {count}
          </span>
        </div>
        <p className="hidden text-[13px] leading-normal text-pretty text-muted-foreground @lg:block">
          {description}
        </p>
      </div>
    </li>
  )
}
