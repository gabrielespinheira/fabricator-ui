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

// What a block is about, in the gallery's order. A block sits in its first one.
export const BLOCK_TOPICS = [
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
  { id: "marketing", title: "Marketing" },
] as const

type BlockTopic = (typeof BLOCK_TOPICS)[number]["id"]

// The gallery's filters: the screens of a product, and the pages that sell it.
export const BLOCK_CATEGORIES = [
  { id: "application", title: "Application" },
  { id: "marketing", title: "Marketing" },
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

function isBlockTopic(value: string | undefined): value is BlockTopic {
  return BLOCK_TOPICS.some(({ id }) => id === value)
}

export function getBlockCategory({ categories }: Categorized) {
  const [topic] = categories
  if (!isBlockTopic(topic)) return undefined
  const categoryId = topic === "marketing" ? "marketing" : "application"
  return BLOCK_CATEGORIES.find(({ id }) => id === categoryId)
}

/**
 * The screen blocks in the gallery's order. The App Shell starters have no
 * topic here: they are documented with App Shell.
 */
export function orderBlocks<T extends Categorized>(blocks: readonly T[]) {
  return BLOCK_TOPICS.flatMap(({ id }) =>
    blocks.filter((block) => block.categories[0] === id)
  )
}

export function filterBlocks<T extends Categorized>(
  blocks: readonly T[],
  filter: BlockFilter
) {
  if (filter === ALL_BLOCKS) return [...blocks]
  return blocks.filter((block) => getBlockCategory(block)?.id === filter)
}

// What each screen is for. A block's own description lists what is on it, in
// two or three lines: too long for a card.
const SUMMARIES: Record<string, string> = {
  "saas-01": "Thirteen apps over the same records, from chat to charts.",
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
  "auth-01": "Sign in, sign up, email codes and password resets.",
  "landing-01": "A CRM that sells itself by letting people use it.",
  "landing-02": "A bank with a card to freeze and fees to check yourself.",
  "landing-03": "A trip planner whose day changes when the weather does.",
}

export function getBlockSummary(name: string, description: string) {
  return SUMMARIES[name] ?? `${description.split(/[:.]/)[0]}.`
}
