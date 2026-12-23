import { createElement } from "react"
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  FileDartIcon,
  FileEslintIcon,
  FileSvelteIcon,
  FileTypeIcon,
  FileTypescriptIcon,
  FolderNodeIcon,
  FolderNodeOpenIcon,
  getFileIconName,
  getFolderIconName,
} from "./files"
import { fileData } from "./generated/files/file-typescript"
import { getArtworkViewBox } from "./generated/runtime/attributes"

describe("file associations", () => {
  it.each([
    ["package.json", "file-node"],
    ["COMPONENT.TSX", "file-react-typescript"],
    ["button.test.ts", "file-test-blue"],
    ["/project/src/index.ts", "file-typescript"],
    ["unknown.xyzzy", "default-file"],
    ["__proto__", "default-file"],
    ["constructor", "default-file"],
  ])("resolves %s", (name, icon) => expect(getFileIconName(name)).toBe(icon))

  it("resolves named folders and their expanded drawing", () => {
    expect(getFolderIconName("Components")).toBe("folder-component")
    expect(getFolderIconName("Components", true)).toBe("folder-component-open")
    expect(getFolderIconName("unknown", true)).toBe("default-folder-open")
    expect(getFolderIconName("__proto__")).toBe("default-folder")
  })
})

describe("file icon rendering", () => {
  it("keeps mask ids unique when the same icon appears twice", () => {
    const svg = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(FileSvelteIcon),
        createElement(FileSvelteIcon)
      )
    )
    const ids = [...svg.matchAll(/<mask[^>]*id="([^"]+)"/g)].map(
      (match) => match[1]
    )
    expect(new Set(ids).size).toBe(2)
    for (const id of ids) expect(svg).toContain(`mask="url(#${id})"`)
  })
  it("renders a named icon at its native grid size with theme paint", () => {
    const svg = renderToStaticMarkup(createElement(FileTypescriptIcon))
    expect(svg).toContain(
      `viewBox="${getArtworkViewBox(16, 16, fileData.opticalScale)}"`
    )
    expect(svg).toContain('width="16"')
    expect(svg).toContain('aria-hidden="true"')
    expect(svg).toContain("var(--file-icon-blue, light-dark(")
  })

  it("selects artwork by filename and preserves SVG props and accessible labels", () => {
    const svg = renderToStaticMarkup(
      createElement(FileTypeIcon, {
        name: "index.ts",
        size: 20,
        "aria-label": "TypeScript",
      })
    )
    expect(svg).toContain('width="20"')
    expect(svg).toContain('aria-label="TypeScript"')
    expect(svg).not.toContain('aria-hidden="true"')
    expect(svg).toContain("fab-file-typescript")
  })
})

describe("icons loaded on demand", () => {
  it("holds the icon's box until it loads, then draws it at once", async () => {
    const icon = createElement(FileTypeIcon, { name: "main.gleam", size: 20 })
    const box = renderToStaticMarkup(icon)
    expect(box).toContain('width="20"')
    expect(box).not.toContain("<path")
    const stream = await renderToReadableStream(icon)
    await stream.allReady
    expect(await new Response(stream).text()).toContain("<path")
    expect(renderToStaticMarkup(icon)).toContain("<path")
  })

  it("loads both drawings of a folder with the first", async () => {
    const folder = (open: boolean) =>
      createElement(FileTypeIcon, { name: "coverage", kind: "folder", open })
    const stream = await renderToReadableStream(folder(false))
    await stream.allReady
    await vi.waitFor(() =>
      expect(renderToStaticMarkup(folder(true))).toContain("<path")
    )
  })
})

it.each([FileDartIcon, FileEslintIcon, FolderNodeIcon, FolderNodeOpenIcon])(
  "renders file artwork with inline blend styles",
  (Icon) => {
    const svg = renderToStaticMarkup(createElement(Icon))
    expect(svg).toMatch(/style="mix-blend-mode:plus-(darker|lighter)"/)
  }
)
