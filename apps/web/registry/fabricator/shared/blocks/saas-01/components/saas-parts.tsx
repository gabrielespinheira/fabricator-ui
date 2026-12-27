"use client"

import * as React from "react"
import { cn } from "cn"

import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  useIsAppLoading,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  type PersonId,
  type SaasLink,
  type SaasStatus,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
} from "@/registry/bases/__base__/lib/fluid-hover"
import {
  AppShellHeader,
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Avatar, AvatarFallback } from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Item,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "@/registry/bases/__base__/ui/item"
import {
  SidebarContent,
  SubSidebar,
  SubSidebarHeader,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

// The pieces every app in the block shares.

const TONES: Record<SaasStatus["tone"], string> = {
  done: "text-success-text",
  waiting: "text-warning-text",
  active: "text-info-text",
  idle: "text-muted-foreground",
}

/** Where a record stands: an icon and a word, so colour never says it alone. */
export function SaasStatusLabel({
  status,
  className,
}: {
  status: SaasStatus
  className?: string
}) {
  return (
    <span
      data-slot="saas-status"
      className={cn(
        "inline-flex min-w-0 items-center gap-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) [&_svg]:size-(--density-icon-14) [&_svg]:shrink-0",
        TONES[status.tone],
        className
      )}
    >
      {saasIcons[status.tone]}
      <span className="truncate">{status.label}</span>
    </span>
  )
}

export function PersonAvatar({
  id,
  size,
}: {
  id: PersonId
  size?: "sm" | "default" | "lg"
}) {
  const person = PEOPLE[id]
  if (id === "assist")
    return (
      <Avatar size={size}>
        <AvatarFallback className="[&_svg]:size-(--density-icon-16)">
          {saasIcons.sparkles}
        </AvatarFallback>
      </Avatar>
    )
  return (
    <Avatar
      size={size}
      src={person.image}
      alt=""
      fallback={getInitials(person.name)}
    />
  )
}

/** For people and companies outside the team, who have no picture. */
export function NameAvatar({
  name,
  size,
}: {
  name: string
  size?: "sm" | "default" | "lg"
}) {
  return (
    <Avatar size={size} aria-hidden>
      <AvatarFallback>{getInitials(name)}</AvatarFallback>
    </Avatar>
  )
}

function getInitials(name: string) {
  const words = name.split(" ").filter((word) => /^\w/.test(word))
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? (words.at(-1)?.[0] ?? "") : ""}`
}

export function SaasIconButton({
  label,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * An app's header: its name, what it can do, and the way to everything linked
 * to Northwind. On a phone that shows a record, the record's name and a way
 * back to the list take the app's place.
 */
export function SaasHeader({
  title,
  detail,
  path,
  children,
}: {
  title: string
  /** The open record, in an app that lists its records first on a phone. */
  detail?: string
  /** Where the open record is, after the app's name. */
  path?: React.ReactNode
  children?: React.ReactNode
}) {
  const { state, dispatch } = useSaas()
  const { size } = useAppShell()
  const isLoading = useIsAppLoading()
  const isDetail = size === "phone" && state.isDetail && detail !== undefined

  return (
    <AppShellHeader trigger={isDetail ? "never" : "auto"}>
      {isDetail && (
        <SaasIconButton
          label={`Back to ${title}`}
          onClick={() => dispatch({ type: "back" })}
        >
          {saasIcons.back}
        </SaasIconButton>
      )}
      <h1 className="min-w-0 truncate text-(length:--type-base-size) leading-(--type-base-leading) font-medium">
        {isDetail ? detail : title}
      </h1>
      {!isDetail && path}
      <div className="ms-auto flex shrink-0 items-center gap-(--density-gap-8)">
        {/* What acts on an app's records waits for them; Home has none. */}
        <div className="contents" inert={isLoading && state.app !== "home"}>
          {children}
        </div>
        <AppShellPanelTrigger panel="linked" view="linked">
          {saasIcons.link}
        </AppShellPanelTrigger>
      </div>
    </AppShellHeader>
  )
}

/**
 * An app's records, in the sidebar in place of the other apps, so the open one
 * has the whole main column. On a phone they are the page until one opens, and
 * its header leads back to them. Write it before SaasHeader.
 */
export function SaasSubSidebar({
  label,
  action,
  filters,
  children,
}: {
  label: string
  /** The app's main action, for the phone, where the list is the page. */
  action?: React.ReactNode
  /** A search field, tabs: what stays while the rows scroll. */
  filters?: React.ReactNode
  /** The rows. */
  children: React.ReactNode
}) {
  const { state } = useSaas()
  const { size } = useAppShell()
  const { setOpenMobile } = useSidebar()

  return (
    <SubSidebar label={label} mobile={state.isDetail ? "sidebar" : "page"}>
      <SubSidebarHeader>
        {size === "phone" && !state.isDetail && (
          <>
            {action}
            <AppShellPanelTrigger panel="linked" view="linked">
              {saasIcons.link}
            </AppShellPanelTrigger>
          </>
        )}
      </SubSidebarHeader>
      <div className="flex flex-col gap-(--density-gap-8) px-(--density-8) pb-(--density-8)">
        {filters}
      </div>
      <SidebarContent
        // Picking a record in a phone's sidebar uncovers it.
        onClick={(event) => {
          const { target } = event
          if (target instanceof Element && target.closest("[data-saas-row]")) {
            setOpenMobile(false)
          }
        }}
      >
        <div className="px-(--density-8) pb-(--density-8)">{children}</div>
      </SidebarContent>
    </SubSidebar>
  )
}

/** Rows with one highlight that glides to the row under the pointer. */
export function SaasList({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: "[data-saas-row]",
    selected: '[data-saas-row][aria-current="true"]',
    gapClick: false,
  })
  return (
    <div
      ref={fluid.attach}
      {...fluid.props}
      className={cn("relative isolate flex flex-col gap-px", className)}
      {...props}
    >
      <FluidHoverSelection selection={fluid.selection} />
      <FluidHoverHighlight hover={fluid.hover} />
      {children}
    </div>
  )
}

export function SaasRow({
  media,
  title,
  meta,
  description,
  end,
  isCurrent,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "title"> & {
  media?: React.ReactNode
  title: React.ReactNode
  /** Beside the title, like a time. */
  meta?: React.ReactNode
  description?: React.ReactNode
  /** Beside the description, like a count. */
  end?: React.ReactNode
  isCurrent?: boolean
}) {
  return (
    <Item
      size="sm"
      render={<button type="button" />}
      data-saas-row=""
      aria-current={isCurrent || undefined}
      className={cn(
        "w-full flex-nowrap px-(--density-8) text-start focus-visible:ring-inset",
        className
      )}
      {...(props as React.ComponentProps<typeof Item>)}
    >
      {media && <ItemMedia aria-hidden>{media}</ItemMedia>}
      <ItemContent className="min-w-0 gap-0">
        <span className="flex min-w-0 items-center gap-(--density-8)">
          <ItemTitle className="block min-w-0 flex-1 truncate">
            {title}
          </ItemTitle>
          {meta && (
            <span className="shrink-0 text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground tabular-nums">
              {meta}
            </span>
          )}
        </span>
        {(description || end) && (
          <span className="flex min-w-0 items-center gap-(--density-8)">
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {description}
            </span>
            {end}
          </span>
        )}
      </ItemContent>
    </Item>
  )
}

/** A record in another app, one press away. */
export function SaasLinkButton({ link }: { link: SaasLink }) {
  const { open } = useSaas()
  return (
    <Button
      variant="secondary"
      size="sm"
      className="max-w-full"
      onClick={() => open(link.app, link.recordId)}
    >
      {APP_ICONS[link.app]}
      <span className="truncate">{link.title}</span>
    </Button>
  )
}
