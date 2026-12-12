import { existsSync, promises as fs } from "fs"
import path from "path"

import { REACT_NATIVE_ONLY_MARK } from "@/lib/component-page"
import { nativeItems } from "@/registry/native/_registry"
import {
  NATIVE_DIFFERENCES,
  NATIVE_TIER_LABELS,
} from "@/registry/native/differences"

import screenshotAttachments from "../../../docs/screenshot-attachments.json"
import {
  getPartsList,
  getPropsList,
  getRoles,
  getUsageImports,
  getUsageSnippet,
  getVariantsTable,
  toReaderSource,
  toTitleCase,
} from "./native-docs"
import {
  getMissingComponentStatus,
  readComponentShape,
  type ParityException,
} from "./native-parity"
import { LIVE_NATIVE_PREVIEWS } from "./native-previews"

/*
 * Writes the React Native half of every component page, content/native-docs/*.mdx,
 * and the compatibility table, from the native source, demos and
 * registry/native/differences.ts, so a page can't describe props the component
 * doesn't have. A component with no web page gets a page of its own that holds
 * only that half. Rerun after changing a native item: `bun run native:docs`.
 */

const ROOT = process.cwd()
const PAGES_DIR = path.join(ROOT, "content/docs/components")
const HALVES_DIR = path.join(ROOT, "content/native-docs")
const EXAMPLES_DIR = path.join(HALVES_DIR, "examples")
const REACT_NATIVE = "?platform=react-native"

const FROM_WEB_DESCRIPTION = /^description:\s*(.+)$/m

// A hand-written page is the web half. A page this script wrote is not.
async function readWebPage(name: string) {
  const file = path.join(PAGES_DIR, `${name}.mdx`)
  if (!existsSync(file)) return null
  const page = await fs.readFile(file, "utf8")
  return page.includes(REACT_NATIVE_ONLY_MARK) ? null : page
}

async function getDescription(name: string, fallback?: string) {
  const webPage = await readWebPage(name)
  const match = webPage ? FROM_WEB_DESCRIPTION.exec(webPage) : null
  if (match) return match[1]
  return JSON.stringify(fallback ?? `${toTitleCase(name)} for React Native.`)
}

function getNativeUrl(name: string) {
  return `/docs/components/${name}${REACT_NATIVE}`
}

async function buildPage(item: (typeof nativeItems)[number]) {
  const { name } = item
  const source = await fs.readFile(
    path.join(ROOT, `registry/native/ui/${name}.tsx`),
    "utf8"
  )
  const demoPath = path.join(ROOT, `examples/native/${name}-example.tsx`)
  const demo = existsSync(demoPath) ? await fs.readFile(demoPath, "utf8") : null
  const shape = readComponentShape(source)
  const difference = NATIVE_DIFFERENCES[name]
  const parts = getPartsList(shape)
  const variants = getVariantsTable(shape)
  const props = getPropsList(shape)
  const roles = getRoles(source)
  const snippet = demo ? getUsageSnippet(demo) : null
  const imports = demo ? getUsageImports(demo) : ""
  const hasLivePreview = demo && LIVE_NATIVE_PREVIEWS.has(name)
  const hasCapture = Object.hasOwn(
    screenshotAttachments,
    `apps/web/public/images/native/${name}.jpg`
  )

  const title = item.title ?? toTitleCase(name)
  const description = await getDescription(name, item.description)
  const webPage = await readWebPage(name)
  const command = `npx fabricator-ui@latest add ${name}`
  // The page shows one install command for both platforms' readers.
  if (webPage && !webPage.includes(command)) {
    throw new Error(
      `content/docs/components/${name}.mdx doesn't install with \`${command}\`, the React Native command.`
    )
  }
  const sections = [
    `---
title: ${title}
---`,
    hasLivePreview || hasCapture
      ? `<NativePreview${hasLivePreview ? ` name="${name}"` : ""}${hasCapture ? ` src="/images/native/${name}.jpg"` : ""} title="${title}" />`
      : null,
    `## Installation

<CodeTabs>

<TabsList>
  <TabsTrigger value="cli">Command</TabsTrigger>
  <TabsTrigger value="manual">Manual</TabsTrigger>
</TabsList>
<TabsContent value="cli">

\`\`\`bash
${command}
\`\`\`

</TabsContent>

<TabsContent value="manual">

<NativeComponentSource name="${name}" />

</TabsContent>

</CodeTabs>`,
    name === "app-shell"
      ? `## Customize the shell

Import frame parts from \`@/components/ui/app-shell\`. The references for [AppShellMain](/docs/app-shell/main), [AppShellHeader](/docs/app-shell/header), [AppShellPanel](/docs/app-shell/panel), and [AppShellBottomNav](/docs/app-shell/bottom-nav) describe their React Native behavior.

Use [App Nav](${getNativeUrl("app-nav")}) for data-driven groups or compose [Sidebar](${getNativeUrl("sidebar")}) rows yourself. Place [Tab Strip](${getNativeUrl("tab-strip")}) in the main column or in [AppShellTitlebar](/docs/app-shell/titlebar) according to your app's layout. Install [Workspace Switcher](${getNativeUrl("workspace-switcher")}) and [User Menu](${getNativeUrl("user-menu")}) to compose the sidebar header and footer.`
      : null,
    snippet
      ? `## Usage

\`\`\`tsx
${imports}
\`\`\`

\`\`\`tsx
${snippet}
\`\`\``
      : null,
    parts.length > 1
      ? `## Composition

${parts.map((part) => `- \`${part}\``).join("\n")}`
      : null,
    demo
      ? // The example loads when the half is shown (app/api/native-example).
        `## Examples

