// Relay collects one job's npm folder. Build both groups in that job, after
// registry:build, and let Relay decide which names still need publishing.
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync } from "node:fs"
import path from "node:path"

import { getMirrorName, mirrorTarball } from "./mirror-package"

const root = path.resolve(import.meta.dirname, "..")
const destination = path.join(root, "dist/npm")

function build(directory: string, script = "build") {
  execFileSync("bun", ["run", script], {
    cwd: path.join(root, directory),
    stdio: "inherit",
  })
}

function pack(directory: string) {
  const cwd = path.join(root, "packages", directory)
  const manifest = JSON.parse(
    readFileSync(path.join(cwd, "package.json"), "utf8")
  )
  if (manifest.private || manifest.version === "0.0.0")
    throw new Error(`Cannot release ${manifest.name}@${manifest.version}`)

  const file = execFileSync(
    "bun",
    ["pm", "pack", "--quiet", "--destination", destination],
    { cwd, encoding: "utf8" }
  ).trim()
  const archive = path.join(destination, path.basename(file))
  console.log(archive)
  if (getMirrorName(manifest.name))
    console.log(mirrorTarball(archive, destination))
}

mkdirSync(destination, { recursive: true })
switch (process.argv[2]) {
  case "packages":
    // react:build includes the web icons and theme.
    build("packages/icons-react-native")
    build("packages/icons-static")
    build("apps/web", "react:build")
    build("apps/web", "react-native:build")
    build("apps/web", "html:build")
    for (const directory of [
      "icons",
      "icons-react-native",
      "icons-static",
      "editor-native",
      "code-editor-native",
      "sweep-native",
      "theme",
      "react",
      "react-native",
      "html",
    ])
      pack(directory)
    break
  case "cli":
    build("packages/cli")
    pack("cli")
    break
  default:
    throw new Error("Usage: pack-npm.ts packages|cli")
}
