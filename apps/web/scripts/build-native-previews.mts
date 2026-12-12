import path from "node:path"
import tailwind from "@tailwindcss/vite"
import { uniwind } from "uniwind/vite"
import { build } from "vite"

import { collectNativeExplorerInputs } from "./native-explorer-index"
import { LIVE_NATIVE_PREVIEWS } from "./native-previews"

const root = process.cwd()
const { examples } = await collectNativeExplorerInputs(root)
const loaders = examples
  .filter(({ name }) => LIVE_NATIVE_PREVIEWS.has(name))
  .map(
    ({ name, exportName }) =>
      `"${name}": () => import("@/examples/native/${name}-example").then(module => module.${exportName}),`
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
      resolveId(id) {
        if (id === "virtual:native-examples") return "\0virtual:native-examples"
      },
      load(id) {
        if (id === "\0virtual:native-examples")
          return `
        export { FabricatorRoot } from "@/styles/native/ui/fabricator-root"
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
