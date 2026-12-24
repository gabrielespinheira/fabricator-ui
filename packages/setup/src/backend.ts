// What a backend in packages/backend binds and what the apps read to reach it.
// The page shows these and the CLI writes them, so both come from here.

import type { Backend, Framework } from "./setup"

const SLOTS = 40
const FIRST_PORT = 21_000
const SLOT_SIZE = 100

/** FNV-1a: stable across runs and platforms, unlike a random port. */
function hashName(name: string) {
  let hash = 0x81_1c_9d_c5
  for (const char of name) {
    hash ^= char.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01_00_01_93) >>> 0
  }
  return hash
}

export type BackendPorts = {
  /** Hono's server. */
  api: number
  /** Convex's backend, its HTTP actions and its dashboard. */
  convex: number
  convexSite: number
  convexDashboard: number
  /** Supabase's API gateway, Postgres, Studio and the rest of its stack. */
  supabaseApi: number
  supabaseDb: number
  supabaseShadowDb: number
  supabaseStudio: number
  supabaseMail: number
  supabaseAnalytics: number
  supabasePooler: number
  supabaseInspector: number
}

/**
 * Each project gets its own block of 100 ports, chosen by its name, so two
 * projects run side by side. The blocks sit between 21000 and 24999: under
 * Linux's ephemeral range and clear of the apps' own ports (3000, 5173, 8081,
 * 1420-1422).
 */
export function getBackendPorts(projectName: string): BackendPorts {
  const base = FIRST_PORT + (hashName(projectName) % SLOTS) * SLOT_SIZE
  return {
    api: base,
    convex: base + 10,
    convexSite: base + 11,
    convexDashboard: base + 12,
    supabaseShadowDb: base + 20,
    supabaseApi: base + 21,
    supabaseDb: base + 22,
    supabaseStudio: base + 23,
    supabaseMail: base + 24,
    supabaseAnalytics: base + 27,
    supabasePooler: base + 29,
    supabaseInspector: base + 30,
  }
}

/** The prefix a framework exposes to code that runs in the browser or app. */
export function getPublicEnvPrefix(framework: Framework) {
  if (framework === "next") return "NEXT_PUBLIC_"
  if (framework === "astro") return "PUBLIC_"
  if (framework === "expo") return "EXPO_PUBLIC_"
  return "VITE_"
}

/**
 * The Supabase CLI gives every local stack the same publishable key, the
 * public key that replaced the anon JWT. A hosted project has its own.
 */
export const SUPABASE_LOCAL_PUBLISHABLE_KEY =
  "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH"

export type BackendEnv = Record<string, string>

/** The variables an app reads, unprefixed: BACKEND_URL and, for Supabase, its key. */
export function getBackendEnv(
  backend: Exclude<Backend, "none">,
  projectName: string
): BackendEnv {
  const ports = getBackendPorts(projectName)
  if (backend === "convex") {
    return { BACKEND_URL: `http://127.0.0.1:${ports.convex}` }
  }
  if (backend === "supabase") {
    return {
      BACKEND_URL: `http://127.0.0.1:${ports.supabaseApi}`,
      BACKEND_KEY: SUPABASE_LOCAL_PUBLISHABLE_KEY,
    }
  }
  return { BACKEND_URL: `http://127.0.0.1:${ports.api}` }
}

/** The same variables with the app's public prefix, as its .env.local holds them. */
export function getAppBackendEnv(
  backend: Exclude<Backend, "none">,
  projectName: string,
  framework: Framework
): BackendEnv {
  const prefix = getPublicEnvPrefix(framework)
  return Object.fromEntries(
    Object.entries(getBackendEnv(backend, projectName)).map(([key, value]) => [
      `${prefix}${key}`,
      value,
    ])
  )
}

/** Where a person opens the backend's own UI, if it has one. */
export function getBackendDashboardUrl(
  backend: Exclude<Backend, "none">,
  projectName: string
) {
  const ports = getBackendPorts(projectName)
  if (backend === "convex") return `http://127.0.0.1:${ports.convexDashboard}`
  if (backend === "supabase") return `http://127.0.0.1:${ports.supabaseStudio}`
  return null
}
