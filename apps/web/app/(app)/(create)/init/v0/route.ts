import { after, type NextRequest, NextResponse } from "next/server"
import { track } from "@vercel/analytics/server"

import { resolveFabricatorSearchParams } from "@/registry/fabricator-init"
import { isPresetCode } from "@/registry/preset"
import { parseDesignSystemConfig } from "@/app/(app)/(create)/lib/parse-config"
import { getPresetCode } from "@/app/(app)/(create)/lib/preset-code"
import { buildV0Payload } from "@/app/(app)/(create)/lib/v0"

export async function GET(request: NextRequest) {
  try {
    const resolved = resolveFabricatorSearchParams(request.nextUrl.searchParams)
    if (!resolved.success) {
      return NextResponse.json({ error: resolved.error }, { status: 400 })
    }
    const searchParams = resolved.params
    const result = parseDesignSystemConfig(searchParams)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const rawPreset = searchParams.get("preset")
    const presetCode =
      rawPreset && isPresetCode(rawPreset)
        ? rawPreset
        : getPresetCode(result.data)

    // Defer analytics to after response is sent.
    after(async () => {
      await track("create_open_in_v0", {
        ...result.data,
        preset: presetCode,
      })
    })

    const payload = await buildV0Payload(result.data)

    return NextResponse.json(payload)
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
