import { existsSync, promises as fs, readFileSync } from "fs"
import path from "path"

import { nativeItems } from "@/registry/native/_registry"
import {
  NATIVE_DIFFERENCES,
  NATIVE_TIER_LABELS,
} from "@/registry/native/differences"
import { nativeGuidePaths } from "@/registry/native/items/shared"

import {
  getMissingComponentStatus,
  type ParityException,
} from "./native-parity"

/*
 * Writes content/docs/installation/react-native-differences.mdx from
 * registry/native/differences.ts and the parity exceptions, so the guide can't
 * drift from the native tree. Rerun after changing a native item or its
 * differences: `bun run native:differences`.
 */

const ROOT = process.cwd()

// Items documented on a foundation's page rather than a component page.
const DOCS_PATHS: Record<string, string> = {
  "scroll-area": "/docs/foundations/scroll",
  blueprint: "/docs/foundations/loader#blueprint",
}

function toTitleCase(name: string) {
  return name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

// The docs page's own title ("MCP App", "Chain of Thought"), falling back to
// the item name in title case.
function getTitle(name: string) {
  const file = path.join(ROOT, "content/docs/components", `${name}.mdx`)
  if (!existsSync(file)) return toTitleCase(name)
  const match = /^title:\s*(.+)$/m.exec(readFileSync(file, "utf8"))
  return match?.[1].trim().replace(/^["']|["']$/g, "") || toTitleCase(name)
}

async function buildCompatibilityPage(names: string[]) {
  const exceptions: ParityException[] = JSON.parse(
    await fs.readFile(
      path.join(ROOT, "registry/native/parity-exceptions.json"),
      "utf8"
    )
  )
  const deferred = exceptions
    .filter(
      (entry) =>
        !names.includes(entry.item) &&
        entry.kind === "component" &&
        getMissingComponentStatus(entry.item, [entry]) === "deferred"
    )
    .sort((left, right) => left.item.localeCompare(right.item))
  const deferredSection =
    deferred.length > 0
      ? `## Not yet available

These web components are not available for React Native yet. Each deferral has a reason and date in the parity exceptions.

${deferred.map((entry) => `- **${getTitle(entry.item)}** (${entry.date}): ${entry.reason}`).join("\n")}

`
      : ""

  const rows = names
    .filter((name) => NATIVE_DIFFERENCES[name])
    .map((name) => {
      const { tier, note } = NATIVE_DIFFERENCES[name]
      return `| [${getTitle(name)}](${DOCS_PATHS[name] ?? `/docs/components/${name}`}) | ${NATIVE_TIER_LABELS[tier]} | ${note ?? ""} |`
    })
  await fs.writeFile(
    path.join(ROOT, "content/docs/installation/react-native-differences.mdx"),
    `---
title: React Native differences
description: What each React Native component does differently from its web version, and why.
---

Native components keep the web component's name, exports, variants, sizes and tokens, with the differences listed below. Components listed as not yet available have explicit, dated deferrals in the parity check.

Across all of them: \`onPress\` replaces \`onClick\`, \`hover:\` styles become \`active:\`, and text goes through \`Text\`, since React Native has no cascade. A screen written for the web won't run on native unchanged, because \`<div>\` and \`<span>\` don't exist there.

- **Same**: the same use.
- **Touch input**: the same API, with a touch gesture in place of a web input.
- **New engine**: the same API, with a DOM-only library replaced underneath.
- **Kept for imports**: exists so code compiles, and does nothing.

Interface sounds are the same on React Native, under the same \`<SoundEffects />\`, with optional haptics for presses, selections and outcomes. The ring switch silences them.

${deferredSection}| Component | Kind | What's different |
| --- | --- | --- |
${rows.join("\n")}
`
  )
}

const names = nativeItems
  .filter(
    (item) =>
      item.type === "registry:ui" &&
      !nativeGuidePaths.has(item.name) &&
      existsSync(path.join(ROOT, `registry/native/ui/${item.name}.tsx`))
  )
  .map((item) => item.name)
  .sort()
await buildCompatibilityPage(names)
console.log(`✅ React Native differences: ${names.length} components`)
