// Starts apps/web/scripts/watch-registry.mts from a dev server's config, for the demos that run
// the compiled registry: Metro (React Native) and Vite (React, Tauri). It
// builds before the first bundle, so a pull or an edit never shows stale
// components, then leaves a watcher that rebuilds on a change and exits with
// the server. CommonJS, so Metro's config can require it.

const { spawn, spawnSync } = require("node:child_process")
const path = require("node:path")

// Set in the server that started a watcher, so its children don't start more.
const MARKER = "FABRICATOR_REGISTRY_WATCH"

/**
 * @param {string} web apps/web
 * @param {string[]} args watch-registry.mts targets: --style <id>, --native
 * @param {{ watch: boolean }} options false for a one-off build (vite build)
 */
function startRegistryWatch(web, args, { watch }) {
  if (process.env[MARKER]) return
  process.env[MARKER] = String(process.pid)
  const script = path.join(web, "scripts/watch-registry.mts")
  const first = spawnSync("bun", [script, ...args, "--once"], {
    cwd: web,
    stdio: ["ignore", "inherit", "inherit"],
  })
  if (first.error) {
    console.warn(
      `[registry] ${first.error.message}: the demo runs what was compiled last.`
    )
    return
  }
  if (!watch) return
  const watcher = spawn(
    "bun",
    [script, ...args, "--watch-only", "--parent", String(process.pid)],
    { cwd: web, stdio: ["ignore", "inherit", "inherit"] }
  )
  // The watcher polls for this process and exits with it; it doesn't keep it.
  watcher.unref()
  process.on("exit", () => watcher.kill())
}

module.exports = { startRegistryWatch }
