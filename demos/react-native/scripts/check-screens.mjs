// Opens every component demo and screen block in the example, on an iPhone
// and an iPad simulator or on an Android device, and fails on what they log:
// errors the app sees (console errors, uncaught errors, render errors) and
// React Native's own errors in the device's native log (a native view that
// isn't registered, an Android crash). Warnings are listed, and fail the check
// with --strict.
//
//   bun run demo react-native:check [--platform ios|android]
//     [--device <name, udid or serial>]... [--scope all|components|blocks]
//     [--settle <ms>] [--strict]
//
// The app must be built on each device first (bun run demo react-native:ios,
// react-native:ipad, react-native:android). Android uses a connected device or
// a running emulator, or boots the first one in Android Studio's Device
// Manager. Reuses a running Metro, or starts one for the run.
import { execFileSync, spawn, spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import http from "node:http"
import { homedir } from "node:os"
import path from "node:path"
import readline from "node:readline"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"

import { getAndroidEnvironment } from "./android-environment.mjs"
import { pickIpad, pickIphone } from "./pick-simulator.mjs"
import {
  joinAndroidLogs,
  judgeScreenCheck,
  parseAndroidLog,
  parseNativeLog,
} from "./screen-check-report.mjs"

const IOS_BUNDLE_ID = "app.fabricator-ui.mobile"
const ANDROID_PACKAGE = "app.fabricator_ui.mobile"
const METRO_PORT = 8081
const METRO_URL = `http://localhost:${METRO_PORT}/status`
const SCOPES = ["all", "components", "blocks"]
const PLATFORMS = ["ios", "android"]
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

// The first screen waits for Metro to bundle the app; each one after that has
// this long to report before the device counts as stopped.
const START_TIMEOUT_MS = 180_000
const BOOT_TIMEOUT_MS = 180_000
const SCREEN_TIMEOUT_MS = 30_000
const LINK_RETRY_MS = 4_000
const MESSAGE_WIDTH = 200

const { values: options } = parseArgs({
  options: {
    platform: { type: "string", default: "ios" },
    device: { type: "string", multiple: true },
    scope: { type: "string", default: "all" },
    settle: { type: "string" },
    strict: { type: "boolean", default: false },
  },
})

if (!SCOPES.includes(options.scope)) {
  throw new Error(`Unknown --scope ${options.scope}. Use ${SCOPES.join(", ")}.`)
}
if (!PLATFORMS.includes(options.platform)) {
  throw new Error(
    `Unknown --platform ${options.platform}. Use ${PLATFORMS.join(" or ")}.`
  )
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Reads a command's lines and returns how to stop it. */
function streamLines(command, args, onLine) {
  const stream = spawn(command, args)
  readline.createInterface({ input: stream.stdout }).on("line", onLine)
  return () => stream.kill()
}

// iOS simulators, through simctl.

function simctl(...args) {
  return execFileSync("xcrun", ["simctl", ...args], { encoding: "utf8" })
}

function getIosDevices() {
  const { devices } = JSON.parse(simctl("list", "devices", "available", "-j"))
  if (options.device) {
    const all = Object.values(devices).flat()
    return options.device.map((wanted) => {
      const found = all.find(
        (device) => device.udid === wanted || device.name === wanted
      )
      if (!found) throw new Error(`No simulator named ${wanted}.`)
      return found
    })
  }
  const picked = [pickIphone(devices), pickIpad(devices)].filter(Boolean)
  if (picked.length === 0) {
    throw new Error("No iPhone or iPad simulator. Add one in Xcode.")
  }
  return picked
}

function prepareIosDevice(device) {
  if (device.state !== "Booted") {
    console.log(`Booting ${device.name}…`)
    simctl("boot", device.udid)
  }
  simctl("bootstatus", device.udid, "-b")
  try {
    simctl("get_app_container", device.udid, IOS_BUNDLE_ID)
  } catch {
    const command = device.deviceTypeIdentifier.includes("iPad")
      ? `bun run demo react-native:ipad --device "${device.name}"`
      : "bun run demo react-native:ios"
    throw new Error(
      `The example isn't installed on ${device.name}. Build it there first: ${command}`
    )
  }
}

/** React Native's entries in the simulator's log, while the check runs. */
function streamIosLog(device) {
  const entries = []
  const stop = streamLines(
    "xcrun",
    [
      "simctl",
      "spawn",
      device.udid,
      "log",
      "stream",
      "--style",
      "ndjson",
      "--predicate",
      'process == "FabricatorUI" AND subsystem == "com.facebook.react.log"',
    ],
    (line) => {
      const entry = parseNativeLog(line)
      if (entry) entries.push(entry)
    }
  )
  return { stop: () => (stop(), entries) }
}

function getIosTargets() {
  const devices = getIosDevices()
  devices.forEach(prepareIosDevice)
  return devices.map((device) => ({
    id: device.udid,
    name: device.name,
    connect: () => {},
    launch: () =>
      simctl(
        "launch",
        "--terminate-running-process",
        device.udid,
        IOS_BUNDLE_ID
      ),
    openLink: (link) => simctl("openurl", device.udid, link),
    streamLog: () => streamIosLog(device),
  }))
}

// Android devices and emulators, through adb.

function readAndroidEnvironment() {
  return getAndroidEnvironment({
    env: process.env,
    platform: process.platform,
    home: homedir(),
    hasDirectory: existsSync,
    findJdk: () => null,
  })
}

function createAdb(sdk) {
  const adbPath = path.join(sdk, "platform-tools/adb")
  return (serial, ...args) =>
    execFileSync(adbPath, serial ? ["-s", serial, ...args] : args, {
      encoding: "utf8",
      // `am start` warns when the app is already open.
      stdio: ["ignore", "pipe", "pipe"],
    }).trim()
}

/** Connected devices and running emulators, with their AVD or model name. */
function listAndroidDevices(adb) {
  return adb(null, "devices")
    .split("\n")
    .slice(1)
    .map((line) => line.split(/\s+/))
    .filter(([, state]) => state === "device")
    .map(([serial]) => {
      const name = serial.startsWith("emulator-")
        ? adb(serial, "emu", "avd", "name").split("\n")[0].trim()
        : adb(serial, "shell", "getprop", "ro.product.model")
      return { serial, name }
    })
}

async function bootEmulator(adb, sdk, avd) {
  console.log(`Booting ${avd}…`)
  const emulator = path.join(sdk, "emulator/emulator")
  spawn(emulator, ["-avd", avd], { detached: true, stdio: "ignore" }).unref()
  for (let elapsed = 0; elapsed < BOOT_TIMEOUT_MS; elapsed += 2000) {
    await wait(2000)
    const device = listAndroidDevices(adb).find(({ name }) => name === avd)
    if (
      device &&
      adb(device.serial, "shell", "getprop", "sys.boot_completed") === "1"
    ) {
      return device
    }
  }
  throw new Error(`${avd} didn't boot.`)
}

async function getAndroidDevices(adb, sdk) {
  const running = listAndroidDevices(adb)
  const avds = () =>
    spawnSync(path.join(sdk, "emulator/emulator"), ["-list-avds"], {
      encoding: "utf8",
    })
      .stdout.split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("INFO"))
  if (options.device) {
    const devices = []
    for (const wanted of options.device) {
      const found = running.find(
        ({ serial, name }) => serial === wanted || name === wanted
      )
      if (found) devices.push(found)
      else if (avds().includes(wanted)) {
        devices.push(await bootEmulator(adb, sdk, wanted))
      } else throw new Error(`No Android device or emulator named ${wanted}.`)
    }
    return devices
  }
  if (running.length > 0) return running.slice(0, 1)
  const [first] = avds()
  if (!first) {
    throw new Error("No Android device or emulator. Add one in Android Studio.")
  }
  return [await bootEmulator(adb, sdk, first)]
}

/** React Native's entries and crashes in the device's logcat, while the check runs. */
function streamAndroidLog(adbPath, device) {
  const entries = []
  const since = (Date.now() / 1000).toFixed(3)
  const stop = streamLines(
    adbPath,
    ["-s", device.serial, "logcat", "-v", "epoch", "-T", since, "*:W"],
    (line) => {
      const entry = parseAndroidLog(line)
      if (entry) entries.push(entry)
    }
  )
  return { stop: () => (stop(), joinAndroidLogs(entries)) }
}

async function getAndroidTargets() {
  const env = readAndroidEnvironment()
  const sdk = env.ANDROID_HOME
  const adb = createAdb(sdk)
  const devices = await getAndroidDevices(adb, sdk)
  const isInstalled = (serial) => {
    try {
      return adb(serial, "shell", "pm", "path", ANDROID_PACKAGE) !== ""
    } catch {
      return false
    }
  }
  for (const device of devices) {
    if (!isInstalled(device.serial)) {
      throw new Error(
        `The example isn't installed on ${device.name}. Build it there first: bun run demo react-native:android`
      )
    }
  }
  return devices.map((device) => ({
    id: device.serial,
    name: device.name,
    // The app reaches Metro and the report server on the computer's localhost.
    connect: (reportPort) => {
      for (const port of [METRO_PORT, reportPort]) {
        adb(device.serial, "reverse", `tcp:${port}`, `tcp:${port}`)
      }
    },
    launch: () => {
      adb(device.serial, "shell", "am", "force-stop", ANDROID_PACKAGE)
      adb(
        device.serial,
        "shell",
        "am",
        "start",
        "-n",
        `${ANDROID_PACKAGE}/.MainActivity`
      )
    },
    // adb runs the command through the device's shell: the link is quoted for
    // it, and URLSearchParams leaves no quote in it.
    openLink: (link) =>
      adb(
        device.serial,
        "shell",
        `am start -a android.intent.action.VIEW -d '${link}' ${ANDROID_PACKAGE}`
      ),
    streamLog: () =>
      streamAndroidLog(path.join(sdk, "platform-tools/adb"), device),
  }))
}

// The check.

async function isMetroRunning() {
  const response = await fetch(METRO_URL).catch(() => null)
  return (await response?.text()) === "packager-status:running"
}

/** Metro, if it isn't running yet. Returns how to stop the one it started. */
async function ensureMetro() {
  if (await isMetroRunning()) return () => {}
  console.log("Starting Metro…")
  const metro = spawn(
    path.join(root, "node_modules/.bin/expo"),
    ["start", "--port", String(METRO_PORT)],
    { cwd: root, stdio: "ignore", env: { ...process.env, CI: "1" } }
  )
  for (let elapsed = 0; elapsed < START_TIMEOUT_MS; elapsed += 1000) {
    if (await isMetroRunning()) return () => metro.kill()
    await wait(1000)
  }
  metro.kill()
  throw new Error("Metro didn't start.")
}

/** Collects each device's reports; the app posts to /start, /screen and /done. */
function createReportServer() {
  const runs = new Map()
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      const report = JSON.parse(body)
      runs.get(report.device)?.onReport(request.url, report)
      response.writeHead(204).end()
    })
  })
  return { server, runs }
}

