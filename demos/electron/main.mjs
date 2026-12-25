// The Electron demo: one window over the website's
// /desktop route. macOS gets the traffic lights inset beside the sidebar
// toggle and the sidebar material behind a transparent page; Windows and
// Linux get their window buttons drawn over the page (titleBarOverlay).
// Keep the light position in step with getTrafficLights in
// apps/web/app/(view)/app-shell/_lib/options.ts.
// The main process also runs the agent runtime for the page's Agents tab.
import { mkdir } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { app, BrowserWindow, ipcMain, nativeTheme, shell } from "electron"

const PAGE_URL =
  process.env.FABRICATOR_DESKTOP_URL ?? "http://localhost:4000/desktop"
const isMac = process.platform === "darwin"
const directory = path.dirname(fileURLToPath(import.meta.url))

app.setName("Fabricator UI")

/**
 * Starts the agent runtime (the agent-runtime item, which
 * scripts/build-runtime.ts bundles) on a free loopback port. It runs the
 * agent CLIs installed here, Claude Code, Codex and the rest, each on its own
 * login, in a folder of their own unless FABRICATOR_AGENT_WORKSPACE names one.
 */
async function startAgents() {
  const workspace =
    process.env.FABRICATOR_AGENT_WORKSPACE ??
    path.join(app.getPath("userData"), "Agent workspace")
  try {
    const { startAgentRuntime } = await import("./dist/agent-runtime.mjs")
    await mkdir(workspace, { recursive: true })
    const { url, close } = await startAgentRuntime({ workspace, port: 0 })
    return { url, workspace, close }
  } catch (error) {
    console.error("The agent runtime didn't start.", error)
    return undefined
  }
}

let agents = Promise.resolve(undefined)

function createWindow() {
  const window = new BrowserWindow({
    title: "Fabricator UI",
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: isMac ? "hiddenInset" : "hidden",
    ...(isMac
      ? {
          trafficLightPosition: { x: 16, y: 23 },
          vibrancy: "sidebar",
          visualEffectState: "followWindow",
          backgroundColor: "#00000000",
        }
      : { titleBarOverlay: true }),
    webPreferences: {
      preload: path.join(directory, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
    },
  })

  // Links that leave the example (the docs) open in the default browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      void shell.openExternal(url)
    }
    return { action: "deny" }
  })

  void window.loadURL(PAGE_URL)
}

// The page reports its theme, so the native material matches it.
ipcMain.on("fabricator:appearance", (_event, appearance) => {
  if (appearance === "light" || appearance === "dark") {
    nativeTheme.themeSource = appearance
  }
})

// The Agents tab asks where the runtime listens, and which folder it edits.
ipcMain.handle("fabricator:agent-runtime", async () => {
  const runtime = await agents
  return runtime && { url: runtime.url, workspace: runtime.workspace }
})

// The page moves the lights to fit its layout: a titlebar row is shorter.
ipcMain.on("fabricator:traffic-lights", (event, position) => {
  if (!isMac) return
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return
  BrowserWindow.fromWebContents(event.sender)?.setWindowButtonPosition({
    x: position.x,
    y: position.y,
  })
})

app.whenReady().then(() => {
  agents = startAgents()
  createWindow()
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on("window-all-closed", () => {
  app.quit()
})

// Stops every agent the runtime started, so no CLI outlives the app, giving
// up after a few seconds so quitting never hangs. With no session open the
// runtime closes before will-quit returns, and Electron ignores a quit asked
// for then, so the quit waits for a later task.
const CLOSE_TIMEOUT_MS = 5000
let hasStoppedAgents = false
app.on("will-quit", (event) => {
  if (hasStoppedAgents) return
  event.preventDefault()
  const timeout = new Promise((resolve) => {
    setTimeout(resolve, CLOSE_TIMEOUT_MS)
  })
  void Promise.race([agents.then((runtime) => runtime?.close()), timeout])
    .catch(() => undefined)
    .finally(() => {
      hasStoppedAgents = true
      setTimeout(() => app.quit(), 0)
    })
})
