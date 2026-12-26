// Server only. Serves the agent runtime on http://127.0.0.1:4111 for the
// folder you start it in, or the one you name:
//   bun lib/agent-runtime-serve.ts [workspace]
// AGENT_RUNTIME_PORT changes the port. Ctrl+C stops every agent it started.
import { startAgentRuntime } from "./agent-runtime"

const workspace = process.argv[2] ?? process.cwd()
const port = Number(process.env.AGENT_RUNTIME_PORT ?? 4111)
const { url, close } = await startAgentRuntime({ workspace, port })
console.log(`Agents for ${workspace} on ${url}`)

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void close().finally(() => process.exit(0))
  })
}
