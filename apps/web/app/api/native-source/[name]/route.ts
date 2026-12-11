import { promises as fs } from "fs"
import path from "path"
import { registryItemSchema } from "shadcn/schema"

import { highlightCode } from "@/lib/highlight-code"
import { nativeItems } from "@/registry/native/_registry"

// The source of a React Native component, for the Manual tab of its docs
// page. The page loads it when the tab opens, so the React half doesn't
// carry the highlighted source of both platforms.
export const dynamic = "force-static"
export const dynamicParams = false

const COMPONENT_NAMES = new Set(
  nativeItems
    .filter((item) => item.type === "registry:ui")
    .map((item) => item.name)
)

const INSTALL_FOLDERS: Record<string, string> = {
  ui: "components/ui",
  lib: "lib",
  hooks: "hooks",
}

export function generateStaticParams() {
  return [...COMPONENT_NAMES].map((name) => ({ name }))
}

function getInstalledPath(file: string) {
  const folder = path.basename(path.dirname(file))
  return `${INSTALL_FOLDERS[folder] ?? "components"}/${path.basename(file)}`
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params
  if (!COMPONENT_NAMES.has(name)) return new Response(null, { status: 404 })
  const item = registryItemSchema.parse(
    JSON.parse(
      await fs.readFile(
        path.join(process.cwd(), "public/r/native", `${name}.json`),
        "utf8"
      )
    )
  )
  const files = await Promise.all(
    (item.files ?? []).map(async (file) => {
      const code = file.content ?? ""
      return {
        title: file.target ?? getInstalledPath(file.path),
        code,
        html: await highlightCode(code, "tsx"),
      }
    })
  )
  return Response.json({ dependencies: item.dependencies ?? [], files })
}
