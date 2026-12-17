import { Hono } from "hono"
import { cors } from "hono/cors"

// Every app calls this API through the typed client in src/client.ts. Chain
// new routes onto `app` so their types reach the client.
export const app = new Hono()
  // Any origin, for local development. Name your apps' origins before you deploy.
  .use(cors())
  // Whether the backend answers. The apps' home pages show it.
  .get("/health", (c) => c.json(true))

export type AppType = typeof app
