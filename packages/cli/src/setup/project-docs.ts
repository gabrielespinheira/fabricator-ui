import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import {
  AUTH_BLOCK,
  formatCommand,
  forPackageManager,
  getAuthLabel,
  getBackendLabel,
  getBaseLabel,
  getExpoBuildCommand,
  getFrameworkLabel,
  getNextSteps,
  getToolingLabel,
  hasExpoApp,
  hasTauriMobile,
  hasWebApp,
  mergeAgentInstructions,
  mergeClaudeImport,
  type PackageManager,
  projectName,
  type ProjectSetup,
  REACT_NATIVE_PACKAGE,
  REACT_NATIVE_PACKAGE_STYLES,
  REACT_PACKAGE,
  REACT_PACKAGE_TAILWIND,
  RUNNERS,
} from "@fabricator-ui/setup"
import { z } from "zod"

import {
  getBaseFromStyle,
  hasRegistry,
  readComponentsJson,
} from "../utils/config"
import { DEFAULT_BASE_URL } from "../utils/urls"
import { getConvexDocsPath } from "./backend"
import { writeDesignGuide } from "./skill"

const DOCS_URL = `${DEFAULT_BASE_URL}/docs`
const EXPO_ENVIRONMENT =
  "https://docs.expo.dev/get-started/set-up-your-environment/"
const uiAliasesSchema = z.object({ ui: z.string() })

function describeStack(
  setup: ProjectSetup,
  packageManager: PackageManager,
  base = setup.base
) {
  const stack = ["TypeScript", packageManager]
  if (hasWebApp(setup)) {
    stack.unshift(
      getFrameworkLabel(setup.framework),
      "React",
      "Tailwind CSS",
      getBaseLabel(base)
    )
    if (setup.framework === "laravel") stack.push("Inertia")
  }
  if (hasExpoApp(setup)) {
    stack.push("Expo Router", "React Native", "Uniwind")
  }
  if (hasTauriMobile(setup) && setup.desktop !== "tauri") stack.push("Tauri")
  if (setup.desktop !== "none") {
    stack.push(setup.desktop === "tauri" ? "Tauri" : "Electron")
  }
  if (setup.backend !== "none") stack.push(getBackendLabel(setup.backend))
  if (setup.project === "monorepo") {
    // Bun can be the package manager, the runner and the tooling: name it once.
    const add = (label: string) => {
      const name = label.toLowerCase()
      if (!stack.some((item) => item.toLowerCase() === name)) stack.push(label)
    }
    if (hasWebApp(setup)) {
      add(
        RUNNERS.find(({ value }) => value === setup.runner)?.label ??
          setup.runner
      )
    }
    add(getToolingLabel(setup.tooling))
  }
  return stack.join(" · ")
}

function shellBlock(commands: string[]) {
  return ["```sh", ...commands, "```"].join("\n")
}

function renderQuickStart(setup: ProjectSetup, packageManager: PackageManager) {
  if (setup.framework === "laravel") {
    return [
      "## Getting started",
      "Install [PHP, Composer and Node.js](https://laravel.com/docs/installation). On a fresh clone, run the setup script to install dependencies, create the environment file and run migrations.",
      shellBlock(["composer run setup", "composer run dev"]),
    ].join("\n\n")
  }

  const commands =
    setup.framework === "expo"
      ? [
          {
            label: "Start Metro",
            code: forPackageManager("npm run start", packageManager),
          },
        ]
      : getNextSteps(setup, packageManager).slice(1)
  const launch =
    commands.length === 1
      ? shellBlock(commands.map(({ code }) => code))
      : [
          "| Task | Command |",
          "| --- | --- |",
          ...commands.map(({ label, code }) => `| ${label} | \`${code}\` |`),
        ].join("\n")

  return [
    "## Getting started",
    "Install dependencies from the project root.",
    shellBlock([`${packageManager} install`]),
    ...(hasExpoApp(setup)
      ? [
          `For the first native build, [set up Xcode or Android Studio](${EXPO_ENVIRONMENT}) and run the command for your platform${setup.mobile ? " from `apps/mobile`" : ""}.`,
          `- **iOS** \`${getExpoBuildCommand(packageManager, "ios")}\`\n- **Android** \`${getExpoBuildCommand(packageManager, "android")}\``,
        ]
      : []),
    ...(setup.desktop === "tauri" || hasTauriMobile(setup)
      ? [
          "Install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) before starting a Tauri app.",
        ]
      : []),
    "Start development from the project root.",
    launch,
  ].join("\n\n")
}

