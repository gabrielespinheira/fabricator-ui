import { readFile } from "node:fs/promises"
import path from "node:path"
import tailwind from "@tailwindcss/vite"
import { uniwind } from "uniwind/vite"
import { build } from "vite"

import { collectNativeExplorerInputs } from "./native-explorer-index"
import { LIVE_NATIVE_PREVIEWS } from "./native-previews"
import { adaptShowcase, getNativeShowcase } from "./native-showcase"

const root = process.cwd()
const { examples } = await collectNativeExplorerInputs(root)
const layouts: Record<string, string> = {}
const loaders = await Promise.all(
  examples
    .filter(({ name }) => LIVE_NATIVE_PREVIEWS.has(name))
    .map(async ({ name, exportName }) => {
      const page = await readFile(`content/docs/components/${name}.mdx`, "utf8")
      const showcase =
        name === "data-table" ? undefined : getNativeShowcase(page)
      // The web showcase uses DOM menus and a browser-only data source.
      const demo = showcase?.name
      if (!demo)
        return `"${name}": () => import("@/examples/native/${name}-example").then(module => module.${exportName}),`
      layouts[name] = showcase.className ?? ""
      const source = await readFile(`examples/base/${demo}.tsx`, "utf8")
      const match = /export (default )?function (\w+)/.exec(source)
      if (!match) throw new Error(`Missing component export in ${demo}`)
      return `"${name}": () => import("@/examples/base/${demo}").then(module => module.${match[1] ? "default" : match[2]}),`
    })
)
await build({
  configFile: false,
  root: path.resolve("native-preview"),
  base: "./",
  publicDir: false,
  define: { __DEV__: "false", global: "globalThis" },
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      // The Radix web adapter forwards native style arrays to a DOM node.
      "@rn-primitives/accordion": "@rn-primitives/accordion/dist/accordion",
      "next/image": "virtual:preview-image",
      "@/styles/base-fabricator": path.resolve("styles/native"),
      "@fabricator-ui/icons": "@fabricator-ui/icons-react-native",
      "lucide-react": "@fabricator-ui/icons-react-native",
      "@/registry/native": path.resolve("styles/native"),
      "@": root,
    },
    extensions: [
      ".web.mjs",
      ".web.js",
      ".web.ts",
      ".web.tsx",
      ".mjs",
      ".js",
      ".ts",
      ".tsx",
      ".jsx",
      ".json",
    ],
  },
  plugins: [
    {
      name: "native-preview-examples",
      enforce: "pre",
      transform(code, id) {
        if (
          id.startsWith(path.resolve("examples/base") + "/") &&
          id.endsWith(".tsx")
        )
          return adaptShowcase(code)
      },
      resolveId(id) {
        if (id === "virtual:preview-image") return "\0virtual:preview-image"
        if (id === "virtual:native-examples") return "\0virtual:native-examples"
      },
      load(id) {
        if (id === "\0virtual:preview-image")
          return 'export { PreviewImage as default } from "@/native-preview/image"'

        if (id === "\0virtual:native-examples")
          return `
        export { FabricatorRoot } from "@/styles/native/ui/fabricator-root"
        export const layouts = ${JSON.stringify(layouts, Object.keys(layouts).sort())}
        export const examples = {${loaders.join("\n")}}
      `
      },
    },
    tailwind(),
    uniwind({
      cssEntryFile: "native-preview/preview.css",
      dtsFile: "styles/native/uniwind-types.d.ts",
    }),
  ],
  build: {
    rolldownOptions: { moduleTypes: { ".mjs": "jsx" } },
    outDir: path.resolve("public/native-preview"),
    emptyOutDir: true,
  },
})
