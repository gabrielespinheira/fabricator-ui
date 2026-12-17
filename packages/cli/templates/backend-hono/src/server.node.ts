import { serve } from "@hono/node-server"

import { app } from "./app"

const port = Number(process.env.PORT ?? __API_PORT__)

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API running at http://127.0.0.1:${info.port}`)
})
