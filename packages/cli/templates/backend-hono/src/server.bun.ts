import { app } from "./app"

const port = Number(process.env.PORT ?? __API_PORT__)

console.log(`API running at http://127.0.0.1:${port}`)

export default { port, fetch: app.fetch }
