import type { RegistryItem } from "@fabricator-ui/setup/schema"
import ts from "@typescript/typescript6"

import { resolvePublicUrls } from "./html-package/public-urls"

type RegistryFile = NonNullable<RegistryItem["files"]>[number]
type Edit = { start: number; end: number; text: string }

/**
 * A block's pictures live in the website's `public/media`, and the pages a
 * browser opens are its `/view` previews. An installed page has neither: point
 * them at the website until the project adds its own.
 */
export function resolveMediaUrls(
  file: RegistryFile,
  siteUrl: string
): RegistryFile {
  if (!file.content) return file
  return {
    ...file,
    content: resolvePublicUrls(file.content, siteUrl, ["media", "view"]),
  }
}

export function prepareRegistryFileForPublish(
  file: RegistryFile
): RegistryFile {
  if (
    (file.type !== "registry:ui" && file.type !== "registry:component") ||
    !/\.tsx?$/.test(file.path) ||
    !file.content
  ) {
    return file
  }

  const source = file.content
  const document = ts.createSourceFile(
    file.path,
    source,
    ts.ScriptTarget.Latest,
    true
  )
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    undefined,
    source
  )
  const edits: Edit[] = []

  function remove(start: number, end: number, isJsx = false) {
    const lineStart = source.lastIndexOf("\n", start - 1) + 1
    const nextLine = source.indexOf("\n", end)
    const lineEnd = nextLine === -1 ? source.length : nextLine
    const before = source.slice(lineStart, start)
    const after = source.slice(end, lineEnd)

    if (!before.trim() && !after.trim()) {
      edits.push({
        start: lineStart,
        end: Math.min(lineEnd + 1, source.length),
        text: "",
      })
      return
    }

    if (isJsx) {
      edits.push({ start, end, text: "" })
      return
    }

    const breaks = source.slice(start, end).match(/\r\n|[\r\n\u2028\u2029]/g)
    if (!after.trim()) {
      start -= before.length - before.trimEnd().length
    }
    const needsSpace =
      /\S/.test(source.charAt(start - 1)) && /\S/.test(source.charAt(end))
    edits.push({
      start,
      end,
      text: breaks?.join("") ?? (needsSpace ? " " : ""),
    })
  }

  function visit(node: ts.Node) {
    if (ts.isJSDoc(node) || ts.isJsxText(node)) return

    if (ts.isJsxExpression(node) && !node.expression) {
      const parent = node.parent
      if (ts.isJsxElement(parent) || ts.isJsxFragment(parent)) {
        const index = parent.children.indexOf(node)
        const besideText = [
          parent.children[index - 1],
          parent.children[index + 1],
        ].some(
          (child) =>
            child && ts.isJsxText(child) && !child.containsOnlyTriviaWhiteSpaces
        )
        // Adjacent text can render differently if two JSX text nodes merge.
        const start = node.getStart(document)
        if (besideText) edits.push({ start, end: node.end, text: "{}" })
        else remove(start, node.end, true)
        return
      }
    }

    if (!ts.isToken(node)) {
      node.getChildren(document).forEach(visit)
      return
    }

    // The parser identifies token boundaries, so the scanner only sees trivia.
    const start = node.getStart(document)
    scanner.setTextPos(node.getFullStart())
    while (scanner.getTextPos() < start) {
      const kind = scanner.scan()
      if (
        kind === ts.SyntaxKind.SingleLineCommentTrivia ||
        kind === ts.SyntaxKind.MultiLineCommentTrivia
      ) {
        remove(scanner.getTokenStart(), scanner.getTokenEnd())
      }
    }
  }

  visit(document)
  let content = source
  for (const { start, end, text } of edits.reverse()) {
    content = `${content.slice(0, start)}${text}${content.slice(end)}`
  }
  return content === source ? file : { ...file, content }
}
