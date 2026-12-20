import { CLI_PACKAGE } from "@fabricator-ui/setup"

import { type Distribution, REACT_PACKAGE, toPackageIcons } from "./playground"

// An example's code as the reader installs Fabricator UI, and the part they
// paste. The source route serves code with the paths the CLI writes
// (`@/components/ui/button`); a package app imports the same modules from
// `@fab-js/react`. Pure, so it is tested without a browser.

const CLI_IMPORT = /(["'])@\/(components\/ui|lib|hooks)\/([a-z0-9-]+)\1/g

/**
 * `@/components/ui/button` → `@fab-js/react/button`, `@/lib/utils` →
 * `@fab-js/react/lib/utils` and `@fabricator-ui/icons` → `@fab-js/icons`, for the
 * package. Copy-in code is returned as it is.
 */
export function toDistribution(code: string, distribution: Distribution) {
  if (distribution === "source") return code
  return toPackageIcons(code).replace(
    CLI_IMPORT,
    (_, quote: string, folder: string, name: string) =>
      `${quote}${REACT_PACKAGE}/${folder === "components/ui" ? name : `${folder}/${name}`}${quote}`
  )
}

/** Every module the code imports, in order, without repeats. */
export function getImportedModules(code: string) {
  const modules = [...code.matchAll(/from\s+["']([^"']+)["']/g)].map(
    ([, module]) => module ?? ""
  )
  return [...new Set(modules)]
}

/**
 * The JSX the file's exported function returns, out of its function: the
 * part a reader pastes into their own component. Undefined when the function
 * doesn't return JSX at the top of its body.
 */
export function getExampleJsx(code: string): string | undefined {
  const lines = code.split("\n")
  const start = lines.findIndex((line) =>
    /^export (default )?function /.test(line)
  )
  if (start < 0) return undefined

  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index] ?? ""
    // The function ended without a return at its top level.
    if (line === "}") return undefined
    if (line === "  return (") {
      const end = lines.indexOf("  )", index + 1)
      if (end < 0) return undefined
      return lines
        .slice(index + 1, end)
        .map((jsx) => jsx.slice(4))
        .join("\n")
    }
    const inline = /^ {2}return (<.+)$/.exec(line)
    if (inline?.[1]) return inline[1]
  }
  return undefined
}

/**
 * The import of the component itself, on one line: the line a reader adds
 * beside the copied JSX. The first import of its module (`…/tabs`), else of
 * any component, else undefined.
 */
export function getComponentImport(code: string, slug: string) {
  const imports = [
    ...code.matchAll(/import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g),
  ].map(([, names = "", module = ""]) => ({
    module,
    line: `import { ${names
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean)
      .join(", ")} } from "${module}"`,
  }))
  const isComponent = (module: string) =>
    module.startsWith(`${REACT_PACKAGE}/`) ||
    module.startsWith("@/components/ui/")
  return (
    imports.find(({ module }) => module.endsWith(`/${slug}`)) ??
    imports.find(({ module }) => isComponent(module))
  )?.line
}

type PackageManager = "npm" | "yarn" | "pnpm" | "bun"

const INSTALLERS: Record<PackageManager, string> = {
  npm: "npm install",
  yarn: "yarn add",
  pnpm: "pnpm add",
  bun: "bun add",
}

const RUNNERS: Record<PackageManager, string> = {
  npm: "npx",
  yarn: "yarn dlx",
  pnpm: "pnpm dlx",
  bun: "bunx --bun",
}

/**
 * What adds the component: the package, which holds every component, or the
 * CLI copying this one's source in.
 */
export function getInstallCommand(
  packageManager: PackageManager,
  distribution: Distribution,
  slug: string
) {
  return distribution === "package"
    ? `${INSTALLERS[packageManager]} ${REACT_PACKAGE}`
    : `${RUNNERS[packageManager]} ${CLI_PACKAGE} add ${slug}`
}