function renderWorkspace(setup: ProjectSetup) {
  if (setup.project !== "monorepo") return []
  return [
    "## Project layout",
    [
      ...(hasWebApp(setup)
        ? [
            `- [\`apps/web\`](apps/web) contains the ${getFrameworkLabel(setup.framework)} ${setup.web ? "app" : "renderer shared by the selected hosts"}.`,
            ...(setup.distribution === "source"
              ? [
                  "- [`packages/ui`](packages/ui) contains shared web components, styles and utilities.",
                ]
              : []),
          ]
        : []),
      ...(setup.mobile
        ? [
            hasTauriMobile(setup)
              ? "- [`apps/mobile`](apps/mobile) contains the Tauri mobile host for apps/web."
              : "- [`apps/mobile`](apps/mobile) contains the Expo app and its native components.",
          ]
        : []),
      ...(setup.desktop !== "none"
        ? [
            `- [\`apps/desktop\`](apps/desktop) contains the ${setup.desktop === "tauri" ? "Tauri" : "Electron"} window and desktop configuration.`,
          ]
        : []),
      ...(setup.backend !== "none"
        ? [
            `- [\`packages/backend\`](packages/backend) contains the ${getBackendLabel(setup.backend)} backend. Its README covers running and changing it.`,
          ]
        : []),
    ].join("\n"),
  ]
}

function renderComponentDocs(
  root: string,
  setup: ProjectSetup,
  packageManager: PackageManager,
  needsLaravelSetup: boolean
) {
  if (setup.distribution === "package") {
    return [
      "## Fabricator UI",
      ...(setup.designMd
        ? ["Read [DESIGN.md](DESIGN.md) before changing a screen."]
        : []),
      ...(hasWebApp(setup)
        ? [
            `The React renderer uses \`${REACT_PACKAGE}\` in \`apps/web\`. Each component loads its own CSS; the app stylesheet imports \`${REACT_PACKAGE_TAILWIND}\` after Tailwind so the app's own classes reach the theme. \`add\` lists what the installed package exports.`,
            `\`\`\`tsx\nimport { Button } from "${REACT_PACKAGE}/button"\n\`\`\``,
          ]
        : []),
      ...(hasExpoApp(setup)
        ? [
            `Expo uses \`${REACT_NATIVE_PACKAGE}\` in \`apps/mobile\`. The Uniwind stylesheet loads \`${REACT_NATIVE_PACKAGE_STYLES}\` and the router mounts the package's FabricatorRoot.`,
            `\`\`\`tsx\nimport { Button } from "${REACT_NATIVE_PACKAGE}/button"\n\`\`\``,
          ]
        : []),
      `Update Fabricator UI packages with \`${formatCommand(["update"], packageManager)}\`.`,
      `[Compare install methods](${DOCS_URL}/installation/install-methods).`,
    ]
  }
  const isWorkspace = setup.project === "monorepo"
  const targets = [
    ...(hasWebApp(setup)
      ? [
          {
            directory: isWorkspace ? "apps/web" : "",
            label: getBaseLabel(setup.base),
          },
        ]
      : []),
    ...(hasExpoApp(setup)
      ? [{ directory: isWorkspace ? "apps/mobile" : "", label: "React Native" }]
      : []),
  ]

  return [
    "## Fabricator UI",
    ...(setup.designMd
      ? [
          "Read [DESIGN.md](DESIGN.md) for screen layouts, component choices and the UI review checklist.",
        ]
      : []),
    ...(needsLaravelSetup
      ? [
          `The React starter comes with its own UI configuration. Run this once to configure the Fabricator theme and registry for ${getBaseLabel(setup.base)}. See the [Laravel guide](${DOCS_URL}/installation/laravel).`,
          shellBlock([
            formatCommand(
              [
                "init",
                "--force",
                "--base",
                setup.base,
                "--no-reinstall",
                "--yes",
              ],
              packageManager
            ),
          ]),
        ]
      : []),
    "The CLI copies components from the `@fabricator` registry into the project as editable source. Start with the components you already have.",
    ...targets.flatMap(({ directory, label }) => {
      const configPath = directory
        ? `${directory}/components.json`
        : "components.json"
      const config = readComponentsJson(path.join(root, directory))
      const aliases =
        config.exists && "config" in config
          ? uiAliasesSchema.safeParse(config.config.aliases).data
          : undefined
      const cwd = directory ? ["--cwd", directory] : []
      return [
        ...(isWorkspace ? [`### ${label}`] : []),
        `Find the registry and import aliases in [\`${configPath}\`](${configPath}). Use \`docs\` to find examples and API references. Use \`add\` to copy a component into the project.`,
        shellBlock([
          formatCommand(["docs", "button", ...cwd], packageManager),
          formatCommand(["add", "card", ...cwd], packageManager),
        ]),
        ...(aliases
          ? [
              "Import components from the configured alias.",
              `\`\`\`tsx\nimport { Button } from "${aliases.ui}/button"\n\`\`\``,
            ]
          : []),
      ]
    }),
    "## Reference",
    [
      `- [Fabricator UI docs](${DOCS_URL})`,
      `- [CLI reference](${DOCS_URL}/cli)`,
      ...(hasWebApp(setup) && !needsLaravelSetup
        ? [
            `- [Button for ${getBaseLabel(setup.base)}](${DOCS_URL}/components/button)`,
          ]
        : []),
      ...(hasExpoApp(setup)
        ? [
            `- [Fabricator UI for React Native](${DOCS_URL}/installation/react-native)`,
            `- [React Native differences](${DOCS_URL}/installation/react-native-differences)`,
          ]
        : []),
    ].join("\n"),
  ]
}

