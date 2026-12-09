// Markdown as it streams in, made safe to draw at every token: an open code
// fence closes so its lines show as code, a table waits for its delimiter
// row, and a marker that hasn't closed yet (`**`, a link's `](`) hides
// instead of flashing as raw text. Only the unfinished end changes; what's
// finished is left as it is, so blocks never reflow as the reply grows.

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

export { prepareStreamingMarkdown }
