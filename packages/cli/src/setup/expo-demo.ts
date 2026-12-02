import {
  existsSync,
  readdirSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"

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
 * Removes the demo and the folders it leaves empty: a package-mode app must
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
  writeFileSync(path.join(src, "css.d.ts"), 'declare module "*.css"\n')
}
