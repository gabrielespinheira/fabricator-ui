import { compareVersions } from "../update/packages"
import type { ProjectPackageJson } from "./native"

// UI SDK's peer dependencies: React 19, and the React types that declare its
// newer hooks.
const UI_SDK_MINIMUMS = [
  { name: "react", minimum: "19.0.0" },
  { name: "@types/react", minimum: "19.2.10" },
] as const

type UnmetRequirement = {
  name: (typeof UI_SDK_MINIMUMS)[number]["name"]
  declared: string
  minimum: string
}

/** `^19.2.10` → `19.2.10`; `undefined` for a tag, a workspace or a URL. */
function toDeclaredVersion(range: string | undefined) {
  if (!range) return undefined
  return /^[\^~>=v\s]*(\d+\.\d+\.\d+(?:-[\w.]+)?)$/.exec(range)?.[1]
}

/** The React packages a project declares below what UI SDK needs. */
function findUnmetUiSdkRequirements(
  packageJson: ProjectPackageJson | undefined
): UnmetRequirement[] {
  return UI_SDK_MINIMUMS.flatMap(({ name, minimum }) => {
    const declared = toDeclaredVersion(
      packageJson?.dependencies?.[name] ?? packageJson?.devDependencies?.[name]
    )
    if (!declared || compareVersions(declared, minimum) >= 0) return []
    return [{ name, declared, minimum }]
  })
}

function getUiSdkRequirementsMessage(unmet: UnmetRequirement[]) {
  return unmet
    .map(
      ({ name, declared, minimum }) =>
        `UI SDK needs ${name} ${minimum} or later (this project has ${declared}). Install ${name}@^${minimum}, or use -b base.`
    )
    .join("\n")
}

export {
  findUnmetUiSdkRequirements,
  getUiSdkRequirementsMessage,
  toDeclaredVersion,
  type UnmetRequirement,
}
