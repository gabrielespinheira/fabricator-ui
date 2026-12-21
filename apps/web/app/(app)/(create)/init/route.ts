import { type NextRequest, NextResponse } from "next/server"
import { track } from "@vercel/analytics/server"
import { isPresetCode } from "shadcn/preset"
import { registryItemSchema } from "shadcn/schema"

import { createRemovedBaseResponse, isRemovedBase } from "@/lib/removed-bases"
import {
  buildPartialRegistryBase,
  buildRegistryBase,
  parseRegistryBaseParts,
} from "@/registry/config"
import {
  resolveFabricatorSearchParams,
  toFabricatorRegistryBase,
  usesFabricatorIcons,
  usesFabricatorPalette,
  withInstallFont,
} from "@/registry/fabricator-init"
import { lookCssVars, parseLook } from "@/registry/fabricator/look"
import { isSpinnerVariant } from "@/registry/fabricator/shared/lib/spinner-model"
import {
  buildNativeInit,
  isNativeInit,
  parseNativeLook,
} from "@/registry/native-init"
import { parseDesignSystemConfig } from "@/app/(app)/(create)/lib/parse-config"
import { getPresetCode } from "@/app/(app)/(create)/lib/preset-code"

export async function GET(request: NextRequest) {
  try {
    if (request.nextUrl.searchParams.get("distribution") === "package") {
      const look = parseLook(request.nextUrl.searchParams)
      if (!look.success) {
        return NextResponse.json({ error: look.error }, { status: 400 })
      }
      // The React package ships its own font setup, so a package look has
      // colours, shape, motion, density and loader only.
      const { light, dark } = lookCssVars({
        ...look.look,
        font: "inter",
        fontHeading: undefined,
      })
      return NextResponse.json({ light, dark })
    }
    const base = request.nextUrl.searchParams.get("base")
    if (base && isRemovedBase(base)) return createRemovedBaseResponse(base)
    const spinner = request.nextUrl.searchParams.get("spinner") ?? "orbit"
    if (!isSpinnerVariant(spinner)) {
      return NextResponse.json(
        { error: `Unknown spinner "${spinner}".` },
        { status: 400 }
      )
    }
    if (isNativeInit(request.nextUrl.searchParams)) {
      const look = parseNativeLook(request.nextUrl.searchParams)
      if (!look.success) {
        return NextResponse.json({ error: look.error }, { status: 400 })
      }
      return NextResponse.json(buildNativeInit(look.look, spinner))
    }

    const resolved = resolveFabricatorSearchParams(request.nextUrl.searchParams)
    if (!resolved.success) {
      return NextResponse.json({ error: resolved.error }, { status: 400 })
    }
    const searchParams = resolved.params

    const result = parseDesignSystemConfig(withInstallFont(searchParams))

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const lookResult = parseLook(searchParams)
    if (!lookResult.success) {
      return NextResponse.json({ error: lookResult.error }, { status: 400 })
    }

    const onlyResult = parseRegistryBaseParts(searchParams.get("only"))
    if (!onlyResult.success) {
      return NextResponse.json({ error: onlyResult.error }, { status: 400 })
    }

    const rawPreset = searchParams.get("preset")
    const presetCode =
      rawPreset && isPresetCode(rawPreset)
        ? rawPreset
        : getPresetCode(result.data)

    const registryBase = toFabricatorRegistryBase(
      onlyResult.parts
        ? buildPartialRegistryBase(result.data, onlyResult.parts)
        : buildRegistryBase(result.data),
      {
        config: result.data,
        palette: usesFabricatorPalette(request.nextUrl.searchParams),
        look: lookResult.look,
        spinner,
        icons: usesFabricatorIcons(request.nextUrl.searchParams),
        isPartial: onlyResult.parts !== undefined,
        parts: onlyResult.parts,
      }
    )
    const parseResult = registryItemSchema.safeParse(registryBase)

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid registry base item",
          details: parseResult.error.format(),
        },
        { status: 500 }
      )
    }

    if (searchParams.get("track") === "1") {
      void track("create_app", {
        ...result.data,
        preset: presetCode,
      })
    }

    return NextResponse.json(parseResult.data)
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "An unknown error occurred",
      },
      { status: 500 }
    )
  }
}
