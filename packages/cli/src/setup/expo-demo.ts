import {
  existsSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import { z } from "zod"

/** The Expo template's demo. `ui/collapsible` also sits where ours installs. */
export const EXPO_DEMO_FILES = [
  "app/explore.tsx",
  "components/animated-icon.module.css",
  "components/animated-icon.tsx",
  "components/animated-icon.web.tsx",
  "components/app-tabs.tsx",
  "components/app-tabs.web.tsx",
  "components/external-link.tsx",
  "components/hint-row.tsx",
  "components/themed-text.tsx",
  "components/themed-view.tsx",
  "components/ui/collapsible.tsx",
  "components/web-badge.tsx",
  "constants/theme.ts",
  "hooks/use-color-scheme.ts",
  "hooks/use-color-scheme.web.ts",
  "hooks/use-theme.ts",
]

/** Resets the demo above, so it has nothing left to do. */
const RESET_SCRIPT = "scripts/reset-project.js"

const expoPackageSchema = z.looseObject({
  scripts: z.record(z.string(), z.string()).optional(),
})

function removeResetScript(mobileDir: string) {
  rmSync(path.join(mobileDir, RESET_SCRIPT), { force: true })
  removeEmptyFolders(mobileDir, path.dirname(RESET_SCRIPT))
  const manifest = path.join(mobileDir, "package.json")
  if (!existsSync(manifest)) return
  const pkg = expoPackageSchema.parse(
    JSON.parse(readFileSync(manifest, "utf8"))
  )
  if (!pkg.scripts?.["reset-project"]) return
  const { "reset-project": _reset, ...scripts } = pkg.scripts
  writeFileSync(manifest, `${JSON.stringify({ ...pkg, scripts }, null, 2)}\n`)
}

function removeEmptyFolders(src: string, folder: string) {
  for (
    let current = path.join(src, folder);
    current !== src;
    current = path.dirname(current)
  ) {
    if (!existsSync(current)) continue
    if (readdirSync(current).length > 0) return
    rmdirSync(current)
  }
}

/**
 * Removes the demo, its reset script and the folders they leave empty: a package-mode app must
 * not look like it holds copied registry files.
 */
export function removeExpoDemo(mobileDir: string) {
  const src = path.join(mobileDir, "src")
  const folders = new Set<string>()
  for (const file of EXPO_DEMO_FILES) {
    rmSync(path.join(src, file), { force: true })
    folders.add(path.dirname(file))
  }
  const deepestFirst = [...folders].sort(
    (a, b) => b.split("/").length - a.split("/").length
  )
  for (const folder of deepestFirst) removeEmptyFolders(src, folder)
  removeResetScript(mobileDir)
  writeFileSync(path.join(src, "css.d.ts"), 'declare module "*.css"\n')
}
