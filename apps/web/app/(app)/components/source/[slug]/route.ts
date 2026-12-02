import { notFound } from "next/navigation"
import { NextResponse, type NextRequest } from "next/server"

import { formatCode } from "@/lib/format-code"
import { readFileFromRoot } from "@/lib/read-file"
import { getDemoItem } from "@/lib/registry"
import { restoreIconImports } from "@/lib/site-icons-display"

import { getExampleName } from "../../_lib/gallery"
import { getShowcasePath, isShowcaseSlug } from "../../_lib/showcases"

// The code behind a /components card, as readers copy it: formatted and
// rewritten to the paths the CLI writes. A showcase's own file when the card
// has one, otherwise the docs example. The dialog's Code tab fetches it on
// demand, so the page itself carries no source.

const STYLE = "base-fabricator"

export const revalidate = false
export const dynamic = "force-static"
export const dynamicParams = true

async function readSource(slug: string) {
  if (isShowcaseSlug(slug)) {
    return restoreIconImports(await readFileFromRoot(getShowcasePath(slug)))
  }
  const item = await getDemoItem(getExampleName(slug), STYLE)
  return item?.files[0]?.content
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const content = await readSource(slug)
  if (!content) notFound()

  const code = await formatCode(content, STYLE)
  return new NextResponse(code, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}

export function generateStaticParams() {
  return []
}
