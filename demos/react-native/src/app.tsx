import "./global.css"
import * as React from "react"
import {
  getActiveNavItem,
  getNavPath,
  getShellSize,
} from "@fabricator-ui/app-shell-model"
import {
  BellIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"
import { StatusBar } from "expo-status-bar"
import {
  Linking,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { SafeAreaProvider } from "react-native-safe-area-context"

import { SoundEffects } from "@/registry/native/components/sound-effects"
import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelTrigger,
  AppShellStatusBar,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { FabricatorRoot } from "@/registry/native/ui/fabricator-root"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/registry/native/ui/sidebar"
import { toast, Toaster } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

import { BlockViewer } from "./blocks/block-viewer"
import { BlocksPage } from "./blocks/blocks-page"
import { BLOCKS_HREF, getBlockName } from "./blocks/catalog"
import {
  COMPONENTS_HREF,
  getComponentTitle,
  getDemoName,
  getPathFromUrl,
} from "./components/component-model"
import { ComponentScreen } from "./components/component-screen"
import { ComponentsPage } from "./components/components-page"
import { getReference } from "./components/reference-model"
import { ReferenceScreen } from "./components/reference-screen"
import { DetailsPanel } from "./details-panel"
import { NewTabPage, OverviewPage } from "./explorer-pages"
import { EXPLORER_COMPONENTS, getNavGroups, USER, WORKSPACES } from "./nav"
import { getMobileActiveId } from "./nav-model"
import {
  HOME_HREF,
  NEW_TAB_PATH,
  NEW_TAB_TITLE,
  PageTabs,
  usePageTabs,
} from "./page-tabs"
import { ScreenBoundary } from "./screen-boundary"
import { useScreenCheck } from "./screen-check/use-screen-check"
import { SettingsCard } from "./settings"
import {
  DEFAULT_SHELL_OPTIONS,
  type ShellOptions,
  ShellOptionsCard,
} from "./shell-options"
import {
  EDITOR_NATIVE_SPIKE_PATH,
  EditorNativeSpike,
  getSpikePathFromUrl,
} from "./spikes/editor-native-spike"
import { ThemeProvider, useTheme, useThemeSettings } from "./theme"

const NativeIconsPage = React.lazy(() =>
  import("./icons/icons-page").then((module) => ({
    default: module.NativeIconsPage,
  }))
)
const PerformanceScreen = React.lazy(() =>
  import("./performance/performance-screen").then((module) => ({
    default: module.PerformanceScreen,
  }))
)

// The explorer's pages sit in a medium column, as the website's do.
const CONTENT_SIZE = "md"

// Reordering, pinning and hiding are AppNav props a project opts into; the
// explorer keeps its order.
const NAV_GROUPS = getNavGroups({ reorderable: false })

const PLATFORM_LABEL =
  Platform.OS === "ios" ? (Platform.isPad ? "iPadOS" : "iOS") : "Android"

function getPageTitle(pathname: string, groups: AppNavGroup[]) {
  const demo = getDemoName(pathname)
  if (demo) return getComponentTitle(demo)
  const activeId = getActiveNavItem(groups, pathname)
  const path = activeId ? getNavPath(groups, activeId) : []
  return path.at(-1)?.label ?? "Overview"
}

function AccountMenuItems() {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={() => toast("Profile")}>
          <UserIcon />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onPress={() => toast("Notifications")}>
          <BellIcon />
          Notifications
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem
          variant="destructive"
          onPress={() => toast("Signed out")}
        >
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}

/** The two setup cards: side by side where they fit, stacked on a phone. */
function SetupCards({
  options,
  onOptionsChange,
  isPhone,
}: {
  options: ShellOptions
  onOptionsChange: (options: ShellOptions) => void
  isPhone: boolean
}) {
  return (
    <View className="flex-row flex-wrap items-start gap-(--density-gap-20)">
      <SettingsCard className={isPhone ? "w-full" : "min-w-64 flex-1"} />
      <ShellOptionsCard
        options={options}
        onChange={onOptionsChange}
        isPhone={isPhone}
        className={isPhone ? "w-full" : "min-w-88 flex-[1.4]"}
      />
    </View>
  )
}

/** Stands in the sidebar's header without a workspace switcher. */
function Brand({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      role="link"
      accessibilityLabel="Fabricator UI, overview"
      onPress={onPress}
      className="h-(--density-36) flex-row items-center rounded-lg px-(--density-8)"
    >
      <Text variant="h4" className="text-foreground">
        Fabricator UI
      </Text>
    </Pressable>
  )
}

function ThemeToggle() {
  const { isDark } = useTheme()
  const { setThemeChoice } = useThemeSettings()
  return (
    <Button
      variant="ghost"
      size="xs"
      className="ml-auto"
      onPress={() => setThemeChoice(isDark ? "light" : "dark")}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
      {isDark ? "Light" : "Dark"}
    </Button>
  )
}

/** The page a tab is on. */
function Page({
  pathname,
  isPhone,
  options,
  onOptionsChange,
  onOpen,
  overviewScroll,
  blocksScroll,
}: {
  pathname: string
  isPhone: boolean
  options: ShellOptions
  onOptionsChange: (options: ShellOptions) => void
  onOpen: (href: string) => void
  overviewScroll: React.RefObject<number>
  blocksScroll: React.RefObject<number>
}) {
  if (pathname === COMPONENTS_HREF) {
    return <ComponentsPage contentSize={CONTENT_SIZE} onOpen={onOpen} />
  }
  if (pathname === BLOCKS_HREF) {
    return (
      <BlocksPage
        contentSize={CONTENT_SIZE}
        isPhone={isPhone}
        onOpen={onOpen}
        // A block replaces the shell: coming back lands where the menu was.
        scrollY={blocksScroll.current}
        onScrollY={(y) => {
          blocksScroll.current = y
        }}
      />
    )
  }
  if (pathname === "/icons")
    return (
      <React.Suspense
        fallback={
          <View className="flex-1 items-center justify-center">
            <Text>Loading icons…</Text>
          </View>
        }
      >
        <NativeIconsPage />
      </React.Suspense>
    )
  const demoName = getDemoName(pathname)
  if (demoName) {
    return <ComponentScreen name={demoName} />
  }
  const reference = getReference(pathname)
  if (reference) {
    return <ReferenceScreen reference={reference} onOpen={onOpen} />
  }
  if (pathname === NEW_TAB_PATH) {
    return (
      <NewTabPage
        contentSize={CONTENT_SIZE}
        isPhone={isPhone}
        onOpen={onOpen}
      />
    )
  }
  return (
    <OverviewPage
      contentSize={CONTENT_SIZE}
      isPhone={isPhone}
      onOpen={onOpen}
      // A shell option that moves the page to another parent remounts it:
      // it comes back where it was.
      scrollY={overviewScroll.current}
      onScrollY={(y) => {
        overviewScroll.current = y
      }}
      setup={
        <SetupCards
          options={options}
          onOptionsChange={onOptionsChange}
          isPhone={isPhone}
        />
      }
    />
  )
}

function Shell() {
  const { width } = useWindowDimensions()
  const isPhone = getShellSize(width) === "phone"

  const pageTabs = usePageTabs()
  const { pathname } = pageTabs
  const [isSpikeOpen, setIsSpikeOpen] = React.useState(false)
  const [openBlock, setOpenBlock] = React.useState<string | null>(null)
  // A page in a tab leaves whatever was full screen.
  const open = (href: string) => {
    if (href === EDITOR_NATIVE_SPIKE_PATH) {
      setIsSpikeOpen(true)
      return
    }
    // A block runs as the app, in place of the shell.
    const block = getBlockName(href)
    if (block) {
      setIsSpikeOpen(false)
      setOpenBlock(block)
      return
    }
    setIsSpikeOpen(false)
    setOpenBlock(null)
    pageTabs.open(href)
  }
  useScreenCheck(open)
  const openUrl = React.useEffectEvent((url: string | null | undefined) => {
    const path = getPathFromUrl(url) ?? getSpikePathFromUrl(url)
    if (path) open(path)
  })
  React.useEffect(() => {
    void Linking.getInitialURL().then(openUrl)
    const subscription = Linking.addEventListener("url", ({ url }) =>
      openUrl(url)
    )
    return () => subscription.remove()
  }, [])
  const [workspaceId, setWorkspaceId] = React.useState("acme")
  const [options, setOptions] = React.useState(DEFAULT_SHELL_OPTIONS)
  const overviewScroll = React.useRef(0)
  const blocksScroll = React.useRef(0)
  const groups = NAV_GROUPS

  if (isSpikeOpen) {
    return <EditorNativeSpike onBack={() => setIsSpikeOpen(false)} />
  }
  if (openBlock) {
    return (
      <BlockViewer
        key={openBlock}
        name={openBlock}
        onOpenBlock={setOpenBlock}
        onBack={() => {
          setOpenBlock(null)
          if (pathname !== BLOCKS_HREF) pageTabs.open(BLOCKS_HREF)
        }}
      />
    )
  }
  const getTitle = (tabPath: string) => getPageTitle(tabPath, groups)
  const title = pathname === NEW_TAB_PATH ? NEW_TAB_TITLE : getTitle(pathname)
  // A reference page's Details are its component's.
  const activeComponent =
    getDemoName(pathname) ?? getReference(pathname)?.component ?? null
  const navigate = (item: AppNavItem) => {
    if (item.href) open(item.href)
  }
  const hasSwitcher = options.switcher !== "none"
  const hasAccountOnTop = options.account === "header"
  const pageTabStrip = <PageTabs pageTabs={pageTabs} getTitle={getTitle} />
  // Tabs in the page are the header: it holds nothing else.
  const hasTabsInHeader = options.tabs === "main"
  const page = (
    <ScreenBoundary key={pathname}>
      <Page
        pathname={pathname}
        isPhone={isPhone}
        options={options}
        onOptionsChange={setOptions}
        onOpen={open}
        overviewScroll={overviewScroll}
        blocksScroll={blocksScroll}
      />
    </ScreenBoundary>
  )

  return (
    // Phones get the bottom bar; the header's toggle reveals the sidebar from the left.
    <AppShell
      storage={null}
      // Returning from the spike keeps the shell in place.
      storageKey="example"
    >
      <Sidebar collapsible={options.collapse}>
        <SidebarHeader className="flex-row items-center">
          {hasAccountOnTop ? (
            <UserMenu variant="mark" align="start" user={USER}>
              <AccountMenuItems />
            </UserMenu>
          ) : null}
          {hasSwitcher ? (
            <WorkspaceSwitcher
              variant={options.switcher === "command" ? "command" : "menu"}
              workspaces={WORKSPACES}
              activeId={workspaceId}
              onSelect={setWorkspaceId}
              size={hasAccountOnTop ? "mark" : "row"}
              onCreate={() => toast("Create a workspace")}
              onManage={() => toast("Manage workspaces")}
            />
          ) : (
            <Brand onPress={() => open(HOME_HREF)} />
          )}
        </SidebarHeader>
        <SidebarContent>
          <AppNav groups={groups} pathname={pathname} onNavigate={navigate} />
        </SidebarContent>
        {options.account === "footer" ? (
          <SidebarFooter>
            <UserMenu user={USER}>
              <AccountMenuItems />
            </UserMenu>
          </SidebarFooter>
        ) : null}
        <SidebarRail />
      </Sidebar>
      <AppShellMain>
        <AppShellHeader>
          {hasTabsInHeader ? (
            pageTabStrip
          ) : isPhone ? (
            // The page's own heading names it, so the header only holds the row.
            <View className="flex-1" />
          ) : (
            <Text
              numberOfLines={1}
              className="flex-1 text-(length:--density-text-13) font-medium text-foreground"
            >
              {title}
            </Text>
          )}
          <AppShellPanelTrigger panel="details" />
        </AppShellHeader>
        {page}
        <AppNavBottomBar
          groups={groups}
          pathname={pathname}
          activeId={getMobileActiveId(groups, pathname)}
          onNavigate={navigate}
        />
      </AppShellMain>
      {/* The explorer's parts (EXPLORER_PARTS on the website): a component's
        details and a status bar. */}
      <AppShellPanel
        id="details"
        label="Details"
        side="right"
        defaultOpen
        defaultWidth={320}
        minWidth={240}
        maxWidth={480}
      >
        <DetailsPanel slug={activeComponent} />
      </AppShellPanel>
      <AppShellStatusBar>
        <Text>React Native · {PLATFORM_LABEL}</Text>
        <Text>{EXPLORER_COMPONENTS.length} components</Text>
        <ThemeToggle />
      </AppShellStatusBar>
      {activeComponent ? null : <Toaster />}
    </AppShell>
  )
}

function SoundEffectsFromSettings() {
  const { isSoundOn } = useThemeSettings()
  return <SoundEffects enabled={isSoundOn} />
}

function ThemedStatusBar() {
  const theme = useTheme()
  return <StatusBar style={theme.isDark ? "light" : "dark"} />
}

export function App() {
  return (
    <SafeAreaProvider>
      {/* The Editor's keyboard bar rides the keyboard through this. */}
      <KeyboardProvider>
        <FabricatorRoot>
          <ThemeProvider>
            <ThemedStatusBar />
            <SoundEffectsFromSettings />
            {process.env.EXPO_PUBLIC_COMPONENT_PERF === "1" ? (
              <React.Suspense fallback={null}>
                <PerformanceScreen />
              </React.Suspense>
            ) : (
              <Shell />
            )}
          </ThemeProvider>
        </FabricatorRoot>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}
