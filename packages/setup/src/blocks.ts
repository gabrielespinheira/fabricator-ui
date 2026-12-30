// The blocks a setup can install as pages, and the sign-in it can wire to a
// backend. `fabcli add <block>` takes any block; this list is what Get started
// and `create` offer. A website test keeps the names and routes in step with
// registry/fabricator/blocks.ts.

import type { AppChoices, Backend, Framework, ProjectSetup } from "./setup"

export const BLOCKS = [
  { value: "finance-01", label: "Dashboard", route: "/dashboard" },
  { value: "copilot-01", label: "Tasks", route: "/tasks" },
  { value: "board-01", label: "Project board", route: "/board" },
  { value: "boards-01", label: "Boards", route: "/planning" },
  { value: "calendar-app-01", label: "Calendar", route: "/calendar" },
  { value: "resource-timeline-01", label: "Room booking", route: "/rooms" },
  { value: "automation-01", label: "Automations", route: "/automations" },
  { value: "mail-01", label: "Mail", route: "/mail" },
  { value: "messenger-01", label: "Messages", route: "/messages" },
  { value: "team-chat-01", label: "Team chat", route: "/channels" },
  { value: "social-01", label: "Social feed", route: "/social" },
  { value: "video-01", label: "Videos", route: "/video" },
  { value: "assistant-01", label: "AI assistant", route: "/chat" },
  { value: "agent-01", label: "Coding agent", route: "/agent" },
  { value: "ide-01", label: "Code editor", route: "/code" },
  { value: "studio-01", label: "Creative studio", route: "/studio" },
  { value: "settings-01", label: "Settings", route: "/settings" },
  { value: "members-01", label: "Members", route: "/settings/members" },
  { value: "billing-01", label: "Billing", route: "/settings/billing" },
  { value: "onboarding-01", label: "Onboarding", route: "/onboarding" },
  { value: "diagram-01", label: "Diagrams", route: "/diagrams" },
  { value: "whiteboard-01", label: "Whiteboard", route: "/boards" },
  { value: "sketch-01", label: "Sketches", route: "/sketch" },
  { value: "wireframe-01", label: "Wireframes", route: "/wireframes" },
  { value: "browser-01", label: "Browser", route: "/browser" },
] as const
export type BlockName = (typeof BLOCKS)[number]["value"]

export const BLOCK_VALUES = BLOCKS.map(({ value }) => value) as [
  BlockName,
  ...BlockName[],
]

export function getBlock(name: BlockName) {
  return BLOCKS.find(({ value }) => value === name)!
}

/** The block `--auth` installs, and where it opens. */
export const AUTH_BLOCK = "auth-01"
export const AUTH_ROUTE = "/auth"

/** The backends with a sign-in of their own. */
export const AUTH_VALUES = ["none", "convex", "supabase"] as const
export type Auth = (typeof AUTH_VALUES)[number]
export type AuthProviderName = Exclude<Auth, "none">

export const AUTH_PROVIDERS = [
  {
    value: "convex",
    label: "Convex Auth v2",
    description: "Email and password, confirmed with a link.",
  },
  {
    value: "supabase",
    label: "Supabase Auth",
    description: "Email and password, confirmed with a code.",
  },
] as const satisfies readonly {
  value: AuthProviderName
  label: string
  description: string
}[]

export function getAuthLabel(auth: AuthProviderName) {
  return AUTH_PROVIDERS.find(({ value }) => value === auth)?.label ?? auth
}

export function isAuthBackend(backend: Backend): backend is AuthProviderName {
  return backend === "convex" || backend === "supabase"
}

/** Web apps the CLI can put a session around. */
export const AUTH_FRAMEWORKS: readonly Framework[] = [
  "next",
  "vite",
  "start",
  "react-router",
]

/** Apps the CLI writes routes for. */
export const BLOCK_FRAMEWORKS: readonly Framework[] = [
  ...AUTH_FRAMEWORKS,
  "astro",
  "expo",
]

/**
 * Why sign-in can't go with these choices, or null when it can. Give the apps
 * as chosen: a sign-in without a backend brings its own.
 */
export function getAuthSetupError(
  setup: AppChoices & Pick<ProjectSetup, "auth">
) {
  if (setup.auth === "none" || setup.project === "existing") return null
  if (setup.project === "new") {
    return "Sign-in keeps its backend in packages/backend, so it needs a monorepo. Drop --no-monorepo."
  }
  if (
    setup.framework !== "expo" &&
    !AUTH_FRAMEWORKS.includes(setup.framework)
  ) {
    return "Sign-in is set up in Next.js, Vite, TanStack Start, React Router and Expo apps. Choose one of them, or leave --auth out."
  }
  const backend = setup.backend ?? "none"
  if (backend !== "none" && backend !== setup.auth) {
    return isAuthBackend(backend)
      ? `With the ${getBackendName(backend)} backend, sign-in uses ${getAuthLabel(backend)}. Use --auth ${backend}.`
      : "Sign-in needs Convex or Supabase. Choose one of them with --backend."
  }
  return null
}

function getBackendName(backend: AuthProviderName) {
  return backend === "convex" ? "Convex" : "Supabase"
}

/** What a sign-in emails: Convex Auth sends links, Supabase codes. */
export function getAuthConfirmation(auth: AuthProviderName) {
  return auth === "convex" ? "link" : "code"
}
