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
  /** The app it was modelled on. */
  inspiredBy?: string
}

// The gallery's filters: the screens a product is run from, whole apps, and
// the pages that sell one.
export const BLOCK_CATEGORIES = [
  { id: "dashboards", title: "Dashboards" },
  { id: "applications", title: "Applications" },
  { id: "marketing", title: "Marketing" },
] as const

type BlockCategoryId = (typeof BLOCK_CATEGORIES)[number]["id"]

// What a block is about, in the gallery's order. A block sits in its first one,
// which says which filter shows it.
export const BLOCK_TOPICS = [
  { id: "dashboard", title: "Dashboards", category: "dashboards" },
  { id: "chat", title: "Chat", category: "applications" },
  { id: "mail", title: "Email", category: "applications" },
  { id: "calendar", title: "Calendar", category: "applications" },
  { id: "projects", title: "Projects", category: "applications" },
  { id: "code", title: "Code", category: "applications" },
  { id: "video", title: "Video", category: "applications" },
  { id: "social", title: "Social", category: "applications" },
  { id: "canvas", title: "Canvas", category: "applications" },
  { id: "browser", title: "Browser", category: "applications" },
  { id: "automation", title: "Automation", category: "dashboards" },
  { id: "settings", title: "Settings and team", category: "dashboards" },
  { id: "onboarding", title: "Onboarding", category: "dashboards" },
  { id: "authentication", title: "Authentication", category: "dashboards" },
  { id: "marketing", title: "Marketing", category: "marketing" },
] as const satisfies readonly {
  id: string
  title: string
  category: BlockCategoryId
}[]

export const ALL_BLOCKS = "all"

export type BlockFilter = typeof ALL_BLOCKS | BlockCategoryId

export const BLOCK_FILTERS: BlockFilter[] = [
  ALL_BLOCKS,
  ...BLOCK_CATEGORIES.map(({ id }) => id),
]

export function isBlockFilter(value: unknown): value is BlockFilter {
  return BLOCK_FILTERS.some((filter) => filter === value)
}

type Categorized = { categories: readonly string[] }

export function getBlockCategory({ categories }: Categorized) {
  const topic = BLOCK_TOPICS.find(({ id }) => id === categories[0])
  return BLOCK_CATEGORIES.find(({ id }) => id === topic?.category)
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

type BlockDetails = {
  /**
   * What the screen is for, in one line. The block's own description lists
   * what is on it, in two or three: too long for a card.
   */
  summary: string
  // The name stays on the gallery and the block's page, never in what installs.
  inspiredBy?: string
  /** The theme its preview is drawn in, as `parseTheme` reads one. */
  theme?: string
}

const DETAILS: Record<string, BlockDetails> = {
  "saas-01": {
    summary: "Thirteen apps over the same records, from chat to charts.",
  },
  "finance-01": {
    summary: "Cash, runway and the payments waiting for approval.",
  },
  "assistant-01": {
    summary: "An AI chat that shows its work, from steps to sources.",
  },
  "agent-01": {
    summary: "A coding agent at work, from the plan to the tests and review.",
  },
  "copilot-01": {
    summary: "A copilot beside your tasks that proposes changes to apply.",
  },
  "studio-01": {
    summary:
      "Posters and a launch film, made in a chat with versions and notes.",
  },
  "messenger-01": {
    summary: "Conversations with photos, files and voice messages.",
  },
  "team-chat-01": {
    summary: "Channels, threads and reactions, opened where you left off.",
    inspiredBy: "Slack",
    theme: "primary=violet,density=compact",
  },
  "mail-01": {
    summary: "An inbox to work through, with the open thread beside it.",
  },
  "calendar-app-01": {
    summary: "A week to plan, and the next event ready to join.",
  },
  "resource-timeline-01": {
    summary: "Every room's day at a glance, and the next free one.",
  },
  "board-01": { summary: "Tickets on a board, with each one open beside it." },
  "boards-01": {
    summary: "Lists over a photo, for a move, a trip or a launch.",
    inspiredBy: "Trello",
    theme: "primary=blue,radius=small",
  },
  "social-01": {
    summary: "A feed that stays where you were reading, however much is new.",
    inspiredBy: "X",
    theme: "primary=blue,radius=xlarge",
  },
  "video-01": {
    summary: "Videos that keep playing while you look for the next one.",
    inspiredBy: "YouTube",
    theme: "primary=red,radius=large",
  },
  "browser-01": {
    summary: "Tabs in spaces: swipe, and the whole window is the next one.",
    inspiredBy: "Arc",
    theme: "radius=xlarge,motion=smooth",
  },
  "ide-01": {
    summary: "Files side by side, with their problems, tests and next commit.",
    inspiredBy: "VS Code",
    theme: "primary=blue,radius=small,density=compact,motion=snappy",
  },
  "automation-01": {
    summary: "A workflow of AI and app steps, with a test run to watch.",
  },
  "diagram-01": {
    summary: "Shapes, tables and the lines between them, drawn and exported.",
  },
  "whiteboard-01": {
    summary: "A board for sketches, notes and pictures, drawn by hand.",
  },
  "sketch-01": {
    summary: "Ideas drawn by hand, on a phone too, and shared by a link.",
    inspiredBy: "Excalidraw",
    theme: "primary=violet,radius=large",
  },
  "wireframe-01": {
    summary: "Screens of real components, linked, played and copied as code.",
  },
  "settings-01": {
    summary: "Workspace settings that save as you change them.",
  },
  "members-01": { summary: "Roles, invitations and seats for a team." },
  "billing-01": {
    summary: "The plan, usage against each limit, and invoices.",
  },
  "onboarding-01": {
    summary: "A first run in a few choices, previewed as you go.",
  },
  "auth-01": { summary: "Sign in, sign up, email codes and password resets." },
  "landing-01": {
    summary: "A CRM that sells itself by letting people use it.",
  },
  "landing-02": {
    summary: "A bank with a card to freeze and fees to check yourself.",
  },
  "landing-03": {
    summary: "A trip planner whose day changes when the weather does.",
  },
}

export function getBlockSummary(name: string, description: string) {
  return DETAILS[name]?.summary ?? `${description.split(/[:.]/)[0]}.`
}

export function getBlockInspiration(name: string) {
  return DETAILS[name]?.inspiredBy
}

export function getBlockTheme(name: string) {
  return DETAILS[name]?.theme
}
