// Starts Supabase's local stack in Docker and applies supabase/migrations.
// The stack keeps running after this exits; scripts/stop.mjs stops it.

import { spawnSync } from "node:child_process"
import path from "node:path"

const root = path.dirname(import.meta.dirname)
const shell = process.platform === "win32"
const apiUrl = "http://127.0.0.1:__SUPABASE_API_PORT__"
const studioUrl = "http://127.0.0.1:__SUPABASE_STUDIO_PORT__"
// The key every app's lib/backend.ts holds by default.
const appKey = "__SUPABASE_PUBLISHABLE_KEY__"

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

const info = spawnSync("docker", ["info"], { stdio: "ignore" })
if (info.error) fail("Supabase runs in Docker, and Docker isn't installed: https://docs.docker.com/get-docker/")
if (info.status !== 0) fail("Supabase runs in Docker, and Docker isn't running. Start it, then run this again.")

const start = spawnSync("supabase", ["start", "--output", "pretty"], {
  cwd: root,
  stdio: "inherit",
  shell,
})
if (start.status !== 0) fail("Couldn't start Supabase. See the output above.")

const status = spawnSync("supabase", ["status", "--output", "env"], {
  cwd: root,
  encoding: "utf8",
  shell,
})
const stackKey = /^PUBLISHABLE_KEY="?([^"\n]+)"?$/m.exec(status.stdout ?? "")?.[1]
if (stackKey && stackKey !== appKey) {
  console.warn(
    `\nThis stack's publishable key differs from the one in the apps. Set each app's BACKEND_KEY variable to:\n${stackKey}\n`
  )
}

console.log(`\nSupabase is running at ${apiUrl}. Studio: ${studioUrl}`)
console.log("New migration? Apply it with `supabase migration up` in packages/backend.\n")

// Stay up so the task runner shows the backend as running. Stopping this
// leaves the stack up, which makes the next start quick.
function leave() {
  console.log("\nSupabase keeps running. `backend:stop` stops it.")
  process.exit(0)
}
process.on("SIGINT", leave)
process.on("SIGTERM", leave)
setInterval(() => {}, 1 << 30)
