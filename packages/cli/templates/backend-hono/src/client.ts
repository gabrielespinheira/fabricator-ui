import { hc } from "hono/client"

import type { AppType } from "./app"

/** A client for the API, typed from its routes: `client.health.$get()`. */
export function createClient(url: string) {
  return hc<AppType>(url)
}
