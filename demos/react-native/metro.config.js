// The example runs the library the way a project installs it: components come
// from the compiled registry (apps/web/styles/native, the files `add` writes),
// demos from apps/web/examples/native, and the App Shell model and theme from
// the registry's source. Everything else resolves from this app's own
// node_modules: React Native pins its own React.
const fs = require("node:fs")
const path = require("node:path")
const { getDefaultConfig } = require("expo/metro-config")
const { withUniwindConfig } = require("uniwind/metro")

const web = path.resolve(__dirname, "../../apps/web")
const repo = path.resolve(__dirname, "../..")
const registry = path.join(web, "registry/fabricator")
const compiled = path.join(web, "styles/native")
const examples = path.join(web, "examples/native")
const icons = path.join(repo, "packages/icons-react-native")
// Share the workspace table engine while resolving React from Expo.
const tableModules = Object.fromEntries(
  ["react-table", "react-store", "store", "table-core"].map((name) => [
    `@tanstack/${name}`,
    path.join(repo, "node_modules/@tanstack", name),
  ])
)

// The compiled registry above follows its sources: built before the first
// bundle, rebuilt on a change (apps/web/scripts/watch-registry.mts).
require("../scripts/registry-watch-client.cjs").startRegistryWatch(
  web,
  ["--native"],
  { watch: true }
)

// The Code Editor's page loads on its own, and Metro serves such a file only
// from inside the app: the installed files are the built ones, linked, so a
// build after the install reaches them.
const pagePackage = "code-editor-native/dist"
const installedPage = path.join(
  __dirname,
  "node_modules/@fabricator-ui",
  pagePackage
)
fs.rmSync(installedPage, { recursive: true, force: true })
fs.mkdirSync(installedPage)
for (const file of ["index.js", "index.d.ts"]) {
  fs.linkSync(
    path.join(repo, "packages", pagePackage, file),
    path.join(installedPage, file)
  )
}

const registryAlias = "@/registry/fabricator/"
const nativeAlias = "@/registry/native/"
const examplesAlias = "@/examples/native/"

// The website's pure modules the example shares: the component groups, the
// explorer's navigation, which the desktop example renders too, and the
// changelog's badge labels.
const SHARED_LIB = new Set([
  "@/lib/component-groups",
  "@/lib/component-explorer",
  "@/lib/icon-explorer",
  "@/lib/release-badges",
  "@/lib/block-gallery",
  "@/lib/preview-theme",
  "@/lib/shuffle-theme",
])

// The shared modules the demo reads from source import each other through the
// website's base alias.
const baseAliases = {
  "@/registry/bases/__base__/lib/": path.join(registry, "shared/lib"),
  "@/registry/bases/__base__/hooks/": path.join(registry, "shared/hooks"),
}

const config = getDefaultConfig(__dirname)

function resolveSource(base, moduleName, alias) {
  const relative = moduleName.slice(alias.length)
  const stem = path.join(base, relative)
  const match = [".tsx", ".ts"].find((extension) =>
    fs.existsSync(`${stem}${extension}`)
  )
  return { type: "sourceFile", filePath: `${stem}${match ?? ".ts"}` }
}

config.watchFolders = [
  registry,
  compiled,
  ...Object.values(tableModules),
  examples,
  icons,
  path.join(repo, "packages/icons"),
  path.join(repo, "packages/icons-static"),
  path.join(web, "lib"),
]
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")]
config.resolver.disableHierarchicalLookup = true
config.resolver.extraNodeModules = tableModules
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "@fabricator-ui/app-shell-model") {
    return {
      type: "sourceFile",
      filePath: path.join(registry, "shared/lib/app-shell-model.ts"),
    }
  }
  // The root's exports, drawn in the theme's icon style, so the demo's picker
  // reaches the components and the examples alike.
  if (moduleName === "@fabricator-ui/icons-react-native") {
    return {
      type: "sourceFile",
      filePath: path.join(icons, "dist/esm/themed.js"),
    }
  }
  if (moduleName === "@fabricator-ui/icons-react-native/brands") {
    return {
      type: "sourceFile",
      filePath: path.join(icons, "dist/esm/brands.js"),
    }
  }
  const iconSources = {
    "@fabricator-ui/icons/catalog": "packages/icons/dist/esm/catalog.js",
    "@fabricator-ui/icons-static/nodes":
      "packages/icons-static/dist/esm/nodes.js",
    "@fabricator-ui/icons-static/variants":
      "packages/icons-static/dist/esm/variants.js",
    "@fabricator-ui/icons-react-native/files":
      "packages/icons-react-native/dist/esm/files.js",
    "@fabricator-ui/icons-react-native/emoji":
      "packages/icons-react-native/dist/esm/emoji.js",
    "@fabricator-ui/icons-react-native/animated":
      "packages/icons-react-native/dist/esm/animated.js",
  }
  if (Object.hasOwn(iconSources, moduleName)) {
    return {
      type: "sourceFile",
      filePath: path.join(repo, iconSources[moduleName]),
    }
  }
  // The handwriting of a hand-drawn Canvas, before the theme package is built.
  const themeFonts = "@fabricator-ui/theme/fonts/"
  if (moduleName.startsWith(themeFonts)) {
    return {
      type: "assetFiles",
      filePaths: [
        path.join(
          registry,
          "assets/fonts/hand",
          moduleName.slice(themeFonts.length)
        ),
      ],
    }
  }
  if (SHARED_LIB.has(moduleName)) {
    return {
      type: "sourceFile",
      filePath: path.join(web, `${moduleName.slice(2)}.ts`),
    }
  }
  for (const [alias, base] of Object.entries(baseAliases)) {
    if (moduleName.startsWith(alias)) {
      return resolveSource(base, moduleName, alias)
    }
  }
  if (moduleName.startsWith(registryAlias)) {
    return resolveSource(registry, moduleName, registryAlias)
  }
  if (moduleName.startsWith(nativeAlias)) {
    return resolveSource(compiled, moduleName, nativeAlias)
  }
  if (moduleName.startsWith(examplesAlias)) {
    return resolveSource(examples, moduleName, examplesAlias)
  }
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = withUniwindConfig(config, {
  cssEntryFile: "./src/global.css",
  dtsFile: "./src/uniwind-types.d.ts",
})
