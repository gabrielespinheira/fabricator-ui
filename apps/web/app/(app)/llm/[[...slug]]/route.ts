import { notFound } from "next/navigation"
import { NextResponse, type NextRequest } from "next/server"

import { getComponentPageName, toComponentMarkdown } from "@/lib/component-page"
import { processMdxForLLMs } from "@/lib/llm"
import { getNativeDoc } from "@/lib/native-docs"
import { SITE_STYLE_NAME } from "@/lib/site-style"
import { source } from "@/lib/source"

export const revalidate = false
export const dynamic = "force-static"
export const dynamicParams = true

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await params

  const page = source.getPage(slug)

  if (!page) {
    notFound()
  }

  const componentName = getComponentPageName(slug)
  const nativeDoc = componentName ? getNativeDoc(componentName) : undefined
  const processedContent = processMdxForLLMs(
    toComponentMarkdown({
      page: await page.data.getText("raw"),
      reactNative: nativeDoc ? await nativeDoc.getText("raw") : null,
    }),
    SITE_STYLE_NAME
  )

  return new NextResponse(processedContent, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  })
}

export function generateStaticParams() {
  return []
}
