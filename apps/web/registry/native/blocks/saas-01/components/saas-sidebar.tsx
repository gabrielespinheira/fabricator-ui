import * as React from "react"
import { View } from "react-native"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { SAAS_GROUPS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  createDoc,
  createId,
  getBadges,
  getDocTree,
  ME,
  type SaasApp,
  type SaasDoc,
  type SaasDocNode,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "Enterprise" },
  { id: "acme-labs", name: "Acme Labs", description: "Team" },
]

/** The places a phone's bottom bar holds; the rest are under More. */
const TABS: SaasApp[] = ["home", "messages", "calendar", "board"]

const USER = {
  name: PEOPLE[ME].name,
  email: "ada@acme.com",
  avatarUrl: PEOPLE[ME].image,
}

/** A page and the pages inside it, as rows under Docs. */
function getDocItem(
  { doc, children }: SaasDocNode,
  onAdd: (parent: SaasDoc) => void
): AppNavItem {
  return {
    id: `docs/${doc.id}`,
    label: doc.title || "Untitled",
    href: `docs/${doc.id}`,
    icon: (
      <View
        aria-hidden
        className="size-(--density-icon-18) shrink-0 items-center justify-center"
      >
        <Text className="leading-none">{doc.icon}</Text>
      </View>
    ),
    children: children.map((child) => getDocItem(child, onAdd)),
    actions: [
      {
        id: "add",
        label: "Add a page inside",
        icon: saasIcons.add,
        onSelect: () => onAdd(doc),
      },
    ],
  }
}

/** The apps with their counts, for the sidebar and a phone's bottom bar. */
function useNavigation() {
  const { state, dispatch, open } = useSaas()
  const { size } = useAppShell()
  const { isLoading } = useSaasQuery("sidebar")
  const badges = isLoading ? {} : getBadges(state)
  const addDoc = (parent?: SaasDoc) =>
    dispatch({ type: "doc-add", doc: createDoc(createId("doc"), parent) })
  const docs = isLoading
    ? []
    : getDocTree(state.docs).map((node) => getDocItem(node, addDoc))
  // A phone opens Docs on its list, where no page is the current one.
  const isDocOpen =
    state.app === "docs" && !isLoading && (size !== "phone" || state.isDetail)
  const groups = SAAS_GROUPS.map(({ id, label, apps }): AppNavGroup => ({
    id,
    label,
    items: apps.map((app) => ({
      id: app.id,
      label: app.label,
      href: app.id,
      icon: APP_ICONS[app.id],
      badge: badges[app.id],
      mobile: TABS.includes(app.id) ? "tab" : "menu",
      ...(app.id === "docs" && {
        children: docs,
        actions: [
          {
            id: "add",
            label: "New page",
            icon: saasIcons.add,
            onSelect: () => addDoc(),
          },
        ],
      }),
    })),
  }))
  return {
    groups,
    activeId: isDocOpen ? `docs/${state.open.docs}` : state.app,
    onNavigate: ({ id }: { id: string }) => {
      const [app, docId] = id.split("/")
      open(app as SaasApp, docId)
    },
  }
}

export function SaasSidebar({
  onSearch,
  onSignOut,
}: {
  onSearch: () => void
  onSignOut?: () => void
}) {
  const [workspace, setWorkspace] = React.useState("acme")
  const { size } = useAppShell()
  const { setOpen } = useSidebar()
  const navigation = useNavigation()

  // A tablet has room for the icons only.
  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          workspaces={WORKSPACES}
          activeId={workspace}
          onSelect={setWorkspace}
        />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Search"
              icon={saasIcons.search}
              onPress={onSearch}
            >
              Search
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <AppNav {...navigation} aria-label="Apps" />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={USER}>
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={() => notifySaas("Your profile opens here")}
            >
              {saasIcons.user}
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onPress={() => notifySaas("Settings open here")}>
              {saasIcons.settings}
              Settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={onSignOut ?? (() => notifySaas("Signed out"))}
            >
              {saasIcons.signOut}
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** A phone's navigation. An open record has the whole screen instead. */
export function SaasBottomBar() {
  const { state } = useSaas()
  const { size } = useAppShell()
  const navigation = useNavigation()
  if (size !== "phone" || state.isDetail) return null
  return <AppNavBottomBar {...navigation} more aria-label="Main apps" />
}
