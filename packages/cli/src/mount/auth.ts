// Puts the session around an app and its account row on the home page. Like the
// other mounts, each change knows the shapes the templates write and returns null
// for anything else.

import { insertAfterImports } from "./root"

const NAVIGATORS = "App|Outlet|Slot|Stack|Tabs"

/** What the app renders, outermost first. */
const APP_ELEMENTS = [
  /^( *)<Pages>\n[\s\S]*?^\1<\/Pages>$/m,
  /^( *)<AppShellRoot>\n[\s\S]*?^\1<\/AppShellRoot>$/m,
  /^( *)<AppShellRoot>\{children\}<\/AppShellRoot>$/m,
  new RegExp(`^( *)<(?:${NAVIGATORS}) \\/>$`, "m"),
  /^( *)\{children\}$/m,
]

const RETURNED = new RegExp(`^( *)return (<(?:${NAVIGATORS}) \\/>);?$`, "m")

/** `<AuthRoot>` around the app, inside FabricatorRoot. */
export function mountAuthRoot(source: string, importPath: string) {
  if (source.includes("<AuthRoot>")) return source
  const wrapped = wrapApp(source)
  return (
    wrapped &&
    insertAfterImports(wrapped, `import { AuthRoot } from "${importPath}"`)
  )
}

function wrapApp(source: string) {
  for (const pattern of APP_ELEMENTS) {
    const match = pattern.exec(source)
    if (!match) continue
    const indent = match[1] ?? ""
    return source.replace(
      match[0],
      () =>
        `${indent}<AuthRoot>\n${match[0].replace(/^/gm, "  ")}\n${indent}</AuthRoot>`
    )
  }
  const returned = RETURNED.exec(source)
  if (returned) {
    const [line, indent = "", element] = returned
    return source.replace(
      line,
      () =>
        `${indent}return (\n${indent}  <AuthRoot>\n${indent}    ${element}\n${indent}  </AuthRoot>\n${indent})`
    )
  }
  return source.split("{children}").length === 2
    ? source.replace("{children}", "<AuthRoot>{children}</AuthRoot>")
    : null
}

/** The account row, under the backend's status. */
export function insertAccountStatus(source: string, importPath: string) {
  if (source.includes("<AccountStatus")) return source
  const status = /^( *)<BackendStatus \/>$/m.exec(source)
  if (!status) return null
  return insertAfterImports(
    source.replace(status[0], `${status[0]}\n${status[1]}<AccountStatus />`),
    `import { AccountStatus } from "${importPath}"`
  )
}

const SAMPLE_USER = /^const user = \{ name: "[^"]*", email: "[^"]*" \};?\n\n?/m
const SIGN_OUT_ITEM =
  /<DropdownMenuItem>(\s*(?:<Text>)?Sign out(?:<\/Text>)?\s*)<\/DropdownMenuItem>/
const MENU_ITEMS = /^function UserMenuItems\(\) \{\n/m
const LAYOUT = /^export function AppShellLayout\([\s\S]*?^\}\) \{\n/m

/** The App Shell's user menu, showing who is signed in instead of its sample. */
export function mountAccountMenu(
  source: string,
  importPath: string,
  isNative: boolean
) {
  if (source.includes("useAccountMenu(")) return source
  const patterns = [SAMPLE_USER, SIGN_OUT_ITEM, MENU_ITEMS, LAYOUT]
  if (!patterns.every((pattern) => pattern.test(source))) return null
  return insertAfterImports(
    source
      .replace(SAMPLE_USER, "")
      .replace(
        SIGN_OUT_ITEM,
        (_item, label: string) =>
          `<DropdownMenuItem ${isNative ? "onPress" : "onClick"}={signOut}>${label}</DropdownMenuItem>`
      )
      .replace(
        MENU_ITEMS,
        (line) => `${line}  const { signOut } = useAccountMenu()\n`
      )
      .replace(
        LAYOUT,
        (head) => `${head}  const { user } = useAccountMenu()\n`
      ),
    `import { useAccountMenu } from "${importPath}"`
  )
}
