// The blocks gallery's order, categories and one-line summaries. The site's
// /blocks page and the React Native demo's Blocks menu both read it, so the
// two list the same blocks the same way. Pure: no imports.

export type BlockSummary = {
  name: string
  title: string
  description: string
  /** One line for the gallery's card. */
  summary: string
  categories: readonly string[]
}

// The gallery's filters, in order. A block sits in its first category.
export const BLOCK_CATEGORIES = [
  { id: "dashboard", title: "Dashboards" },
  { id: "chat", title: "Chat" },
  { id: "mail", title: "Email" },
  { id: "calendar", title: "Calendar" },
  { id: "projects", title: "Projects" },
  { id: "automation", title: "Automation" },
  { id: "canvas", title: "Canvas" },
  { id: "settings", title: "Settings and team" },
  { id: "onboarding", title: "Onboarding" },
  { id: "authentication", title: "Authentication" },
] as const

export const ALL_BLOCKS = "all"

export type BlockFilter =
  typeof ALL_BLOCKS | (typeof BLOCK_CATEGORIES)[number]["id"]

export const BLOCK_FILTERS: BlockFilter[] = [
  ALL_BLOCKS,
  ...BLOCK_CATEGORIES.map(({ id }) => id),
]

export function isBlockFilter(value: unknown): value is BlockFilter {
  return BLOCK_FILTERS.some((filter) => filter === value)
}

type Categorized = { categories: readonly string[] }

export function getBlockCategory({ categories }: Categorized) {
  return BLOCK_CATEGORIES.find(({ id }) => id === categories[0])
}

/**
 * The screen blocks in the gallery's order. The App Shell starters have no
 * category here: they are documented with App Shell.
 */
export function orderBlocks<T extends Categorized>(blocks: readonly T[]) {
  return BLOCK_CATEGORIES.flatMap(({ id }) => filterBlocks(blocks, id))
}

export function filterBlocks<T extends Categorized>(
  blocks: readonly T[],
  filter: BlockFilter
) {
  if (filter === ALL_BLOCKS) return [...blocks]
  return blocks.filter((block) => block.categories[0] === filter)
}

// What each screen is for. A block's own description lists what is on it, in
// two or three lines: too long for a card.
const SUMMARIES: Record<string, string> = {
  "finance-01": "Cash, runway and the payments waiting for approval.",
  "assistant-01": "An AI chat that shows its work, from steps to sources.",
  "agent-01": "A coding agent at work, from the plan to the tests and review.",
  "copilot-01": "A copilot beside your tasks that proposes changes to apply.",
  "studio-01":
    "Posters and a launch film, made in a chat with versions and notes.",
  "messenger-01": "Conversations with photos, files and voice messages.",
  "mail-01": "An inbox to work through, with the open thread beside it.",
  "calendar-app-01": "A week to plan, and the next event ready to join.",
  "resource-timeline-01":
    "Every room's day at a glance, and the next free one.",
  "board-01": "Tickets on a board, with each one open beside it.",
  "automation-01": "A workflow of AI and app steps, with a test run to watch.",
  "diagram-01":
    "Shapes, tables and the lines between them, drawn and exported.",
  "whiteboard-01": "A board for sketches, notes and pictures, drawn by hand.",
  "wireframe-01":
    "Screens of real components, linked, played and copied as code.",
  "settings-01": "Workspace settings that save as you change them.",
  "members-01": "Roles, invitations and seats for a team.",
  "billing-01": "The plan, usage against each limit, and invoices.",
  "onboarding-01": "A first run in a few choices, previewed as you go.",
  "sign-in-01": "Company providers, or an email and password.",
  "sign-up-01": "An account in one form, then a check-your-email screen.",
  "forgot-password-01": "An email, a six-digit code and a new password.",
}

export function getBlockSummary(name: string, description: string) {
  return SUMMARIES[name] ?? `${description.split(/[:.]/)[0]}.`
}
