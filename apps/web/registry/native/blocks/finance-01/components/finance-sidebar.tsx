import * as React from "react"
import {
  ArrowLeftRightIcon,
  BellIcon,
  ChartPieIcon,
  CreditCardIcon,
  HouseIcon,
  LandmarkIcon,
  LogOutIcon,
  SendIcon,
  SettingsIcon,
  TrendingUpIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"

import { FINANCE_USER } from "@/registry/bases/__base__/blocks/finance-01/lib/finance-data"
import { showFinancePage } from "@/registry/native/blocks/finance-01/components/finance-controls"
import {
  AppNav,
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
  SidebarRail,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { toast } from "@/registry/native/ui/sonner"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

const companies = [
  { id: "acme", name: "Acme Inc", description: "Business banking" },
  { id: "acme-labs", name: "Acme Labs Ltd", description: "UK entity" },
]

const PATHNAME = "/dashboard"

const GROUPS: AppNavGroup[] = [
  {
    id: "banking",
    items: [
      { id: "overview", label: "Overview", href: PATHNAME, icon: HouseIcon },
      {
        id: "transactions",
        label: "Transactions",
        href: "/transactions",
        icon: ArrowLeftRightIcon,
      },
      { id: "payments", label: "Payments", href: "/payments", icon: SendIcon },
      { id: "cards", label: "Cards", href: "/cards", icon: CreditCardIcon },
      {
        id: "accounts",
        label: "Accounts",
        href: "/accounts",
        icon: LandmarkIcon,
      },
    ],
  },
  {
    id: "manage",
    label: "Manage",
    items: [
      {
        id: "treasury",
        label: "Treasury",
        href: "/treasury",
        icon: TrendingUpIcon,
      },
      {
        id: "insights",
        label: "Insights",
        href: "/insights",
        icon: ChartPieIcon,
      },
      {
        id: "settings",
        label: "Settings",
        href: "/settings",
        icon: SettingsIcon,
      },
    ],
  },
]

// The overview is the block's only page: the others say where they'd open.
const openPage = (item: AppNavItem) => {
  if (item.href !== PATHNAME) showFinancePage(item.label)
}

/**
 * The company switcher, the banking navigation and the person's menu. A
 * phone opens it from the header; a tablet starts it as the icon rail, as
 * the website does.
 */
export function FinanceSidebar({ onSignOut }: { onSignOut?: () => void }) {
  const [company, setCompany] = React.useState("acme")
  const { size } = useAppShell()
  const { setOpen } = useSidebar()

  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          label="Companies"
          createLabel="Add company"
          workspaces={companies}
          activeId={company}
          onSelect={setCompany}
          onCreate={() => toast("Adding a company opens here.")}
        />
      </SidebarHeader>
      <SidebarContent>
        <AppNav groups={GROUPS} pathname={PATHNAME} onNavigate={openPage} />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={FINANCE_USER}>
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => toast("Your profile opens here.")}>
              <UserIcon />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onPress={() => toast("Notifications open here.")}>
              <BellIcon />
              Notifications
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={onSignOut}>
              <LogOutIcon />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
