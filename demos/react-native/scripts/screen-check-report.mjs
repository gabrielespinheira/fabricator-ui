// What the screen check (`bun run demo react-native:check`) makes of each device's run:
// the logs every screen sent, and React Native's own entries in the device's
// native log (an iOS simulator's log stream, an Android device's logcat), filed
// under the screen that was open. Pure, for its tests.

const REACT_NATIVE_LOG = "com.facebook.react.log"
const ANDROID_CRASH = "AndroidRuntime"

const LEVELS = { Error: "error", Fault: "fault" }

/** One entry of `log stream --style ndjson`, or null for anything else. */
export function parseNativeLog(line) {
  if (!line.startsWith("{")) return null
  const entry = JSON.parse(line)
  if (typeof entry.eventMessage !== "string") return null
  const [date, time] = entry.timestamp.split(" ")
  return {
    time: Date.parse(`${date}T${time.replace(/\+0000$/, "Z")}`),
    subsystem: entry.subsystem,
    category: entry.category,
    level: LEVELS[entry.messageType] ?? "other",
    message: entry.eventMessage,
  }
}

// `adb logcat -v epoch`: seconds since 1970, process, thread, level, tag, message.
const LOGCAT_LINE =
  /^\s*(\d+\.\d+)\s+(\d+)\s+(\d+)\s+([VDIWEF])\s+([^:]*?)\s*: (.*)$/
const LOGCAT_LEVELS = { W: "warning", E: "error", F: "fault" }

/** React Native's tag for its native side, its JavaScript console, and a crash. */
function getAndroidSource(tag, level) {
  if (tag === "ReactNativeJS") {
    return { subsystem: REACT_NATIVE_LOG, category: "javascript" }
  }
  if (tag.includes("ReactNative")) {
    return { subsystem: REACT_NATIVE_LOG, category: "native" }
  }
  if (tag === ANDROID_CRASH && level === "E") {
    return { subsystem: ANDROID_CRASH, category: "crash" }
  }
  return { subsystem: tag, category: "native" }
}

/** One line of `adb logcat -v epoch`, or null for anything else. */
export function parseAndroidLog(line) {
  const match = LOGCAT_LINE.exec(line)
  if (!match) return null
  const [, seconds, process, thread, level, tag, message] = match
  const source = getAndroidSource(tag, level)
  return {
    time: Math.round(Number(seconds) * 1000),
    process: Number(process),
    thread: Number(thread),
    ...source,
    level:
      source.category === "crash" ? "fault" : (LOGCAT_LEVELS[level] ?? "other"),
    message,
  }
}

// Logcat prints each line of a message, a crash's stack among them, as its
// own entry, a few milliseconds apart.
const SAME_MESSAGE_MS = 100

/** Entries with one message's lines joined back together. */
export function joinAndroidLogs(entries) {
  const joined = []
  for (const entry of entries) {
    const last = joined.at(-1)
    if (
      last &&
      last.process === entry.process &&
      last.thread === entry.thread &&
      last.subsystem === entry.subsystem &&
      last.level === entry.level &&
      entry.time - last.lastTime <= SAME_MESSAGE_MS
    ) {
      last.message += `\n${entry.message}`
      last.lastTime = entry.time
    } else {
      joined.push({ ...entry, lastTime: entry.time })
    }
  }
  return joined.map(({ lastTime: _, ...entry }) => entry)
}

/** Each entry under the screen that was open when it was logged. */
export function attributeNativeLogs(screens, entries) {
  return entries.map((entry) => {
    const open = screens.filter((screen) => screen.startedAt <= entry.time)
    return { path: open.at(-1)?.path ?? "launch", entry }
  })
}

/**
 * React Native's errors from native code (a view that isn't registered, a
 * native module that throws) and Android crashes. The JavaScript side's errors
 * reach the screen's own logs, and the system's frameworks log errors of their
 * own all the time.
 */
function isNativeProblem(entry) {
  if (entry.level !== "error" && entry.level !== "fault") return false
  if (entry.subsystem === ANDROID_CRASH) return true
  return entry.subsystem === REACT_NATIVE_LOG && entry.category !== "javascript"
}

// Expo's native logger marks each line with its level.
const LEVEL_MARKER = /^(?:🟡|🔴|🟢|🔵|⚪️|⚪) ?/gmu
const ADDRESS = /0x[0-9a-f]{6,}/gi

/** A message as one issue: without the level marker or memory addresses. */
function normalizeMessage(message) {
  return message.replace(LEVEL_MARKER, "").replace(ADDRESS, "0x…").trim()
}

/** One issue per device, screen and message, with how often it came up. */
function collect(rawIssues) {
  const byKey = new Map()
  const issues = rawIssues.map((issue) => ({
    ...issue,
    message: normalizeMessage(issue.message),
  }))
  for (const issue of issues) {
    const key = `${issue.device}\n${issue.path}\n${issue.message}`
    const found = byKey.get(key)
    if (found) found.count += 1
    else byKey.set(key, { ...issue, count: 1 })
  }
  return [...byKey.values()]
}

/**
 * Errors fail the check; warnings are listed, and fail it when strict. A device
 * that stopped reporting fails it at the screen it stopped on.
 */
export function judgeScreenCheck({ devices, strict = false }) {
  const errors = []
  const warnings = []
  for (const device of devices) {
    for (const screen of device.screens) {
      for (const log of screen.logs) {
        const issue = {
          device: device.name,
          path: screen.path,
          message: log.message,
        }
        if (log.level === "error" || strict) errors.push(issue)
        else warnings.push(issue)
      }
    }
    for (const { path, entry } of attributeNativeLogs(
      device.screens,
      device.native.filter(isNativeProblem)
    )) {
      errors.push({ device: device.name, path, message: entry.message })
    }
    if (device.stopped) {
      errors.push({
        device: device.name,
        path: device.stopped.path,
        message: device.stopped.reason,
      })
    }
  }
  return { failures: collect(errors), warnings: collect(warnings) }
}
