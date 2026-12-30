import type {
  BrowserPage,
  BrowserState,
  BrowserTab,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"

// The sample: Ada's three spaces at Acme. Its pages are blocks of the library
// this browser comes from, so every tab opens an app that works.

export type SamplePage = BrowserPage & { description: string }

const PREVIEWS = "/view/base-fabricator"

const PAGES = {
  mail: {
    address: `${PREVIEWS}/mail-01`,
    title: "Inbox",
    icon: "mail",
    description: "Email with folders, threads and a composer.",
  },
  calendar: {
    address: `${PREVIEWS}/calendar-app-01`,
    title: "Calendar",
    icon: "calendar",
    description: "Everyone's week, with events that drag to a new time.",
  },
  chat: {
    address: `${PREVIEWS}/team-chat-01`,
    title: "Team chat",
    icon: "chat",
    description: "Channels, threads and direct messages.",
  },
  budget: {
    address: `${PREVIEWS}/finance-01`,
    title: "Budget",
    icon: "chart",
    description: "Money in, money out and what's left of the quarter.",
  },
  board: {
    address: `${PREVIEWS}/boards-01`,
    title: "Launch board",
    icon: "board",
    description: "Lists of cards for the launch, and who has each one.",
  },
  sketch: {
    address: `${PREVIEWS}/sketch-01`,
    title: "Homepage sketch",
    icon: "pencil",
    description: "The new homepage, drawn by hand.",
  },
  film: {
    address: "/media/video/pottery-wheel.mp4",
    title: "Launch film",
    icon: "film",
    description: "The first cut of the launch film.",
  },
  workspace: {
    address: `${PREVIEWS}/saas-01`,
    title: "Everything we still have to decide before the launch on Thursday",
    icon: "page",
    description: "Notes, tasks and files for the launch, in one workspace.",
  },
  copilot: {
    address: `${PREVIEWS}/copilot-01`,
    title: "Copilot",
    icon: "spark",
    description: "An assistant beside a table of leads.",
  },
  social: {
    address: `${PREVIEWS}/social-01`,
    title: "Social",
    icon: "people",
    description: "What the people you follow are saying.",
  },
  video: {
    address: `${PREVIEWS}/video-01`,
    title: "Video",
    icon: "play",
    description: "Films, channels and what to watch next.",
  },
  messages: {
    address: `${PREVIEWS}/messenger-01`,
    title: "Messages",
    icon: "chat",
    description: "Chats with friends and family.",
  },
  trip: {
    address: `${PREVIEWS}/landing-03`,
    title: "Trip planner",
    icon: "map",
    description: "A day out that changes when the weather does.",
  },
  code: {
    address: `${PREVIEWS}/ide-01`,
    title: "Code",
    icon: "code",
    description: "The project's files, tests and next commit.",
  },
  agent: {
    address: `${PREVIEWS}/agent-01`,
    title: "Agent",
    icon: "spark",
    description: "A coding agent, its plan and its changes.",
  },
  diagram: {
    address: `${PREVIEWS}/diagram-01`,
    title: "System diagram",
    icon: "diagram",
    description: "How the services talk to each other.",
  },
  automation: {
    address: `${PREVIEWS}/automation-01`,
    title: "Automations",
    icon: "flow",
    description: "What happens by itself when a lead signs up.",
  },
  studio: {
    address: `${PREVIEWS}/studio-01`,
    title: "Studio",
    icon: "pencil",
    description: "Pictures and films, made from a sentence.",
  },
  docs: {
    address: "https://fabricator.sharphaw.com/docs/components",
    title: "Components",
    icon: "page",
    description: "Every component, with its docs.",
  },
  // It answers "no" to being shown in another page, to show what that's like.
  repository: {
    address: "https://github.com/",
    title: "Repository",
    description: "The project's code and its open changes.",
  },
} satisfies Record<string, SamplePage>

type PageId = keyof typeof PAGES

export const SAMPLE_PAGES: readonly SamplePage[] = Object.values(PAGES)

/** A tab for each page, named after it. */
function createTabs(kept: readonly PageId[], open: readonly PageId[]) {
  const createTab = (id: PageId, isKept: boolean): [string, BrowserTab] => {
    const { address, title, icon }: SamplePage = PAGES[id]
    const page = { address, title, icon }
    return [id, { id, trail: [page], at: 0, home: isKept ? page : undefined }]
  }
  return Object.fromEntries([
    ...kept.map((id) => createTab(id, true)),
    ...open.map((id) => createTab(id, false)),
  ])
}

export const createSampleState = (): BrowserState => ({
  spaceId: "work",
  closed: [],
  tabs: createTabs(
    [
      "mail",
      "calendar",
      "chat",
      "budget",
      "board",
      "sketch",
      "film",
      "social",
      "video",
      "messages",
      "trip",
      "code",
      "agent",
      "diagram",
      "studio",
    ],
    ["workspace", "copilot", "docs", "automation", "repository"]
  ),
  spaces: [
    {
      id: "work",
      name: "Work",
      color: "#6272f5",
      pinned: ["mail", "calendar", "chat"],
      kept: [
        {
          kind: "folder",
          id: "launch",
          name: "Launch",
          isOpen: true,
          tabIds: ["board", "sketch", "film"],
        },
        { kind: "tab", id: "budget" },
      ],
      open: ["workspace", "copilot"],
      activeId: "chat",
      pair: null,
    },
    {
      id: "personal",
      name: "Personal",
      color: "#f26d4f",
      pinned: ["social", "video", "messages"],
      kept: [
        {
          kind: "folder",
          id: "weekend",
          name: "Weekend",
          isOpen: true,
          tabIds: ["trip"],
        },
      ],
      open: ["docs"],
      activeId: "social",
      pair: null,
    },
    {
      id: "build",
      name: "Build",
      color: "#22a887",
      pinned: ["code", "agent"],
      kept: [
        { kind: "tab", id: "diagram" },
        { kind: "tab", id: "studio" },
      ],
      open: ["automation", "repository"],
      activeId: "code",
      pair: null,
    },
  ],
})
