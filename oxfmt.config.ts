// bun fmt reads this oxfmt config (`bun fmt --doctor` shows how).

// Keep generator-owned bytes reproducible across the registry build, CI and hooks.
const BUILD_OUTPUT = [
  "**/node_modules/**",
  "**/dist/**",
  "**/.next/**",
  "**/build/**",
  "**/.source/**",
  "tmp/**",
  ".worktrees/**",
  "apps/web/generated/explorer/**",
  "apps/web/registry/{base,radix,aria}-*/**",
  "apps/web/registry-*.json",
  "apps/web/styles/*/**",
  "apps/web/examples/__styles__/**",
  "packages/{icons,icons-static,icons-react-native}/src/generated/**",
]

const GENERATED = [
  ...BUILD_OUTPUT,
  "apps/web/public/r/**",
  "apps/web/app/fabricator.css",
  "apps/web/registry/fabricator/shared/lib/signal-map-land.ts",
  "apps/web/registry/styles/style-*.css",
  "apps/web/registry/**/__index__.tsx",
  "apps/web/registry/__blocks__.json",
  "apps/web/**/__components__/**",
  "apps/web/registry/icons/__*__.ts",
  "apps/web/lib/site-icons.tsx",
  "apps/web/lib/site-icons.*.ts",
  "apps/web/examples/__index__.tsx",
  "apps/web/examples/native/__index__.ts",
  "apps/web/content/docs/components/{density,direction,fabricator-root,sonner,text,time-wheel}.mdx",
  "apps/web/content/docs/installation/react-native-differences.mdx",
  "skills/fabricator/wireframes/elements.md",
]

// Scaffold payloads are validated in real projects by the CLI end-to-end suite.
export const TOOL_EXCLUSIONS = [
  ...GENERATED,
  "packages/cli/templates/**",
  "packages/icons-core/sources/**",
  "apps/web/app/og/*-otf.json",
  "**/__fixtures__/**",
]

const NEWLINE = { newlinesBetween: true }

export default {
  ignorePatterns: TOOL_EXCLUSIONS,
  endOfLine: "lf",
  semi: false,
  singleQuote: false,
  tabWidth: 2,
  trailingComma: "es5",
  printWidth: 80,
  sortPackageJson: false,
  // The order @ianvs/prettier-plugin-sort-imports wrote: React, Next.js and
  // packages together; the app's aliases together; relative imports last.
  sortImports: {
    newlinesBetween: false,
    // `@/` paths outside the groups below sort with packages, as before.
    internalPattern: ["~/", "#"],
    customGroups: [
      { groupName: "react", elementNamePattern: ["react", "react/**"] },
      { groupName: "next", elementNamePattern: ["next", "next/**"] },
      { groupName: "types", elementNamePattern: ["types", "@/types/**"] },
      { groupName: "config", elementNamePattern: ["@/config/**"] },
      { groupName: "lib", elementNamePattern: ["@/lib/**"] },
      { groupName: "hooks", elementNamePattern: ["@/hooks/**"] },
      { groupName: "ui", elementNamePattern: ["@/components/ui/**"] },
      { groupName: "components", elementNamePattern: ["@/components/**"] },
      { groupName: "registry", elementNamePattern: ["@/registry/**"] },
      { groupName: "styles", elementNamePattern: ["@/styles/**"] },
      { groupName: "app", elementNamePattern: ["@/app/**"] },
    ],
    groups: [
      "builtin",
      "react",
      "next",
      ["external", "unknown"],
      NEWLINE,
      "types",
      "config",
      "lib",
      "hooks",
      "ui",
      "components",
      "registry",
      "styles",
      "app",
      NEWLINE,
      ["parent", "sibling", "index"],
    ],
  },
  sortTailwindcss: {
    stylesheet: "apps/web/app/globals.css",
    functions: ["cn", "cva"],
  },
}
