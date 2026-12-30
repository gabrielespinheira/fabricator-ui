import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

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
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShellHeader,
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Avatar } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import {
  SidebarContent,
  SubSidebar,
  SubSidebarHeader,
  SubSidebarPageInsetContext,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

// The pieces every app in the block shares.

const TONES: Record<SaasStatus["tone"], string> = {
  done: "text-success-text",
  waiting: "text-warning-text",
  active: "text-info-text",
  idle: "text-muted-foreground",
}

const ICON_SIZES = { 14: "--density-icon-14", 18: "--density-icon-18" } as const

/** An icon at another size than its place gives it. */
export function SaasIcon({
  size,
  children,
}: {
  size: keyof typeof ICON_SIZES
  children: React.ReactNode
}) {
  const side = parseNumber(useCSSVariable(ICON_SIZES[size]), size)
  return <IconProvider size={side}>{children}</IconProvider>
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
    <TextStyle className={cn(TONES[status.tone])}>
      <View
        className={cn(
          "min-w-0 flex-row items-center gap-(--density-4)",
          className
        )}
      >
        <SaasIcon size={14}>{saasIcons[status.tone]}</SaasIcon>
        <Text variant="sm" numberOfLines={1} className="min-w-0 shrink">
          {status.label}
        </Text>
      </View>
    </TextStyle>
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
    return <Avatar size={size} alt="" fallback={saasIcons.sparkles} />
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
  return <Avatar size={size} alt="" fallback={getInitials(name)} />
}

function getInitials(name: string) {
  const words = name.split(" ").filter((word) => /^\w/.test(word))
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? (words.at(-1)?.[0] ?? "") : ""}`
}

export function SaasIconButton({
  label,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof Button>,
  "aria-label" | "accessibilityLabel"
> & {
  label: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            accessibilityLabel={label}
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

/** The way to everything linked to Northwind, from any app's header. */
function SaasLinkedTrigger() {
  const { size } = useAppShell()
  return (
    <AppShellPanelTrigger
      panel="linked"
      view="linked"
      {...(size === "phone" && { size: "icon" })}
    >
      {saasIcons.link}
    </AppShellPanelTrigger>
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
  const { open, isMobile } = useSidebar()
  const isLoading = useIsAppLoading()
  const isDetail = size === "phone" && state.isDetail && detail !== undefined
  // What acts on an app's records waits for them; Home has none.
  const isWaiting = isLoading && state.app !== "home"
  // An open sidebar has the toggle in its own header.
  const hasTrigger = !isDetail && (isMobile || !open)

  return (
    <AppShellHeader trigger={hasTrigger ? "auto" : "never"}>
      {isDetail ? (
        <SaasIconButton
          label={`Back to ${title}`}
          size="icon"
          onPress={() => dispatch({ type: "back" })}
        >
          {saasIcons.back}
        </SaasIconButton>
      ) : null}
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-gap-8)">
        <Text
          role="heading"
          aria-level={1}
          weight="medium"
          numberOfLines={1}
          className="min-w-0 shrink"
        >
          {isDetail ? detail : title}
        </Text>
        {isDetail ? null : path}
      </View>
      <View className="shrink-0 flex-row items-center gap-(--density-gap-8)">
        {children ? (
          <View
            pointerEvents={isWaiting ? "none" : "auto"}
            accessibilityElementsHidden={isWaiting}
            importantForAccessibility={
              isWaiting ? "no-hide-descendants" : "auto"
            }
            className="shrink-0 flex-row items-center gap-(--density-gap-8)"
          >
            {children}
          </View>
        ) : null}
        <SaasLinkedTrigger />
      </View>
    </AppShellHeader>
  )
}

/** What a row's press does besides its own: a phone's sidebar steps aside. */
const RowPressContext = React.createContext<(() => void) | undefined>(undefined)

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
  const uncover = React.useCallback(() => setOpenMobile(false), [setOpenMobile])

  return (
    <SubSidebar label={label} mobile={state.isDetail ? "sidebar" : "page"}>
      <SubSidebarHeader>
        {size === "phone" && !state.isDetail ? (
          <>
            {action}
            <SaasLinkedTrigger />
          </>
        ) : null}
      </SubSidebarHeader>
      {filters ? (
        <View className="gap-(--density-gap-8) px-(--density-8) pb-(--density-8)">
          {filters}
        </View>
      ) : null}
      <SidebarContent keyboardShouldPersistTaps="handled">
        <View className="px-(--density-8) pb-(--density-8)">
          <RowPressContext value={uncover}>{children}</RowPressContext>
        </View>
      </SidebarContent>
    </SubSidebar>
  )
}

/** An app that fills its page and scrolls inside, clear of a phone's bottom bar. */
export function SaasPage({
  className,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { size } = useAppShell()
  const clearance = React.use(SubSidebarPageInsetContext) ?? 0
  return (
    <View
      className={cn("min-h-0 flex-1", className)}
      style={[size === "phone" && { paddingBottom: clearance }, style]}
      {...props}
    />
  )
}

/** What stays under a page's scroller, such as the composer. */
export function SaasFoot({
  className,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { size } = useAppShell()
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardState((keyboard) => keyboard.isVisible)
  const gap = parseNumber(useCSSVariable("--density-12"), 12)
  return (
    <View
      className={cn("w-full shrink-0 self-center", className)}
      style={[
        {
          // A phone's foot clears the home indicator, until the keyboard
          // covers it. The other sizes' page is a card that stops above it.
          paddingBottom:
            size === "phone" && !isKeyboardVisible
              ? Math.max(gap, insets.bottom)
              : gap,
        },
        style,
      ]}
      {...props}
    />
  )
}

/** Whether a phone shows an app's list, whose record waits for a press. */
export function useSaasListPage() {
  const { state } = useSaas()
  const { size } = useAppShell()
  return size === "phone" && !state.isDetail
}

/** Rows with one highlight that glides to the row under a finger. */
export function SaasList({
  className,
  ...props
}: React.ComponentProps<typeof FluidHoverList>) {
  return (
    <FluidHoverList
      track="hold"
      role="list"
      className={cn("gap-px", className)}
      {...props}
    />
  )
}

export function SaasRow({
  id,
  media,
  title,
  meta,
  description,
  end,
  isCurrent,
  accessibilityLabel,
  className,
  onPress,
}: {
  /** Names the row for its list, which draws the current one's fill. */
  id?: string
  media?: React.ReactNode
  title: React.ReactNode
  /** Beside the title, like a time. */
  meta?: string
  description?: React.ReactNode
  /** Beside the description, like a count. */
  end?: React.ReactNode
  isCurrent?: boolean
  accessibilityLabel?: string
  className?: string
  onPress: () => void
}) {
  const uncover = React.use(RowPressContext)
  const press = () => {
    onPress()
    uncover?.()
  }
  const { rowProps } = useFluidRow({ itemKey: id, onActivate: press })
  return (
    <Item
      size="sm"
      render={
        <Pressable
          role="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ selected: isCurrent }}
          {...rowProps}
          onPress={press}
        />
      }
      className={cn("flex-nowrap px-(--density-8)", className)}
    >
      {media ? <ItemMedia aria-hidden>{media}</ItemMedia> : null}
      <ItemContent className="min-w-0 gap-0">
        <View className="min-w-0 flex-row items-center gap-(--density-8)">
          {typeof title === "string" ? (
            <ItemTitle className="min-w-0 flex-1">{title}</ItemTitle>
          ) : (
            title
          )}
          {meta ? (
            <Text variant="sm" tone="muted" tabular className="shrink-0">
              {meta}
            </Text>
          ) : null}
        </View>
        {description || end ? (
          <View className="min-w-0 flex-row items-center gap-(--density-8)">
            {typeof description === "string" ? (
              <ItemDescription numberOfLines={1} className="min-w-0 flex-1">
                {description}
              </ItemDescription>
            ) : (
              <View className="min-w-0 flex-1">{description}</View>
            )}
            {end}
          </View>
        ) : null}
      </ItemContent>
    </Item>
  )
}

/** A record in another app, one press away. */
export function SaasLinkButton({
  link,
  onOpen,
}: {
  link: SaasLink
  /** `open` from the store, which a side sheet's portal keeps out of reach. */
  onOpen: ReturnType<typeof useSaas>["open"]
}) {
  return (
    <Button
      variant="secondary"
      size="sm"
      className="max-w-full self-start"
      onPress={() => onOpen(link.app, link.recordId)}
    >
      {APP_ICONS[link.app]}
      <Text numberOfLines={1} className="shrink">
        {link.title}
      </Text>
    </Button>
  )
}