<NativeExampleSource name="${name}" />`
      : null,
    variants || props.length > 0
      ? `## API reference

${variants ?? ""}

${props.length > 0 ? `Props it adds to what it wraps: ${props.map((prop) => `\`${prop}\``).join(", ")}.` : ""}`.trimEnd()
      : null,
    difference
      ? `## Differences from web

**${NATIVE_TIER_LABELS[difference.tier]}.** ${difference.note ?? "It works as it does on the web, with `onPress` for `onClick`."}`
      : null,
    `## Accessibility

${roles.length > 0 ? `Parts set ${roles.map((role) => `\`role="${role}"\``).join(", ")}, read by VoiceOver and TalkBack.` : "Text is read as it appears."} Give a control with no text an \`accessibilityLabel\`.`,
  ]
  if (demo) {
    await fs.writeFile(
      path.join(EXAMPLES_DIR, `${name}-example.tsx`),
      `${toReaderSource(demo).trimEnd()}\n`
    )
  }
  await fs.writeFile(
    path.join(HALVES_DIR, `${name}.mdx`),
    `${sections.filter(Boolean).join("\n\n")}\n`
  )
  if (webPage) return
  await fs.writeFile(
    path.join(PAGES_DIR, `${name}.mdx`),
    `---
title: ${title}
description: ${description}
component: true
---

${REACT_NATIVE_ONLY_MARK}
`
  )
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

${deferred.map((entry) => `- **${toTitleCase(entry.item)}** (${entry.date}): ${entry.reason}`).join("\n")}

`
      : ""

  const rows = names
    .filter((name) => NATIVE_DIFFERENCES[name])
    .map((name) => {
      const { tier, note } = NATIVE_DIFFERENCES[name]
      return `| [${toTitleCase(name)}](${getNativeUrl(name)}) | ${NATIVE_TIER_LABELS[tier]} | ${note ?? ""} |`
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

Interface sounds are the same on React Native, under the same \`<SoundEffects />\`, with a haptic for each. The ring switch silences them.

${deferredSection}| Component | Kind | What's different |
| --- | --- | --- |
${rows.join("\n")}
`
  )
}

async function main() {
  // The halves are all generated: start empty so a removed item leaves none.
  await fs.rm(HALVES_DIR, { recursive: true, force: true })
  await fs.mkdir(EXAMPLES_DIR, { recursive: true })
  // Components only: a lib item with parts of its own (chart-kit) is
  // documented on the pages of the components that install it.
  const items = nativeItems.filter(
    (item) =>
      item.type === "registry:ui" &&
      existsSync(path.join(ROOT, `registry/native/ui/${item.name}.tsx`))
  )
  await Promise.all(items.map(buildPage))
  const names = items.map((item) => item.name).sort()
  await buildCompatibilityPage(names)
  console.log(`✅ Native docs: ${items.length} React Native halves`)
}

await main()
