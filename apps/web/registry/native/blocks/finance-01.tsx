// A finance lead checks cash and runway, then clears the payments that wait
// for them. The website's App Shell, on touch: a phone opens the sidebar from
// the header, a tablet keeps it as an icon rail and a desktop keeps it open.
// Every number is worked out from the website's sample accounts and ledger
// (lib/finance-model); approving reports itself in a toast, with Undo.
import * as React from "react"
import { SendIcon } from "@fabricator-ui/icons-react-native"

import {
  type FinancePageAction,
  FinancePageMenu,
} from "@/registry/native/blocks/finance-01/components/finance-controls"
import { FinanceOverview } from "@/registry/native/blocks/finance-01/components/finance-overview"
import { FinanceSidebar } from "@/registry/native/blocks/finance-01/components/finance-sidebar"
import {
  AppShell,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { toast } from "@/registry/native/ui/sonner"

// What the website's menu items would open: forms and files this block
// doesn't have.
const ACTION_MESSAGES: Record<FinancePageAction, string> = {
  transfer: "The transfer form opens here.",
  request: "The payment request opens here.",
  statement: "Your statement downloads here.",
  export: "The transactions download here as CSV.",
  settings: "Dashboard settings open here.",
}

const sendMoney = () => toast("The Send money form opens here.")

const TRAIL = [{ label: "Acme Inc" }, { label: "Overview" }]

/**
 * The website's trail. A phone's draws the way up at title size, which
 * doesn't fit beside Send money, so there it names the page alone once its
 * heading scrolls away.
 */
function FinanceBreadcrumb() {
  const { size } = useAppShell()
  return (
    <AppShellBreadcrumb items={size === "phone" ? TRAIL.slice(-1) : TRAIL} />
  )
}

export function Finance01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  const [isComparing, setComparing] = React.useState(true)

  return (
    <AppShell storage={null} storageKey="finance-01">
      <FinanceSidebar onSignOut={onSignOut} />
      <AppShellMain>
        <AppShellHeader>
          <FinanceBreadcrumb />
          <Button size="sm" onPress={sendMoney} className="ms-auto shrink-0">
            <SendIcon />
            Send money
          </Button>
          <AppShellHeaderActions
            menuLabel="Overview options"
            menu={
              <FinancePageMenu
                isComparing={isComparing}
                onComparingChange={setComparing}
                onAction={(action) => toast(ACTION_MESSAGES[action])}
              />
            }
          />
        </AppShellHeader>
        <AppShellContent size="lg">
          <FinanceOverview isComparing={isComparing} />
        </AppShellContent>
      </AppShellMain>
    </AppShell>
  )
}
