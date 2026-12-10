// Markdown as it streams in, made safe to draw at every token: an open code
// fence closes so its lines show as code, a table waits for its delimiter
// row, and a marker that hasn't closed yet (`**`, a link's `](`) hides
// instead of flashing as raw text. Only the unfinished end changes; what's
// finished is left as it is, so blocks never reflow as the reply grows.
//
// And parsed at the cost of what changed: a reply keeps the blocks of the
// text it already read and parses again only from the last block that is
// still being written.
import type { EditorBlock } from "./editor-model"
import {
  parseMarkdown,
  parseMarkdownSections,
  type MarkdownOptions,
  type MarkdownSection,
} from "./markdown-parse"

const FENCE = /^ {0,3}(`{3,}|~{3,})/
const TABLE_ROW = /^\s*\|/
const TABLE_DELIMITER = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/
const LONE_MARKER = /^\s*(?:[-*+]|\d+[.)]|#{1,6})\s*$/
const LIST_MARKER = /^(\s*[-*+]\s)/

/** The fence still open at the end of the text, if any. */
function getOpenFence(lines: readonly string[]) {
  let open: string | undefined
  for (const line of lines) {
    const fence = FENCE.exec(line)?.[1]
    if (!fence) continue
    if (!open) open = fence
    else if (fence[0] === open[0] && fence.length >= open.length) {
      open = undefined
    }
  }
  return open
}

/** Removes the last `marker` when the line has an odd number of them. */
function hideUnclosed(line: string, marker: string) {
  const count = line.split(marker).length - 1
  if (count % 2 === 0) return line
  const index = line.lastIndexOf(marker)
  return line.slice(0, index) + line.slice(index + marker.length)
}

function repairLastLine(line: string) {
  let repaired = line
    // A citation marker that hasn't closed: `[^1`, `[1` or `【1`.
    .replace(/\s*(?:\[\^?\d*|【\d*)$/, "")
    .replace(/\[([^\]]*)\]\([^)]*$/, "$1")
    .replace(/\[([^\]]*)$/, "$1")
  repaired = hideUnclosed(repaired, "`")
  repaired = hideUnclosed(repaired, "**")
  repaired = hideUnclosed(repaired, "~~")
  const listMarker = LIST_MARKER.exec(repaired)?.[1] ?? ""
  const body = repaired.slice(listMarker.length)
  const stars = body.replaceAll("**", "").split("*").length - 1
  if (stars % 2 === 1) {
    const index = body.lastIndexOf("*")
    repaired = listMarker + body.slice(0, index) + body.slice(index + 1)
  }
  return repaired
}

/** Drops a table that has no delimiter row yet, or its half-written row. */
function holdTable(lines: string[]) {
  let start = lines.length
  for (let index = lines.length - 1; index >= 0; index--) {
    const line = lines[index]
    if (line === undefined || !TABLE_ROW.test(line)) break
    start = index
  }
  if (start === lines.length) return lines
  const table = lines.slice(start)
  if (!table.some((line) => TABLE_DELIMITER.test(line))) {
    return lines.slice(0, start)
  }
  const last = table.at(-1) ?? ""
  if (!TABLE_DELIMITER.test(last) && !last.trimEnd().endsWith("|")) {
    return lines.slice(0, -1)
  }
  return lines
}

function prepareStreamingMarkdown(text: string) {
  const lines = text.split("\n")
  const openFence = getOpenFence(lines)
  if (openFence) return `${text}\n${openFence}`

  let shown = holdTable(lines)
  if (shown.length > 0 && LONE_MARKER.test(shown.at(-1) ?? "")) {
    shown = shown.slice(0, -1)
  }
  if (shown.length > 0 && !TABLE_ROW.test(shown.at(-1) ?? "")) {
    shown = [...shown.slice(0, -1), repairLastLine(shown.at(-1) ?? "")]
  }
  return shown.join("\n").trimEnd()
}

// MARK: Block cache

type ParsedMarkdown = {
  text: string
  syntax: MarkdownOptions["syntax"]
  blocks: readonly EditorBlock[]
  sections: readonly MarkdownSection[]
}

type MarkdownBlockCache = {
  /** The blocks of `text`, the same objects as last time where they match. */
  parse: (text: string, options?: MarkdownOptions) => readonly EditorBlock[]
}

function getSharedLength(previous: string, text: string) {
  if (text.startsWith(previous)) return previous.length
  const limit = Math.min(previous.length, text.length)
  let index = 0
  while (index < limit && previous.charCodeAt(index) === text.charCodeAt(index))
    index += 1
  return index
}

/**
 * The last section `text` left as `previousText` had it, first line and all:
 * where a parse of `text` starts again. Undefined when it starts at the top.
 */
function findRestart(
  sections: readonly MarkdownSection[],
  previousText: string,
  text: string
) {
  const shared = getSharedLength(previousText, text)
  const restart = sections.findLast((section) => section.settledAt <= shared)
  return restart && restart.offset > 0 ? restart : undefined
}

function parseWhole(text: string, syntax: MarkdownOptions["syntax"]) {
  try {
    return parseMarkdownSections(text, { syntax })
  } catch {
    // A parser fault keeps the reply: `parseMarkdown` shows it verbatim.
    return { blocks: parseMarkdown(text, { syntax }).blocks, sections: [] }
  }
}

function parseFrom(previous: ParsedMarkdown, text: string) {
  if (previous.syntax?.length) return null
  const restart = findRestart(previous.sections, previous.text, text)
  if (!restart) return null
  try {
    const tail = parseMarkdownSections(text, { from: restart.offset })
    if (tail.hasDefinitions) return null
    return {
      blocks: [...previous.blocks.slice(0, restart.blockCount), ...tail.blocks],
      sections: [
        ...previous.sections.filter(
          (section) => section.offset < restart.offset
        ),
        ...tail.sections.map((section) => ({
          ...section,
          blockCount: section.blockCount + restart.blockCount,
        })),
      ],
    }
  } catch {
    return null
  }
}

function isSameBlock(previous: EditorBlock | undefined, block: EditorBlock) {
  return (
    previous?.source !== undefined &&
    previous.source.fingerprint === block.source?.fingerprint &&
    previous.source.text === block.source.text &&
    previous.source.before === block.source.before
  )
}

/** One reply's parse, kept between renders. */
function createMarkdownBlockCache(): MarkdownBlockCache {
  let previous: ParsedMarkdown | undefined
  return {
    parse(text, options = {}) {
      const syntax = options.syntax
      if (previous?.text === text && previous.syntax === syntax) {
        return previous.blocks
      }
      const last = previous
      const parsed =
        (last && !syntax?.length ? parseFrom(last, text) : null) ??
        parseWhole(text, syntax)
      // A block that reads as it did keeps its object, so what draws it can
      // skip it: a parse gives every block a new id.
      const blocks = parsed.blocks.map((block, index) => {
        const kept = last?.blocks[index]
        return kept && isSameBlock(kept, block) ? kept : block
      })
      previous = { text, syntax, blocks, sections: parsed.sections }
      return blocks
    },
  }
}

export { createMarkdownBlockCache, findRestart, prepareStreamingMarkdown }
export type { MarkdownBlockCache }
