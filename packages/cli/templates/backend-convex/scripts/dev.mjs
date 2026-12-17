// Starts Convex's backend and dashboard in Docker, signs the CLI in with an
// admin key it generates once, then pushes convex/ and watches it.

import { spawn, spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

const root = path.dirname(import.meta.dirname)
const envFile = path.join(root, ".env.local")
const backendUrl = "http://127.0.0.1:__CONVEX_PORT__"
const dashboardUrl = "http://127.0.0.1:__CONVEX_DASHBOARD_PORT__"

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function readEnv() {
  if (!existsSync(envFile)) return {}
  return Object.fromEntries(
    readFileSync(envFile, "utf8")
      .split("\n")
      .map((line) => /^([A-Z0-9_]+)=(.*)$/.exec(line.trim()))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.replace(/^['"]|['"]$/g, "")])
  )
}

function writeEnv(values) {
  const current = existsSync(envFile) ? readFileSync(envFile, "utf8") : ""
  const kept = current
    .split("\n")
    .filter((line) => line && !Object.keys(values).some((key) => line.startsWith(`${key}=`)))
  const added = Object.entries(values).map(([key, value]) => `${key}=${value}`)
  writeFileSync(envFile, `${[...kept, ...added].join("\n")}\n`)
}

function docker(args, options = {}) {
  return spawnSync("docker", args, { cwd: root, encoding: "utf8", ...options })
}

const info = docker(["info"], { stdio: "ignore" })
if (info.error) fail("Convex runs in Docker, and Docker isn't installed: https://docs.docker.com/get-docker/")
if (info.status !== 0) fail("Convex runs in Docker, and Docker isn't running. Start it, then run this again.")

function composeUp(env) {
  const result = docker(["compose", "up", "--detach", "--wait"], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  })
  if (result.status !== 0) fail("Couldn't start Convex in Docker. See the output above.")
}

let env = readEnv()
composeUp(env)

if (!env.CONVEX_SELF_HOSTED_ADMIN_KEY) {
  const result = docker(["compose", "exec", "-T", "backend", "./generate_admin_key.sh"])
  const key = result.stdout?.trim().split("\n").at(-1)
  if (result.status !== 0 || !key?.startsWith("convex-self-hosted|")) {
    fail("Couldn't generate Convex's admin key. See `docker compose logs backend`.")
  }
  writeEnv({ CONVEX_SELF_HOSTED_URL: backendUrl, CONVEX_SELF_HOSTED_ADMIN_KEY: key })
  env = readEnv()
  // The dashboard signs in with the new key.
  composeUp(env)
}

console.log(`\nConvex is running at ${backendUrl}. Dashboard: ${dashboardUrl}\n`)

const child = spawn("convex", ["dev"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, ...env },
  shell: process.platform === "win32",
})
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal))
}
child.on("exit", (code) => process.exit(code ?? 0))
