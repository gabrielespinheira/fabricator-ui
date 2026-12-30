// Each block's screen, loaded when it opens: a block whose module fails to
// load stays to itself, inside the viewer's boundary. They are the registry's
// own native blocks, as an app installs them. Every block in the gallery is
// here or in PENDING_BLOCKS (block-screens.test.ts).
import type * as React from "react"

/** Where a block leads outside itself. Each takes the ones it has a use for. */
export type BlockScreenProps = {
  onSignOut?: () => void
  onBack?: () => void
  onNavigate?: (href: string) => void
}

type BlockScreen = React.ComponentType<BlockScreenProps>

export const BLOCK_SCREENS: Readonly<Record<string, () => BlockScreen>> = {
  "saas-01": () => require("@/registry/native/blocks/saas-01").Saas01,
  "auth-01": () => require("./auth-01/auth-01-screen").Auth01Screen,
  "finance-01": () => require("@/registry/native/blocks/finance-01").Finance01,
  "studio-01": () => require("@/registry/native/blocks/studio-01").Studio01,
  "messenger-01": () =>
    require("@/registry/native/blocks/messenger-01").Messenger01,
  "team-chat-01": () =>
    require("@/registry/native/blocks/team-chat-01").TeamChat01,
  "assistant-01": () =>
    require("@/registry/native/blocks/assistant-01").Assistant01,
  "agent-01": () => require("@/registry/native/blocks/agent-01").Agent01,
  "copilot-01": () => require("@/registry/native/blocks/copilot-01").Copilot01,
  "mail-01": () => require("@/registry/native/blocks/mail-01").Mail01,
  "calendar-app-01": () =>
    require("@/registry/native/blocks/calendar-app-01").CalendarApp01,
  "resource-timeline-01": () =>
    require("@/registry/native/blocks/resource-timeline-01").ResourceTimeline01,
  "settings-01": () =>
    require("@/registry/native/blocks/settings-01").Settings01,
  "members-01": () => require("@/registry/native/blocks/members-01").Members01,
  "billing-01": () => require("@/registry/native/blocks/billing-01").Billing01,
  "onboarding-01": () =>
    require("@/registry/native/blocks/onboarding-01").Onboarding01,
  "board-01": () => require("@/registry/native/blocks/board-01").Board01,
  "boards-01": () => require("@/registry/native/blocks/boards-01").Boards01,
  "social-01": () => require("@/registry/native/blocks/social-01").Social01,
  "video-01": () => require("@/registry/native/blocks/video-01").Video01,
  "browser-01": () => require("@/registry/native/blocks/browser-01").Browser01,
  "ide-01": () => require("@/registry/native/blocks/ide-01").Ide01,
  "automation-01": () =>
    require("@/registry/native/blocks/automation-01").Automation01,
  "diagram-01": () => require("@/registry/native/blocks/diagram-01").Diagram01,
  "whiteboard-01": () =>
    require("@/registry/native/blocks/whiteboard-01").Whiteboard01,
  "sketch-01": () => require("@/registry/native/blocks/sketch-01").Sketch01,
  "wireframe-01": () =>
    require("@/registry/native/blocks/wireframe-01").Wireframe01,
}

/** The pages of the blocks' sample app that are blocks themselves. */
const BLOCK_PAGES: Readonly<Record<string, string>> = {
  "/settings": "settings-01",
  "/settings/members": "members-01",
  "/settings/billing": "billing-01",
}

/** The block a page of the sample app opens, if one is it. */
export function getPageBlock(href: string) {
  return BLOCK_PAGES[href]
}

/** Blocks the demo doesn't run yet: the menu lists them, disabled. */
export const PENDING_BLOCKS: readonly string[] = []

export function hasBlockScreen(name: string) {
  return Object.hasOwn(BLOCK_SCREENS, name)
}

/** The block's screen; throws for one the demo doesn't have. */
export function getBlockScreen(name: string): BlockScreen {
  const load = BLOCK_SCREENS[name]
  if (!load) throw new Error(`The demo doesn't run ${name} yet.`)
  return load()
}