function readIfPresent(file: string) {
  return existsSync(file) ? readFileSync(file, "utf8") : undefined
}

export function writeProjectDocs(
  root: string,
  setup: ProjectSetup,
  packageManager: PackageManager
) {
  if (setup.project === "existing") return

  const title = projectName(setup)
    .replace(/\s+/g, " ")
    .replace(/[\\`*_[\]<>#]/g, "\\$&")
  const laravelConfig =
    setup.framework === "laravel" ? readComponentsJson(root) : undefined
  const config =
    laravelConfig && "config" in laravelConfig
      ? laravelConfig.config
      : undefined
  const needsLaravelSetup =
    setup.framework === "laravel" && !hasRegistry(config)
  const base = getBaseFromStyle(config?.style) ?? setup.base
  const stack = describeStack(setup, packageManager, base)
  if (setup.designMd && !existsSync(path.join(root, "DESIGN.md"))) {
    writeDesignGuide(root)
  }
  writeFileSync(
    path.join(root, "README.md"),
    [
      `# ${title}`,
      ...(needsLaravelSetup ? [stack] : ["Built with Fabricator UI.", stack]),
      renderQuickStart(setup, packageManager),
      ...renderWorkspace(setup),
      ...renderComponentDocs(
        root,
        { ...setup, base },
        packageManager,
        needsLaravelSetup
      ),
    ].join("\n\n") + "\n"
  )

  if (setup.agentsMd) {
    writeAgentInstructions(root, setup, packageManager, {
      title,
      stack,
      needsLaravelSetup,
    })
  }
}

