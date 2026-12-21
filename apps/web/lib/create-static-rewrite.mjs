// /create renders at request time, so a shared link's step and choices are in
// the HTML and nothing shifts when it hydrates. The plain page, with none of
// the wizard's keys, is the same for everyone: this rewrite serves it
// prerendered from /create/start, so most visits never reach a function.
//
// Every query key the wizard reads: `step`, then setupParsers and
// playgroundParsers. lib/create-static-rewrite.test.ts fails when they drift.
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

/** A `beforeFiles` rewrite: it has to run before the /create page matches. */
export const createStaticRewrite = {
  source: "/create",
  missing: CREATE_URL_KEYS.map((key) => ({ type: "query", key })),
  destination: "/create/start",
}
