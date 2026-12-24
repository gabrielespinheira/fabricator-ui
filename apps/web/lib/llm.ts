import fs from "fs"
import { ExamplesIndex } from "@/examples/__index__"

import {
  getCompositeSource,
  getDrawerSource,
  getLessonName,
} from "@/lib/composite"
import { PAGES_NEW } from "@/lib/docs"
import { getPagesFromFolder, type PageTreeFolder } from "@/lib/page-tree"
import { restoreIconImports } from "@/lib/site-icons-display"
import { source } from "@/lib/source"
import { absoluteUrl } from "@/lib/utils"
import { Index as StylesIndex } from "@/registry/__index__"
import { BASES } from "@/registry/bases"
import { Index as BasesIndex } from "@/registry/bases/__index__"
import { type Style } from "@/registry/site-styles"

function getBaseForStyle(styleName: string) {
  for (const base of BASES) {
    if (styleName.startsWith(`${base.name}-`)) {
      return base.name
    }
  }
  return null
}

function getDemoFilePath(name: string, styleName: string) {
  const base = getBaseForStyle(styleName)
  const demo =
    ExamplesIndex[styleName]?.[name] ??
    (base ? ExamplesIndex[base]?.[name] : undefined)
  if (!demo) {
    return null
  }
  return demo.filePath
}

function getRegistryEntry(name: string, styleName: string) {
  const base = getBaseForStyle(styleName)
  return (
    StylesIndex[styleName]?.[name] ??
    (base ? BasesIndex[base]?.[name] : undefined)
  )
}

function getComponentsList(variant: "all" | "new") {
  const componentsFolder = source.pageTree.children.find(
    (page) => page.$id === "components"
  )

  if (componentsFolder?.type !== "folder") {
    return ""
  }

  return getPagesFromFolder(componentsFolder)
    .filter(
      (component) => variant === "all" || PAGES_NEW.includes(component.url)
    )
    .map((component) => {
      const slug = component.url.replace(/^\/docs\//, "").split("/")
      const description = source.getPage(slug)?.data.description?.trim()
      const url = absoluteUrl(component.url.replace("/base/", "/"))
      const name = typeof component.name === "string" ? component.name : ""
      return `- [${name}](${url})${description ? `: ${description}` : ""}`
    })
    .join("\n")
}

export function replaceComponentsList(content: string) {
  return content
    .replace(
      /<ComponentsList\s+variant=["']new["']\s*\/>/g,
      getComponentsList("new")
    )
    .replace(/<ComponentsList\s*\/>/g, getComponentsList("all"))
}

// Live demos on the Foundations and Icons pages have no Markdown form; the
// prose and tables around them carry the content.
const FOUNDATIONS_DEMO =
  /^<(?:Density|FluidHover|Icons|Motion|Scrollbars|Shape|Surface|Typography)\w*\s*\/>\n+/gm

export function processMdxForLLMs(content: string, style: Style["name"]) {
  content = content.replace(
    /<CompositeLesson\s+id="([a-z-]+)"(\s+example)?\s*\/>/g,
    (match, id: string, example?: string) => {
      const path = getDemoFilePath(getLessonName(id, Boolean(example)), "base")
      if (!path) return match
      const source = fs.readFileSync(path, "utf8")
      const code = getCompositeSource(
        id === "drawer" ? getDrawerSource(source) : source,
        {}
      )
      return "```tsx\n" + code.trim() + "\n```"
    }
  )
  content = replaceComponentsList(content).replace(FOUNDATIONS_DEMO, "")

  const componentPreviewRegex =
    /<ComponentPreview[\s\S]*?name="([^"]+)"[\s\S]*?\/>/g

  return content.replace(componentPreviewRegex, (match, name) => {
    try {
      // Try to extract styleName from the match.
      const styleNameMatch = match.match(/styleName="([^"]+)"/)
      const effectiveStyle = styleNameMatch ? styleNameMatch[1] : style

      let src = getDemoFilePath(name, effectiveStyle)

      if (!src) {
        const component = getRegistryEntry(name, effectiveStyle)
        if (!component?.files) {
          return match
        }
        src = component.files[0]?.path
      }

      if (!src) {
        return match
      }

      let source = restoreIconImports(fs.readFileSync(src, "utf8"))

      // Replace all base-specific paths.
      for (const base of BASES) {
        source = source.replaceAll(
          `@/registry/bases/${base.name}/`,
          "@/components/"
        )
        source = source.replaceAll(
          `@/examples/${base.name}/ui/`,
          "@/components/ui/"
        )
        source = source.replaceAll(`@/examples/${base.name}/lib/`, "@/lib/")
        source = source.replaceAll(`@/examples/${base.name}/hooks/`, "@/hooks/")
      }
      source = source.replace(
        /@\/styles\/[\w-]+\/ui\/([\w-]+)/g,
        "@/components/ui/$1"
      )
      source = source.replaceAll(
        `@/registry/${effectiveStyle}/`,
        "@/components/"
      )
      source = source.replaceAll("export default", "export")

      return `\`\`\`tsx
${source}
\`\`\``
    } catch (error) {
      console.error(`Error processing ComponentPreview ${name}:`, error)
      return match
    }
  })
}
