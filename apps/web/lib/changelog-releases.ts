import fs from "fs"
import path from "path"
import fm from "front-matter"
import { z } from "zod"

import type { ChangelogRelease } from "./release-badges"

const CHANGELOG_DIRECTORY = path.join(process.cwd(), "content/docs/changelog")

// The index page lists releases; it has no title of its own to badge.
const INDEX_FILE = "index.mdx"

const releaseSchema = z.object({
  title: z.string(),
  // YAML reads an unquoted day or time as a Date.
  date: z
    .date()
    .transform((date) => date.toISOString())
    .optional(),
  new: z.array(z.string()).default([]),
  updated: z.array(z.string()).default([]),
  newIcons: z
    .array(z.string().regex(/^(ui|brands|files):[a-z0-9-]+$/))
    .optional(),
})

/** Every changelog page's release day and the entries it badges. */
export function getChangelogReleases(
  directory = CHANGELOG_DIRECTORY
): ChangelogRelease[] {
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith(".mdx") && file !== INDEX_FILE)
    .map((file) =>
      releaseSchema.parse(
        fm(fs.readFileSync(path.join(directory, file), "utf-8")).attributes
      )
    )
}
