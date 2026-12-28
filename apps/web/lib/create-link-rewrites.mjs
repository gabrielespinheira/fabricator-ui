// The plain /create, with none of the wizard's keys, is the same for everyone,
// so it's prerendered and most visits never reach a function. A shared link
// goes to /create/link, which renders at request time: its step and choices are
// in the HTML and nothing shifts when it hydrates.
//
// Every query key the wizard reads: `step`, then setupParsers and
// playgroundParsers. lib/create-link-rewrites.test.ts fails when they drift.
export const CREATE_URL_KEYS = [
  "step",
  "project",
  "distribution",
  "framework",
  "name",
  "web",
  "mobile",
  "mobileRuntime",
  "desktop",
  "backend",
  "auth",
  "blocks",
  "tooling",
  "runner",
  "base",
  "appShell",
  "components",
  "assistants",
  "skill",
  "stackSkills",
  "designMd",
  "agentsMd",
  "collapse",
  "peek",
  "switcher",
  "account",
  "tabs",
  "window",
  "fullscreen",
  "glass",
]

/**
 * `beforeFiles` rewrites: they have to run before the /create page matches.
 * One per key, because Vercel rejects a deploy whose route has more than 16
 * `has` or `missing` conditions.
 */
export const createLinkRewrites = CREATE_URL_KEYS.map((key) => ({
  source: "/create",
  has: [{ type: "query", key }],
  destination: "/create/link",
}))
