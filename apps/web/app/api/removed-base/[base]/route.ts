import { createRemovedBaseResponse, isRemovedBase } from "@/lib/removed-bases"

// next.config.mjs rewrites a removed base's registry URLs here.
export async function GET(
  _request: Request,
  context: { params: Promise<{ base: string }> }
) {
  const { base } = await context.params
  if (!isRemovedBase(base)) return new Response(null, { status: 404 })
  return createRemovedBaseResponse(base)
}