/** Fabricator UI's section of AGENTS.md, merged beside the template's. */
function writeAgentInstructions(
  root: string,
  setup: ProjectSetup,
  packageManager: PackageManager,
  {
    title,
    stack,
    needsLaravelSetup,
  }: { title: string; stack: string; needsLaravelSetup: boolean }
) {
  const hasSkill = setup.skill && setup.assistants.length > 0
  const agents = path.join(root, "AGENTS.md")
  writeFileSync(
    agents,
    mergeAgentInstructions(
      readIfPresent(agents),
      [
        `## ${title}`,
        "",
        needsLaravelSetup ? stack : `${stack} · Fabricator UI`,
        "",
        ...(setup.designMd
          ? ["- Read [DESIGN.md](DESIGN.md) before changing a screen."]
          : []),
        ...getBackendAgentLines(setup, packageManager),
        ...getToolingAgentLines(setup),
        ...(hasSkill
          ? ["- Load the `fabricator` skill before writing UI code."]
          : []),
        needsLaravelSetup
          ? "- See [README.md](README.md#fabricator-ui) for Fabricator UI setup and component commands."
          : setup.distribution === "package"
            ? getPackageImportLine(setup)
            : "- Reuse local Fabricator UI components. See [README.md](README.md#fabricator-ui) for component paths and CLI commands.",
      ].join("\n")
    )
  )
  // Claude Code reads AGENTS.md when there's no CLAUDE.md (v2.1.277 and
  // later), so a new project needs none. One with its own CLAUDE.md, which
  // hides AGENTS.md, imports it; the template's bare import goes.
  const claude = path.join(root, "CLAUDE.md")
  const claudeFile = readIfPresent(claude)
  if (claudeFile === undefined) return
  if (claudeFile.trim() === "@AGENTS.md") rmSync(claude)
  else writeFileSync(claude, mergeClaudeImport(claudeFile))
}

/** Vite+ ships its own agent guide, which matches the installed version. */
function getToolingAgentLines(setup: ProjectSetup) {
  return [
    ...(setup.tooling === "bun"
      ? [
          "- Bun lints, formats and type-checks this workspace: `bun lint`, `bun fmt` and `bun check`, configured in `bunfig.toml`. `bun lint --doctor` and `bun fmt --doctor` show what runs; `bun lint --explain <rule>` explains a rule.",
        ]
      : []),
    ...(setup.runner === "bun"
      ? [
          "- `bun run --filter '*' <task>` runs a task in every package, dependencies first. There is no task cache.",
        ]
      : []),
    ...(setup.tooling === "vite-plus" || setup.runner === "vite-plus"
      ? [
          "- Vite+ runs this workspace's tooling: read `node_modules/vite-plus/AGENTS.md` before changing scripts, lint or format config.",
        ]
      : []),
  ]
}

/** Where agents learn the backend: its README, and Convex's own docs. */
function getBackendAgentLines(
  setup: ProjectSetup,
  packageManager: PackageManager
) {
  if (setup.backend === "none") return []
  const label = getBackendLabel(setup.backend)
  return [
    `- The ${label} backend lives in \`packages/backend\`; read [its README](packages/backend/README.md) before changing it.`,
    ...(setup.backend === "convex"
      ? [
          `- Read \`${getConvexDocsPath(packageManager)}\` before writing Convex code; it matches the installed version.`,
        ]
      : []),
    ...(setup.auth === "none"
      ? []
      : [
          `- ${getAuthLabel(setup.auth)} signs people in: each app calls it from \`lib/auth.ts\`, and the pages are in \`blocks/${AUTH_BLOCK}\`. The sign-in page doesn't protect data: check who is asking in ${setup.auth === "convex" ? "each Convex function, with `getAuthUserId(ctx)`" : "row level security policies, with `auth.uid()`"}.`,
        ]),
  ]
}

/** Where a package project's agents import components from, per app. */
function getPackageImportLine(setup: ProjectSetup) {
  const see =
    "See [README.md](README.md#fabricator-ui) for styling and upgrades."
  const hasExpo = setup.mobile && !hasTauriMobile(setup)
  if (hasWebApp(setup) && hasExpo)
    return `- Import supported components from \`${REACT_PACKAGE}/<component>\` in \`apps/web\` and \`${REACT_NATIVE_PACKAGE}/<component>\` in \`apps/mobile\`. ${see}`
  const packageName = hasExpo ? REACT_NATIVE_PACKAGE : REACT_PACKAGE
  return `- Import supported components from \`${packageName}/<component>\`. ${see}`
}
