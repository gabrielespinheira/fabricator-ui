import { defineConfig } from "vite-plus"

// Keep generator-owned bytes reproducible across the registry build, CI and hooks.
const BUILD_OUTPUT = [
  "**/node_modules/**",
  "**/dist/**",
  "**/.next/**",
  "**/build/**",
  "**/.source/**",
  "**/.turbo/**",
  "tmp/**",
  ".worktrees/**",
  "apps/web/generated/explorer/**",
  "apps/web/registry/{base,ui-sdk,radix,aria}-*/**",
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
  "apps/web/content/native-docs/**",
  "apps/web/content/docs/components/{density,direction,fabricator-root,sonner,text,time-wheel}.mdx",
  "apps/web/content/docs/installation/react-native-differences.mdx",
  "skills/fabricator/wireframes/elements.md",
]

// Scaffold payloads are validated in real projects by the CLI end-to-end suite.
const TOOL_EXCLUSIONS = [
  ...GENERATED,
  "packages/cli/templates/**",
  "packages/icons-core/sources/**",
  "apps/web/app/og/*-otf.json",
  "**/__fixtures__/**",
]

const NEWLINE = { newlinesBetween: true }

export default defineConfig({
  fmt: {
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
  },
  // The rules ESLint ran on the website: Next.js core web vitals, React and its
  // hooks, and typescript-eslint's recommended set, with type-only imports inline.
  lint: {
    ignorePatterns: [
      ...TOOL_EXCLUSIONS,
      "apps/web/next-env.d.ts",
      // React Native source, checked by `bun run demo check` and the CLI's Expo test.
      "apps/web/registry/native/hooks/**",
      "apps/web/registry/native/lib/*.tsx",
      "apps/web/registry/native/lib/{apply-look,field-frame,field-model,motion,sounds}.ts",
      "apps/web/registry/native/ui/**",
      "apps/web/registry/native/components/**",
      "apps/web/registry/native/blocks/**",
      "apps/web/examples/native/**",
    ],
    plugins: ["eslint", "typescript", "react", "jsx-a11y", "oxc"],
    overrides: [
      {
        files: ["apps/web/**/*.{ts,tsx,mts,js,mjs,cjs}"],
        plugins: ["nextjs", "react", "typescript", "eslint", "jsx-a11y", "oxc"],
        rules: {
          "nextjs/no-html-link-for-pages": "off",
          "nextjs/no-img-element": "off",
        },
      },
    ],
    options: { typeAware: true, typeCheck: true },
    rules: {
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "warn",
      // Off in the ESLint config this replaces.
      "react/incompatible-library": "off",
      "react/purity": "off",
      "eslint/no-unused-vars": "off",
      "typescript/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
    },
  },
  staged: {
    "{apps/web,scripts,packages/{cli,editor-native,html,icons,icons-core,icons-react-native,icons-static,setup}}/**/*.{ts,tsx,mts,js,mjs,cjs}":
      [
        "vp lint --fix --no-error-on-unmatched-pattern",
        "vp fmt --no-error-on-unmatched-pattern",
      ],
    "./vite.config.ts": ["vp lint --fix", "vp fmt"],
    "{demos,packages/tests}/**/*.{ts,tsx,mts,js,mjs,cjs}":
      "vp fmt --no-error-on-unmatched-pattern",
    "apps/web/registry/styles/{fabricator,native}/*.css": "vp fmt",
    "{apps/web,packages,demos}/**/*.{md,mdx,json,jsonc}":
      "vp fmt --no-error-on-unmatched-pattern",
    "{package.json,turbo.json,.commitlintrc.json,.github/workflows/*.{yml,yaml}}":
      "vp fmt",
  },
})