async function checkDevice(target, reportUrl, runs) {
  const run = { name: target.name, screens: [], native: [], stopped: null }
  const nativeLog = target.streamLog()
  let started = false
  let lastPath = "launch"
  let lastReport = Date.now()
  let finish
  const finished = new Promise((resolve) => (finish = resolve))
  runs.set(target.id, {
    onReport(route, report) {
      lastReport = Date.now()
      if (route === "/start") {
        started = true
        console.log(`${target.name}: checking ${report.total} screens`)
      }
      if (route === "/screen") {
        run.screens.push(report)
        lastPath = report.path
        const marks =
          report.logs.length > 0 ? ` (${report.logs.length} logs)` : ""
        console.log(
          `${target.name}: ${report.index + 1}/${report.total} ${report.path}${marks}`
        )
      }
      if (route === "/done") finish()
    },
  })

  const query = new URLSearchParams({ report: reportUrl, device: target.id })
  if (options.scope !== "all") query.set("scope", options.scope)
  if (options.settle) query.set("settle", options.settle)
  const link = `fabricator-ui://screen-check?${query}`
  target.launch()
  // The app reads the link once it has loaded: until it answers, send it again.
  const launchedAt = Date.now()
  while (!started && Date.now() - launchedAt < START_TIMEOUT_MS) {
    await wait(LINK_RETRY_MS)
    if (!started) target.openLink(link)
  }
  if (!started) {
    run.stopped = { path: "launch", reason: "the app never started the check" }
  } else {
    const stalled = new Promise((resolve) => {
      const timer = setInterval(() => {
        if (Date.now() - lastReport < SCREEN_TIMEOUT_MS) return
        clearInterval(timer)
        run.stopped = {
          path: lastPath,
          reason: `no report for ${SCREEN_TIMEOUT_MS / 1000}s after this screen: the app may have crashed or hung`,
        }
        resolve()
      }, 1000)
      finished.then(() => clearInterval(timer))
    })
    await Promise.race([finished, stalled])
  }
  // Native entries reach the stream a moment after they're logged.
  await wait(1500)
  run.native = nativeLog.stop()
  return run
}

