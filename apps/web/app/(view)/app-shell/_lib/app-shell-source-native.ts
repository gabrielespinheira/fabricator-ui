// What `/init/app-shell?platform=native` serves: the same choices, written for
// React Native. The views differ and the options that need a pointer or a window
// have no meaning here, so it's a file of its own; the options and the sample
// navigation are the web file's.

import {
  NATIVE_ICONS_PACKAGE,
  toThemedNativeIconsImports,
} from "@/registry/fabricator/fabricator-icons"

import { NATIVE_APP_SHELL_ROOT } from "./app-shell-root-source"
import { normalizeInstallOptions } from "./app-shell-source"
import type { PlaygroundOptions } from "./options"

const REGISTRY = "@/registry/native"

const blank = (line: string) => line.trim() === ""

function indent(lines: string[], depth: number) {
  return lines.map((line) => (blank(line) ? "" : `${" ".repeat(depth)}${line}`))
}

function importLines(names: string[], from: string) {
  const oneLine = `import { ${names.join(", ")} } from "${from}"`
  if (names.length === 1 || oneLine.length <= 80) return [oneLine]
  return ["import {", ...names.map((name) => `  ${name},`), `} from "${from}"`]
}

export function getNativeAppShellDependencies(options: PlaygroundOptions) {
  return [
    "app-shell",
    "app-shell-model",
    "app-nav",
    "sidebar",
    "text",
    ...(options.account === "none" ? [] : ["user-menu", "dropdown-menu"]),
    ...(options.switcher === "none" ? [] : ["workspace-switcher"]),
    ...(options.tabs === "none" ? [] : ["tab-strip"]),
  ].map((name) => `@fabricator/${name}`)
}

/** Each icon and the module its themed version comes from. */
const ICON_MODULES = new Map([
  ["BoxIcon", "box"],
  ["HomeIcon", "house"],
  ["InboxIcon", "inbox"],
  ["SettingsIcon", "settings"],
  ["UsersIcon", "users"],
])

function usesText(options: PlaygroundOptions) {
  return (
    options.account !== "none" ||
    options.switcher === "none" ||
    options.tabs === "none"
  )
}

function buildImports(options: PlaygroundOptions) {
  const hasTabs = options.tabs !== "none"
  const shell = [
    "AppShell",
    "AppShellContent",
    "AppShellHeader",
    "AppShellMain",
  ]
  const nav = [
    "AppNav",
    "AppNavBottomBar",
    "type AppNavGroup",
    "type AppNavItem",
  ]
  const sidebar = [
    "Sidebar",
    "SidebarContent",
    ...(options.account === "footer" ? ["SidebarFooter"] : []),
    "SidebarHeader",
    ...(options.collapse === "none" ? [] : ["SidebarTrigger"]),
  ]
  return [
    ...importLines([...ICON_MODULES.keys()], NATIVE_ICONS_PACKAGE),
    "",
    ...importLines(nav, `${REGISTRY}/ui/app-nav`),
    ...importLines(shell, `${REGISTRY}/ui/app-shell`),
    ...(options.account === "none"
      ? []
      : importLines(
          ["DropdownMenuGroup", "DropdownMenuItem", "DropdownMenuSeparator"],
          `${REGISTRY}/ui/dropdown-menu`
        )),
    ...importLines(sidebar, `${REGISTRY}/ui/sidebar`),
    ...(hasTabs
      ? importLines(
          [
            "TabStrip",
            "TabStripList",
            "TabStripNew",
            "TabStripOverflow",
            "TabStripTab",
            "useTabStripState",
          ],
          `${REGISTRY}/ui/tab-strip`
        )
      : []),
    ...(usesText(options) ? importLines(["Text"], `${REGISTRY}/ui/text`) : []),
    ...(options.account === "none"
      ? []
      : importLines(["UserMenu"], `${REGISTRY}/ui/user-menu`)),
    ...(options.switcher === "none"
      ? []
      : importLines(
          ["WorkspaceSwitcher"],
          `${REGISTRY}/ui/workspace-switcher`
        )),
  ]
}

