import { promises as fs, readdirSync } from "fs"
import path from "path"

import { highlightCode } from "@/lib/highlight-code"

// The React Native example of a component page, which `bun run native:docs`
// writes beside the page's half. The page loads it when that half is first
// shown, so the React half doesn't carry its highlighted code.
export const dynamic = "force-static"
export const dynamicParams = false

const EXAMPLES_DIR = path.join(process.cwd(), "content/native-docs/examples")
const SUFFIX = "-example.tsx"

const EXAMPLE_NAMES = new Set(
  readdirSync(EXAMPLES_DIR)
    .filter((file) => file.endsWith(SUFFIX))
    .map((file) => file.slice(0, -SUFFIX.length))
)

export function generateStaticParams() {
  return [...EXAMPLE_NAMES].map((name) => ({ name }))
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params
  if (!EXAMPLE_NAMES.has(name)) return new Response(null, { status: 404 })
  const title = `${name}${SUFFIX}`
  const code = await fs.readFile(path.join(EXAMPLES_DIR, title), "utf8")
  return Response.json({ title, code, html: await highlightCode(code, "tsx") })
}
