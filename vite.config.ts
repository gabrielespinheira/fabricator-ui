import { defineConfig } from "vite-plus"

// Generated output and copies the registry build formats with Prettier 3.6.2,
// so their bytes match upstream (docs/MAINTAINING.md). Oxfmt never rewrites them.
const GENERATED = [
  "**/node_modules/**",
  "**/dist/**",
  "**/.next/**",
  "**/build/**",
  "**/.source/**",
  "**/.turbo/**",
  "**/generated/**",
  "tmp/**",
  ".worktrees/**",
  "packages/cli/templates/**",
  "apps/web/public/r/**",
  "apps/web/styles/**",
  "apps/web/registry/styles/**/*.css",
  "apps/web/registry/**/__index__.tsx",
  "apps/web/**/__components__/**",
  "apps/web/registry/icons/__*__.ts",
  "apps/web/examples/__index__.tsx",
  "apps/web/examples/native/__index__.ts",
  "apps/web/content/docs/components/native/**",
  "apps/web/content/docs/components/calendar.mdx",
  "apps/web/content/docs/installation/react-native-differences.mdx",
]

const NEWLINE = { newlinesBetween: true }

export default defineConfig({
  fmt: {
    ignorePatterns: GENERATED,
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
  },
  // The rules ESLint ran on the website: Next.js core web vitals, React and its
  // hooks, and typescript-eslint's recommended set, with type-only imports inline.
  lint: {
    ignorePatterns: [
      ...GENERATED,
      "apps/web/next-env.d.ts",
      // React Native source, checked by `bun run demo check` and the CLI's Expo test.
      "apps/web/registry/native/ui/**",
      "apps/web/registry/native/components/**",
      "apps/web/registry/native/blocks/**",
      "apps/web/examples/native/**",
    ],
    plugins: ["eslint", "typescript", "react", "nextjs", "jsx-a11y", "oxc"],
    options: { typeAware: true },
    rules: {
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "warn",
      // Off in the ESLint config this replaces.
      "react/incompatible-library": "off",
      "react/purity": "off",
      "eslint/no-unused-vars": "off",
      "nextjs/no-html-link-for-pages": "off",
      "nextjs/no-img-element": "off",
      "typescript/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
    },
  },
  // Format what each package's format:check covers; lint what `bun run lint` does.
  staged: {
    "apps/web/**/*.{ts,tsx}": ["vp lint --fix", "vp fmt"],
    "apps/web/**/*.mdx": "vp fmt",
    "{packages,demos}/**/*.{ts,tsx,mts,mjs,cjs}": "vp fmt",
  },
})
