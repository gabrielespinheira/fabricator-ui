import { existsSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { withRegistryLock } from "./registry-lock"

function getLockPath() {
  return path.join(mkdtempSync(path.join(tmpdir(), "registry-lock-")), "lock")
}

describe("the registry build lock", () => {
  it("holds the lock while the build runs and lets go after", async () => {
    const lockPath = getLockPath()
    const result = await withRegistryLock(async () => existsSync(lockPath), {
      lockPath,
    })
    expect(result).toBe(true)
    expect(existsSync(lockPath)).toBe(false)
  })

  it("lets go when the build fails", async () => {
    const lockPath = getLockPath()
    await expect(
      withRegistryLock(
        async () => {
          throw new Error("broken")
        },
        { lockPath }
      )
    ).rejects.toThrow("broken")
    expect(existsSync(lockPath)).toBe(false)
  })

  it("waits for a running build, then takes its turn", async () => {
    const lockPath = getLockPath()
    const order: string[] = []
    const first = withRegistryLock(
      async () => {
        order.push("first starts")
        await new Promise((resolve) => setTimeout(resolve, 60))
        order.push("first ends")
      },
      { lockPath, retryMs: 10 }
    )
    await new Promise((resolve) => setTimeout(resolve, 5))
    const second = withRegistryLock(
      async () => {
        order.push("second")
      },
      { lockPath, retryMs: 10 }
    )
    await Promise.all([first, second])
    expect(order).toEqual(["first starts", "first ends", "second"])
  })

  it("takes over a lock whose build died", async () => {
    const lockPath = getLockPath()
    writeFileSync(lockPath, "999999")
    const result = await withRegistryLock(async () => "built", {
      lockPath,
      isAlive: () => false,
    })
    expect(result).toBe("built")
  })
})