function buildGroups() {
  // The phone's bottom nav shows the items marked for it; More opens the rest.
  const tab = ' mobile: "tab",'
  return [
    "const groups: AppNavGroup[] = [",
    "  {",
    '    id: "main",',
    "    items: [",
    `      { id: "home", label: "Home", href: "/", icon: HomeIcon,${tab} },`,
    "      {",
    '        id: "inbox",',
    '        label: "Inbox",',
    '        href: "/inbox",',
    "        badge: 4,",
    "        icon: InboxIcon,",
    '        mobile: "tab",',
    "      },",
    "    ],",
    "  },",
    "  {",
    '    id: "workspace",',
    '    label: "Workspace",',
    "    collapsible: true,",
    "    items: [",
    `      { id: "projects", label: "Projects", href: "/projects", icon: BoxIcon,${tab} },`,
    '      { id: "team", label: "Team", href: "/team", icon: UsersIcon },',
    '      { id: "settings", label: "Settings", href: "/settings", icon: SettingsIcon },',
    "    ],",
    "  },",
    "]",
  ]
}

function buildData(options: PlaygroundOptions) {
  return [
    ...(options.switcher === "none"
      ? []
      : [
          "const workspaces = [",
          '  { id: "acme", name: "Acme Inc", description: "Enterprise" },',
          '  { id: "studio", name: "Fabricator Studio", description: "Pro" },',
          "]",
          "",
        ]),
    ...(options.account === "none"
      ? []
      : [
          'const user = { name: "Gabs Fabricator", email: "gabs@fabricator.dev" }',
          "",
        ]),
  ]
}

function buildHelpers(options: PlaygroundOptions) {
  return [
    ...(options.account === "none"
      ? []
      : [
          "function UserMenuItems() {",
          "  return (",
          "    <>",
          "      <DropdownMenuGroup>",
          "        <DropdownMenuItem><Text>Profile</Text></DropdownMenuItem>",
          "        <DropdownMenuItem><Text>Notifications</Text></DropdownMenuItem>",
          "      </DropdownMenuGroup>",
          "      <DropdownMenuSeparator />",
          "      <DropdownMenuGroup>",
          "        <DropdownMenuItem><Text>Sign out</Text></DropdownMenuItem>",
          "      </DropdownMenuGroup>",
          "    </>",
          "  )",
          "}",
          "",
        ]),
    ...(options.tabs === "none"
      ? []
      : [
          "function DocumentTabs() {",
          "  const [titles, setTitles] = React.useState<Record<string, string>>({})",
          "  const tabs = useTabStripState()",
          "  const openNewTab = () => {",
          "    const id = String(Date.now())",
          '    setTitles((current) => ({ ...current, [id]: "New tab" }))',
          "    tabs.open(id)",
          "  }",
          "  return (",
          "    // On a phone the header's gap spaces the strip, so it drops its own inset.",
          '    <TabStrip {...tabs.stripProps} onNew={openNewTab} className="min-w-0 flex-1 px-0 md:px-(--density-6)">',
          '      <TabStripList aria-label="Open documents">',
          "        {tabs.state.tabs.map((id) => (",
          "          <TabStripTab key={id} value={id}>",
          "            {titles[id]}",
          "          </TabStripTab>",
          "        ))}",
          "      </TabStripList>",
          "      <TabStripNew />",
          "      <TabStripOverflow />",
          "    </TabStrip>",
          "  )",
          "}",
          "",
        ]),
  ]
}

function buildSidebar(options: PlaygroundOptions) {
  const account = options.account
  return [
    // The App Shell draws its sidebar inset, so it takes no variant.
    `<Sidebar collapsible="${options.collapse}">`,
    '  <SidebarHeader className="flex-row items-center">',
    ...(account === "header"
      ? [
          '    <UserMenu variant="mark" align="start" user={user}>',
          "      <UserMenuItems />",
          "    </UserMenu>",
        ]
      : []),
    ...(options.switcher === "none"
      ? ['    <Text className="px-2 text-lg font-semibold">Acme Inc</Text>']
      : [
          "    <WorkspaceSwitcher",
          `      variant="${options.switcher}"`,
          `      size="${account === "header" ? "mark" : "row"}"`,
          "      workspaces={workspaces}",
          "      activeId={workspace}",
          "      onSelect={setWorkspace}",
          "      onCreate={noop}",
          "    />",
        ]),
    ...(options.collapse === "none"
      ? []
      : ['    <SidebarTrigger className="ms-auto" />']),
    "  </SidebarHeader>",
    "  <SidebarContent>",
    "    <AppNav",
    "      groups={groups}",
    "      pathname={pathname}",
    "      onNavigate={onNavigate}",
    "    />",
    "  </SidebarContent>",
    ...(account === "footer"
      ? [
          "  <SidebarFooter>",
          "    <UserMenu user={user}>",
          "      <UserMenuItems />",
          "    </UserMenu>",
          "  </SidebarFooter>",
        ]
      : []),
    "</Sidebar>",
  ]
}

