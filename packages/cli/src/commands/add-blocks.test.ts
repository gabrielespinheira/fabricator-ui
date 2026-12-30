import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"

import { PLACEHOLDER_PAGE_NOTE } from "../mount/pages"
import { findBlocks, frameWrittenPages } from "./add"

afterEach(() => vi.unstubAllGlobals())

describe("findBlocks", () => {
  it("names the blocks among unknown items, so a package app can explain them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL) =>
        String(url).endsWith("/login-01.json")
          ? Response.json({ type: "registry:block" })
          : new Response("Not found", { status: 404 })
      )
    )
    expect(
      await findBlocks(["login-01", "buton"], "https://example.test")
    ).toEqual(["login-01"])
  })

  it("finds none offline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed")
      })
    )
    expect(await findBlocks(["login-01"], "https://example.test")).toEqual([])
  })
})

describe("frameWrittenPages", () => {
  const SHELL = "components/app-shell-root.tsx"

  it("takes a block's page out of the starter's App Shell", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "fab-frame-"))
    const put = (file: string, content: string) => {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
      writeFileSync(path.join(dir, file), content)
    }
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL) => {
        const name = path.basename(String(url), ".json")
        return Response.json({
          type: name === "button" ? "registry:ui" : "registry:block",
          files: [{ target: `app/${name}/page.tsx` }, {}],
        })
      })
    )
    put(
      SHELL,
      `export function AppShellRoot({ children }) {
  const pathname = usePathname()
  return (
    <AppShellLayout
      pathname={pathname}
    >
      {children}
    </AppShellLayout>
  )
}
`
    )
    put("app/mail/page.tsx", "export default function Page() {}")
    // Kept when the person was asked: still the starter's own page.
    put("app/settings/page.tsx", `<p>${PLACEHOLDER_PAGE_NOTE}</p>`)
    try {
      const items = ["mail", "settings", "button"].map(
        (name) => `@fabricator/${name}`
      )
      expect(
        await frameWrittenPages(dir, [...items, "./own.json"], "https://x.test")
      ).toEqual([])
      expect(readFileSync(path.join(dir, SHELL), "utf8")).toContain(
        'const OWN_FRAME = [\n  "/mail",\n]'
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
