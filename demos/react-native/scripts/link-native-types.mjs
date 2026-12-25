// The library's React Native source lives in apps/web, where `react-native`
// doesn't resolve: the website doesn't install it. The packages with native
// code are the same: they import `expo`, which only this app installs, and an
// install that links a package resolves it from the package's own folder.
// TypeScript finds packages by walking up from each file, so the source
// folders get a link to this app's node_modules. The links are gitignored, like
// any node_modules.
import { existsSync, lstatSync, rmSync, symlinkSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const sourceFolders = [
  "../../apps/web/registry/native",
  "../../apps/web/examples/native",
  "../../packages/editor-native",
  "../../packages/sweep-native",
]

for (const folder of sourceFolders) {
  const link = path.resolve(root, folder, "node_modules")
  if (existsSync(link) && !lstatSync(link).isSymbolicLink()) {
    throw new Error(`${link} exists and isn't a link.`)
  }
  rmSync(link, { force: true })
  symlinkSync(path.join(root, "node_modules"), link, "dir")
}
