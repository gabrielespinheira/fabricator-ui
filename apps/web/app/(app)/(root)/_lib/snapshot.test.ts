import fs from "node:fs"
import path from "node:path"
import { expect, it } from "vitest"

import { ICON_LIBRARIES } from "@/lib/site-settings"

import { getSnapshotFile, SNAPSHOT_DEVICES } from "./snapshot"

const FILES = SNAPSHOT_DEVICES.flatMap((device) =>
  ICON_LIBRARIES.map(({ value }) => getSnapshotFile(device, value))
)

// A new device or icon pack needs a capture (`bun run hero:capture`), and one
// taken too early would show a loading screen for good.
it.each(FILES)("has a finished still: %s", (file) => {
  const html = fs.readFileSync(
    path.resolve(import.meta.dirname, "../../../../public/hero", file),
    "utf8"
  )
  expect(html).toContain("<h1")
  expect(html).not.toContain("<script")
  expect(html).not.toContain('data-slot="skeleton"')
})