function buildMain(options: PlaygroundOptions) {
  // A breadcrumb (AppShellBreadcrumb) or actions (AppShellHeaderActions) join
  // the title here when a page needs them.
  return [
    "<AppShellMain>",
    "  <AppShellHeader>",
    options.tabs === "none"
      ? '    <Text className="flex-1 font-medium">{pageTitle}</Text>'
      : "    <DocumentTabs />",
    "  </AppShellHeader>",
    '  <AppShellContent size="md">{children}</AppShellContent>',
    "  <AppNavBottomBar",
    "    groups={groups}",
    "    pathname={pathname}",
    "    onNavigate={onNavigate}",
    "  />",
    "</AppShellMain>",
  ]
}

function buildLayout(options: PlaygroundOptions) {
  const usesNoop = options.switcher !== "none"
  const needsTitle = options.tabs === "none"
  return [
    ...(usesNoop ? ["const noop = () => {}", ""] : []),
    "export function AppShellLayout({",
    "  pathname,",
    "  onNavigate,",
    "  children,",
    "}: {",
    "  /** The current path, from your router. */",
    "  pathname: string",
    "  /** Moves to an item, with your router. */",
    "  onNavigate: (item: AppNavItem) => void",
    "  children: React.ReactNode",
    "}) {",
    ...(options.switcher === "none"
      ? []
      : ['  const [workspace, setWorkspace] = React.useState("acme")']),
    ...(needsTitle
      ? [
          "  const pageTitle =",
          "    groups",
          "      .flatMap((group) => group.items)",
          '      .find((item) => item.href === pathname)?.label ?? "Home"',
        ]
      : []),
    "",
    "  return (",
    '    <AppShell storageKey="app">',
    ...indent(buildSidebar(options), 6),
    ...indent(buildMain(options), 6),
    "    </AppShell>",
    "  )",
    "}",
  ]
}

/** The file the CLI writes in an Expo app: the shell with these choices. */
export function buildNativeAppShellSource(rawOptions: PlaygroundOptions) {
  const options = normalizeInstallOptions(rawOptions)
  return [
    'import * as React from "react"',
    ...buildImports(options),
    "",
    "// Written from your App Shell settings, and yours to edit: swap in your own",
    "// navigation, workspaces and account. Add a breadcrumb, header actions, a",
    "// panel or a status bar when your pages need them.",
    "",
    ...buildGroups(),
    "",
    ...buildData(options),
    ...buildHelpers(options),
    ...buildLayout(options),
    "",
  ].join("\n")
}

export function buildNativeAppShellItem(
  rawOptions: PlaygroundOptions,
  { themedIcons = false } = {}
) {
  const options = normalizeInstallOptions(rawOptions)
  const source = buildNativeAppShellSource(options)
  return {
    $schema: "https://fabricator.sharphaw.com/schema/registry-item.json",
    name: "app-shell-layout",
    type: "registry:block" as const,
    title: "App Shell layout",
    description:
      "An App Shell written out from your settings, for React Native.",
    dependencies: [NATIVE_ICONS_PACKAGE],
    registryDependencies: getNativeAppShellDependencies(options),
    files: [
      {
        path: "registry/native/blocks/app-shell-layout/app-shell-layout.tsx",
        type: "registry:component" as const,
        content: themedIcons
          ? toThemedNativeIconsImports(source, ICON_MODULES)
          : source,
      },
      {
        path: "registry/native/blocks/app-shell-layout/app-shell-root.tsx",
        type: "registry:component" as const,
        content: NATIVE_APP_SHELL_ROOT,
      },
    ],
    docs: [
      "Wrap your root layout's content in the root:",
      "",
      '  import { AppShellRoot } from "@/components/app-shell-root"',
      "",
      "  <AppShellRoot><Slot /></AppShellRoot>",
    ].join("\n"),
    meta: { fabricator: true },
  }
}
