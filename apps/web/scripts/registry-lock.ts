// One registry build at a time in a checkout. The website's dev server, the
// demos' watchers and a hand-run build share the temporary registry/<style>
// trees and the compiled folders: two at once delete each other's files
// mid-build. The lock holds the builder's pid, so a build that died doesn't
// hold it forever.

import { promises as fs } from "node:fs"
import path from "node:path"

const DEFAULT_LOCK_PATH = path.join(
  process.cwd(),
  "node_modules/.cache/registry-build.lock"
)

function isProcessAlive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM: it runs, as another user.
    return (error as NodeJS.ErrnoException).code === "EPERM"
  }
}

function isAlreadyLocked(error: unknown) {
  return (error as NodeJS.ErrnoException).code === "EEXIST"
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function withRegistryLock<T>(
  run: () => Promise<T>,
  {
    lockPath = DEFAULT_LOCK_PATH,
    retryMs = 250,
    isAlive = isProcessAlive,
  }: {
    lockPath?: string
    retryMs?: number
    isAlive?: (pid: number) => boolean
  } = {}
): Promise<T> {
  await fs.mkdir(path.dirname(lockPath), { recursive: true })
  const owner = String(process.pid)
  let hasWaited = false
  for (;;) {
    try {
      await fs.writeFile(lockPath, owner, { flag: "wx" })
      break
    } catch (error) {
      if (!isAlreadyLocked(error)) throw error
      const holder = Number(await fs.readFile(lockPath, "utf8").catch(() => ""))
      if (!holder || !isAlive(holder)) {
        await fs.rm(lockPath, { force: true })
        continue
      }
      if (!hasWaited) {
        console.log(`⏳ Waiting for the registry build in process ${holder}...`)
        hasWaited = true
      }
      await wait(retryMs)
    }
  }
  try {
    return await run()
  } finally {
    await fs.rm(lockPath, { force: true })
  }
}