function printIssues(title, issues) {
  if (issues.length === 0) return
  console.log(`\n${title}`)
  for (const issue of issues) {
    const times = issue.count > 1 ? ` (${issue.count}×)` : ""
    const [first = "", ...rest] = issue.message.split("\n")
    const line =
      first.length > MESSAGE_WIDTH ? `${first.slice(0, MESSAGE_WIDTH)}…` : first
    const more = rest.length > 0 ? ` (+${rest.length} lines)` : ""
    console.log(`  ${issue.device} ${issue.path}${times}\n    ${line}${more}`)
  }
}

async function main() {
  const targets =
    options.platform === "android" ? await getAndroidTargets() : getIosTargets()
  const stopMetro = await ensureMetro()
  const { server, runs } = createReportServer()
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address()
  const reportUrl = `http://localhost:${port}`
  targets.forEach((target) => target.connect(port))

  const results = await Promise.all(
    targets.map((target) => checkDevice(target, reportUrl, runs))
  )
  server.close()
  stopMetro()

  const { failures, warnings } = judgeScreenCheck({
    devices: results,
    strict: options.strict,
  })
  printIssues("Warnings", warnings)
  printIssues("Failures", failures)
  const screens = results.reduce((sum, run) => sum + run.screens.length, 0)
  console.log(
    `\n${screens} screens on ${results.map((run) => run.name).join(", ")}: ` +
      `${failures.length} failures, ${warnings.length} warnings`
  )
  process.exit(failures.length > 0 ? 1 : 0)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
