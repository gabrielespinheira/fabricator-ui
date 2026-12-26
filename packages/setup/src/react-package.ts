import { type AppChoices, hasWebApp, type ProjectSetup } from "./setup"

/**
 * The npm scopes the packages publish under. `@fab-js` is the short mirror of
 * `@fabricator-ui`: the same build at the same version, its imports pointing at
 * `@fab-js` (`scripts/mirror-package.ts`, docs/THEME.md). New projects install
 * `@fab-js`; an app keeps the scope it already has.
 */
export const PACKAGE_SCOPES = ["@fab-js", "@fabricator-ui"] as const
export type PackageScope = (typeof PACKAGE_SCOPES)[number]
export const PACKAGE_SCOPE: PackageScope = "@fab-js"
/** The packages published under both scopes. */
export const MIRRORED_PACKAGES = [
  "react",
  "react-native",
  "theme",
  "icons",
  "icons-react-native",
] as const

/** A scope's package names: what an app installs, imports and checks for. */
export function getPackageNames(scope: PackageScope = PACKAGE_SCOPE) {
  const react = `${scope}/react`
  const reactNative = `${scope}/react-native`
  return {
    scope,
    react,
    reactStyles: `${react}/styles.css`,
    /** Fabricator's theme and utilities for an app's own Tailwind CSS. */
    reactTailwind: `${react}/tailwind.css`,
    reactNative,
    reactNativeStyles: `${reactNative}/styles.css`,
    /** The theme contract a package app's `fabricator.theme.ts` imports. */
    theme: `${scope}/theme`,
    icons: `${scope}/icons`,
    iconsReactNative: `${scope}/icons-react-native`,
  }
}

/**
 * The scope an app's dependencies install the component packages from: the
 * first scope with `react`, `react-native` or `theme`, else the default.
 */
export function getPackageScope(
  dependencies: Record<string, string> | undefined = {}
): PackageScope {
  return (
    PACKAGE_SCOPES.find((scope) =>
      ["react", "react-native", "theme"].some(
        (name) => `${scope}/${name}` in dependencies
      )
    ) ?? PACKAGE_SCOPE
  )
}

/** A mirrored package name under any scope (`@fab-js/react`), with its scope. */
export function parsePackageName(name: string) {
  for (const scope of PACKAGE_SCOPES) {
    const rest = name.startsWith(`${scope}/`)
      ? name.slice(scope.length + 1)
      : undefined
    if (rest && (MIRRORED_PACKAGES as readonly string[]).includes(rest))
      return { scope, name: rest as (typeof MIRRORED_PACKAGES)[number] }
  }
  return undefined
}

/** A mirrored package's name under `scope`; any other name as it is. */
export function toScopedName(name: string, scope: PackageScope) {
  const parsed = parsePackageName(name)
  return parsed ? `${scope}/${parsed.name}` : name
}

/**
 * Points `@fabricator-ui/<mirrored>` specifiers in source at another scope:
 * registry files name `@fabricator-ui/icons`, a `@fab-js` app imports `@fab-js/icons`.
 */
export function toPackageScope(source: string, scope: PackageScope) {
  if (scope === "@fabricator-ui") return source
  return source.replace(
    /(["'`])@fabricator-ui\/(react-native|react|theme|icons-react-native|icons)(?=["'`/])/g,
    `$1${scope}/$2`
  )
}

const DEFAULT_NAMES = getPackageNames()
export const REACT_PACKAGE = DEFAULT_NAMES.react
export const REACT_PACKAGE_STYLES = DEFAULT_NAMES.reactStyles
export const REACT_NATIVE_PACKAGE = DEFAULT_NAMES.reactNative
export const REACT_NATIVE_PACKAGE_STYLES = DEFAULT_NAMES.reactNativeStyles
/** Fabricator's theme and utilities for an app's own Tailwind CSS. */
export const REACT_PACKAGE_TAILWIND = DEFAULT_NAMES.reactTailwind
/** The theme contract a package app's `fabricator.theme.ts` imports. */
export const THEME_PACKAGE = DEFAULT_NAMES.theme

/**
 * The Fontsource stylesheet a package app imports for its typeface, by the
 * theme's `font`. The website's registry/fabricator/package-fonts.ts is the
 * source; a test there keeps this in step.
 */
export const PACKAGE_FONTS: Record<
  string,
  { package: string; version: string; stylesheet: string }
> = {
  inter: {
    package: "@fontsource-variable/inter",
    version: "5.3.2",
    stylesheet: "opsz.css",
  },
  geist: {
    package: "@fontsource-variable/geist",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "noto-sans": {
    package: "@fontsource-variable/noto-sans",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "sf-pro": {
    package: "@fontsource-variable/inter",
    version: "5.3.2",
    stylesheet: "opsz.css",
  },
}

/**
 * The Fontsource stylesheet of the code face each typeface is drawn with
 * (package-fonts.ts's CODE_FONTSOURCE, kept in step by the same test). SF Pro
 * takes the system's mono.
 */
export const PACKAGE_CODE_FONTS: Record<
  string,
  { package: string; version: string; stylesheet: string } | null
> = {
  inter: {
    package: "@fontsource-variable/geist-mono",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  geist: {
    package: "@fontsource-variable/geist-mono",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "noto-sans": {
    package: "@fontsource-variable/noto-sans-mono",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "sf-pro": null,
}

function toPackageFont(entry: {
  package: string
  version: string
  stylesheet: string
}) {
  return {
    ...entry,
    spec: `${entry.package}@${entry.version}`,
    import: `${entry.package}/${entry.stylesheet}`,
  }
}

/** The code font for a look's `font`, or null where the system draws it. */
export function getPackageCodeFont(font: string | undefined) {
  const entry =
    PACKAGE_CODE_FONTS[font && font in PACKAGE_FONTS ? font : "inter"]
  return entry ? toPackageFont(entry) : null
}

/** The font for a look's `font`, Inter when it's unset or not a typeface. */
export function getPackageFont(font: string | undefined) {
  const entry = PACKAGE_FONTS[font ?? "inter"] ?? PACKAGE_FONTS.inter!
  return toPackageFont(entry)
}

export function getPackageSetupError(
  setup: AppChoices & Pick<ProjectSetup, "name">
) {
  if (setup.project === "existing") return null
  if (setup.project !== "monorepo") {
    return "Create a monorepo to set up packages in a new project."
  }
  if (
    hasWebApp(setup) &&
    setup.framework !== "next" &&
    setup.framework !== "vite"
  ) {
    return "Package setup supports Next.js and Vite React apps."
  }
  const name = setup.name.trim()
  if (name && !/^[a-z0-9][a-z0-9._-]{0,213}$/.test(name)) {
    return "Choose a project name using lowercase letters, numbers, dots, underscores or hyphens."
  }
  return null
}
