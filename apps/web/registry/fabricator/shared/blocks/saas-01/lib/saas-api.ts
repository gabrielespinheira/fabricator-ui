import { type SaasApp } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

/** What the workspace asks its server for: each app's records, Home's,
 * and the sidebar's counts and pages. */
export type SaasQuery = Exclude<SaasApp, "home"> | "sidebar" | SaasHomeQuery

/** Home asks for each row of cards on its own, so the quick ones don't wait. */
export type SaasHomeQuery = "day" | "renewal" | "activity"

export const HOME_QUERIES: SaasHomeQuery[] = ["day", "renewal", "activity"]

/** In milliseconds: about what a busy production database takes. */
const LATENCY: Record<SaasQuery, number> = {
  sidebar: 650,
  day: 500,
  renewal: 850,
  activity: 1150,
  board: 750,
  docs: 650,
  files: 700,
  assets: 750,
  calendar: 700,
  rooms: 750,
  messages: 600,
  mail: 700,
  support: 700,
  customers: 850,
  videos: 750,
  automations: 700,
  analytics: 950,
}

/**
 * Gets what one screen shows. The block ships its records in lib/saas-data, so
 * this only takes the time a server would. Put your request here and hand its
 * answer to the reducer; every loading and error screen already follows it.
 */
export async function loadSaas(query: SaasQuery) {
  await new Promise((resolve) => setTimeout(resolve, LATENCY[query]))
}
