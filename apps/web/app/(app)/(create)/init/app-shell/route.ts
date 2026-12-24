import { type NextRequest, NextResponse } from "next/server"
import { PACKAGE_SCOPES, type PackageScope } from "@fabricator-ui/setup"
import { registryItemSchema } from "shadcn/schema"

import { usesFabricatorIcons } from "@/registry/fabricator-init"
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
    ? buildNativeAppShellItem(options)
    : buildAppShellItem(options, {
        icons: usesFabricatorIcons(params),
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
  if (spinner) {
    const variables = getSpinnerVariables(spinner)
    item.data.cssVars = {
      light: Object.fromEntries(
        Object.entries(variables)
          .filter(
            ([key]) =>
              params.get("platform") !== "native" || key === "--spinner-variant"
          )
          .map(([key, value]) => [key.slice(2), value])
      ),
    }
  }
  return NextResponse.json(item.data)
}
