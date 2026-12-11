import { NextResponse } from "next/server"

import { siteConfig } from "@/lib/config"
import { processMdxForLLMs } from "@/lib/llm"
import { SITE_STYLE_NAME } from "@/lib/site-style"
import { source } from "@/lib/source"

export const revalidate = false
export const dynamic = "force-static"

// Every docs page as one Markdown file for AI tools, less the changelog.
const SKIPPED_PREFIXES = ["changelog/"]

export async function GET() {
  const pages = source
    .getPages()
    .filter(
      (page) =>
        !SKIPPED_PREFIXES.some((prefix) =>
          page.slugs.join("/").startsWith(prefix)
        )
    )

  const sections = await Promise.all(
    pages.map(async (page) => {
      const content = processMdxForLLMs(
        (await page.data.getText("raw")).replace(/^---\n[\s\S]*?\n---\n/, ""),
        SITE_STYLE_NAME
      )
      return [
        `# ${page.data.title}`,
        `URL: ${siteConfig.url}${page.url}`,
        page.data.description ?? "",
        content.trim(),
      ]
        .filter(Boolean)
        .join("\n\n")
    })
  )

  const header = `# ${siteConfig.name}\n\n> ${siteConfig.description}\n\nFull documentation in one file. An index of pages is at ${siteConfig.url}/llms.txt.`

  return new NextResponse([header, ...sections].join("\n\n---\n\n") + "\n", {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  })
}
