// The files the CLI copies into projects: desktop and mobile hosts, and the
// backend package. They ship in dist/templates beside the bundle.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { renderTemplate } from "./desktop"

export function getTemplatesRoot() {
  const candidates = [
    new URL("./templates", import.meta.url),
    new URL("../../templates", import.meta.url),
  ].map((url) => fileURLToPath(url))
  const root = candidates.find((dir) => existsSync(dir))
  if (!root) throw new Error("The CLI is missing its application templates.")
  return root
}

/** Text files get their tokens filled; icons are copied as they are. */
export function copyTemplate(
  from: string,
  to: string,
  tokens: Record<string, string>
) {
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    const source = path.join(from, name)
    const target = path.join(to, name)
    if (statSync(source).isDirectory()) {
      copyTemplate(source, target, tokens)
    } else if (/\.(png|icns|ico)$/.test(name)) {
      cpSync(source, target)
    } else {
      writeFileSync(
        target,
        renderTemplate(readFileSync(source, "utf8"), tokens)
      )
    }
  }
}
