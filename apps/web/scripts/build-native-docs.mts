import { existsSync, promises as fs } from "fs"
import path from "path"

import { REACT_NATIVE_ONLY_MARK } from "@/lib/component-page"
import { nativeItems } from "@/registry/native/_registry"
import {
  NATIVE_DIFFERENCES,
  NATIVE_TIER_LABELS,
} from "@/registry/native/differences"
import { nativeGuidePaths } from "@/registry/native/items/shared"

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
 * doesn't have. A missing authored web page fails the build. Rerun after changing a native item: `bun run native:docs`.
 */

const ROOT = process.cwd()
const PAGES_DIR = path.join(ROOT, "content/docs/components")
const HALVES_DIR = path.join(ROOT, "content/native-docs")
const EXAMPLES_DIR = path.join(HALVES_DIR, "examples")
const REACT_NATIVE = "?platform=react-native"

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
  const webPage = await fs.readFile(path.join(PAGES_DIR, `${name}.mdx`), "utf8")
  const command = `npx fabricator-ui@latest add ${name}`
  // The page shows one install command for both platforms' readers.
  if (webPage.includes(REACT_NATIVE_ONLY_MARK) || !webPage.includes(command)) {
    throw new Error(
      `content/docs/components/${name}.mdx doesn't install with \`${command}\`, the React Native command.`
    )
  }
  const sections = [
    `---
title: ${title}
---`,
    name === "editor"
      ? "Editing requires an iOS development build. Android displays the document read-only."
      : null,
    hasLivePreview || hasCapture
      ? `<NativePreview${hasLivePreview ? ` name="${name}"` : ""}${hasCapture ? ` src="/images/native/${name}.jpg"` : ""} title="${title}" />`
      : demo
        ? `Run this example in the React Native demo on a device. The example source is available below.`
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
    name === "toast"
      ? `## Sonner

Existing apps can still install \`sonner\` and import both \`Toaster\` and the callable \`toast\` from \`@/components/ui/sonner\`. The native adapter uses Toast, keeps notifications at the top and ignores \`position\`. Use \`onPress\` for actions. A dialog opened later can cover the notification.

For new code, use Toast's manager. Replace \`toast.success("Saved")\` with \`toast.add({ title: "Saved", type: "success" })\`. Keep the returned ID to update or close the notification.`
      : null,
    name === "time-input"
      ? `## Time Wheel

Installing Time Input includes the wheel. You can also install \`time-wheel\` alone. Import \`TimeWheel\` from \`@/components/ui/time-wheel\` and pass a controlled time string. Swipe a column or use a screen reader's increment and decrement actions.

\`\`\`tsx
<TimeWheel value={time} onValueChange={setTime} hourCycle={24} step={5} />
\`\`\``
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

Interface sounds are the same on React Native, under the same \`<SoundEffects />\`, with optional haptics for presses, selections and outcomes. The ring switch silences them.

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
      !nativeGuidePaths.has(item.name) &&
      existsSync(path.join(ROOT, `registry/native/ui/${item.name}.tsx`))
  )
  const currentPages = new Set(items.map((item) => `${item.name}.mdx`))
  for (const file of await fs.readdir(PAGES_DIR)) {
    if (!file.endsWith(".mdx") || currentPages.has(file)) continue
    const page = path.join(PAGES_DIR, file)
    if ((await fs.readFile(page, "utf8")).includes(REACT_NATIVE_ONLY_MARK)) {
      await fs.unlink(page)
    }
  }
  await Promise.all(items.map(buildPage))
  const names = items.map((item) => item.name).sort()
  await buildCompatibilityPage(names)
  console.log(`✅ Native docs: ${items.length} React Native halves`)
}

await main()
