import { type NextRequest, NextResponse } from "next/server"
import { PACKAGE_SCOPES, type PackageScope } from "@fabricator-ui/setup"
import { registryItemSchema } from "@fabricator-ui/setup/schema"

import { FABRICATOR_THEMED_ICONS } from "@/registry/fabricator"
import { usesFabricatorIcons } from "@/registry/fabricator-init"
import {
  DEFAULT_ICON_STYLE,
  getIconStyleVars,
  ICON_STYLES,
  isIconStyle,
} from "@/registry/fabricator/icon-style"
import {
  getSpinnerVariables,
  isSpinnerVariant,
} from "@/registry/fabricator/shared/lib/spinner-model"
import {
  buildAppShellItem,
  parseAppShellParams,
  parseAppShellTarget,
} from "@/app/(view)/app-shell/_lib/app-shell-source"
import { buildNativeAppShellItem } from "@/app/(view)/app-shell/_lib/app-shell-source-native"
import { toPackageItem } from "@/app/(view)/app-shell/_lib/package-item"

/**
 * An App Shell written out from the option cards' choices, as a registry item:
 * `fabcli add app-shell "<this URL>"`. A package install's `scope` names the
 * app's npm scope (`@fab-js`, the default, or `@fabricator-ui`).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const spinner = params.get("spinner")
  if (spinner !== null && !isSpinnerVariant(spinner)) {
    return NextResponse.json(
      { error: `Unknown spinner "${spinner}".` },
      { status: 400 }
    )
  }
  const iconStyle = params.get("iconStyle") ?? DEFAULT_ICON_STYLE
  if (!isIconStyle(iconStyle)) {
    return NextResponse.json(
      { error: `Unknown icon style "${iconStyle}".` },
      { status: 400 }
    )
  }
  const hasIconStyle = iconStyle !== DEFAULT_ICON_STYLE
  // Only a CLI that installs icons with a themed entry asks for them.
  const themedIcons =
    hasIconStyle || params.get("icons") === FABRICATOR_THEMED_ICONS
  const target = parseAppShellTarget(params)
  const options = parseAppShellParams(params, target)
  const isNative = params.get("platform") === "native"
  const scope = params.get("scope") ?? undefined
  if (scope !== undefined && !PACKAGE_SCOPES.includes(scope as PackageScope)) {
    return NextResponse.json(
      { error: `Unknown package scope "${scope}".` },
      { status: 400 }
    )
  }
  const source = isNative
    ? buildNativeAppShellItem(options, { themedIcons })
    : buildAppShellItem(options, {
        icons: usesFabricatorIcons(params),
        themedIcons,
        ...target,
      })
  // A package install imports the components; the CLI writes these files itself.
  const item = registryItemSchema.safeParse(
    params.get("distribution") === "package"
      ? toPackageItem(
          source,
          isNative ? "native" : "web",
          scope as PackageScope | undefined
        )
      : source
  )
  if (!item.success) {
    return NextResponse.json(
      { error: "Invalid registry item", details: item.error.format() },
      { status: 500 }
    )
  }
  const light = {
    ...(spinner && toCssVars(getSpinnerVariables(spinner), isNative)),
    ...(hasIconStyle &&
      (isNative
        ? { "icon-style": String(ICON_STYLES.indexOf(iconStyle)) }
        : getIconStyleVars(iconStyle))),
  }
  if (Object.keys(light).length > 0) item.data.cssVars = { light }
  return NextResponse.json(item.data)
}

/** A spinner's variables as cssVars; React Native reads its pattern by index alone. */
function toCssVars(variables: Record<string, string>, isNative: boolean) {
  return Object.fromEntries(
    Object.entries(variables)
      .filter(([key]) => !isNative || key === "--spinner-variant")
      .map(([key, value]) => [key.slice(2), value])
  )
}
