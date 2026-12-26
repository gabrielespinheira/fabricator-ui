// Each block's screen, loaded when it opens: a block whose module fails to
// load stays to itself, inside the viewer's boundary. Every block in the
// gallery is here or in PENDING_BLOCKS (block-screens.test.ts).
import type * as React from "react"

export type BlockScreenProps = {
  /** Leaves the block for the Blocks menu. */
  onExit?: () => void
  /** Opens another block in its place, as a link between the website's pages does. */
  onOpenBlock?: (name: string) => void
}

type BlockScreen = React.ComponentType<BlockScreenProps>

export const BLOCK_SCREENS: Readonly<Record<string, () => BlockScreen>> = {
  "sign-in-01": () => require("./sign-in-01/sign-in-01-screen").SignIn01Screen,
  "sign-up-01": () => require("./sign-up-01/sign-up-01-screen").SignUp01Screen,
  "forgot-password-01": () =>
    require("./forgot-password-01/forgot-password-01-screen")
      .ForgotPassword01Screen,
  "finance-01": () => require("./finance-01/finance-01-screen").Finance01Screen,
  "messenger-01": () =>
    require("./messenger-01/messenger-01-screen").Messenger01Screen,
  "assistant-01": () =>
    require("./assistant-01/assistant-01-screen").Assistant01Screen,
  "mail-01": () => require("./mail-01/mail-01-screen").Mail01Screen,
  "calendar-app-01": () =>
    require("./calendar-app-01/calendar-app-01-screen").CalendarApp01Screen,
  "settings-01": () =>
    require("./settings-01/settings-01-screen").Settings01Screen,
  "members-01": () => require("./members-01/members-01-screen").Members01Screen,
  "billing-01": () => require("./billing-01/billing-01-screen").Billing01Screen,
  "automation-01": () =>
    require("./automation-01/automation-01-screen").Automation01Screen,
  "diagram-01": () => require("./diagram-01/diagram-01-screen").Diagram01Screen,
  "whiteboard-01": () =>
    require("./whiteboard-01/whiteboard-01-screen").Whiteboard01Screen,
  "wireframe-01": () =>
    require("./wireframe-01/wireframe-01-screen").Wireframe01Screen,
}

/** Blocks the demo doesn't run yet: the menu lists them, disabled. */
export const PENDING_BLOCKS: readonly string[] = [
  "onboarding-01",
  "board-01",
  "resource-timeline-01",
  "agent-01",
  "copilot-01",
  "studio-01",
]

export function hasBlockScreen(name: string) {
  return Object.hasOwn(BLOCK_SCREENS, name)
}

/** The block's screen; throws for one the demo doesn't have. */
export function getBlockScreen(name: string): BlockScreen {
  const load = BLOCK_SCREENS[name]
  if (!load) throw new Error(`The demo doesn't run ${name} yet.`)
  return load()
}
