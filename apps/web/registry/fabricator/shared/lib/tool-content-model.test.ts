import { describe, expect, it } from "vitest"

import {
  getExitCode,
  getTerminalText,
  getToolDataNode,
  getToolDataShape,
  getToolResult,
  toToolContent,
} from "./tool-content-model"

describe("toToolContent", () => {
  it("reads MCP's blocks in order", () => {
    expect(
      toToolContent([
        { type: "text", text: "Two issues" },
        { type: "image", data: "AAA", mimeType: "image/webp" },
        { type: "resource_link", uri: "file:///a.md", name: "a.md" },
        { type: "resource", resource: { uri: "x://1", text: "Body" } },
        { type: "new-kind" },
      ])
    ).toEqual([
      { type: "text", text: "Two issues" },
      {
        type: "image",
        url: "data:image/webp;base64,AAA",
        mediaType: "image/webp",
      },
      { type: "resource", uri: "file:///a.md", title: "a.md" },
      { type: "resource", uri: "x://1", text: "Body" },
    ])
  })

  it("reads Claude's image source", () => {
    expect(
      toToolContent([
        {
          type: "image",
          source: { type: "base64", media_type: "image/png", data: "B" },
        },
      ])?.[0]
    ).toMatchObject({ url: "data:image/png;base64,B" })
  })

  it("is nothing for text alone, which the output already holds", () => {
    expect(toToolContent([{ type: "text", text: "Hi" }])).toBeUndefined()
    expect(toToolContent("Hi")).toBeUndefined()
  })
})

describe("getToolResult", () => {
  it("leaves out the JSON copy of the data", () => {
    const data = { id: 1 }
    expect(getToolResult({ data, output: '{"id":1}' })).toEqual({
      data,
      blocks: [],
    })
    expect(getToolResult({ data, output: "One issue" })?.blocks).toHaveLength(1)
    expect(getToolResult({ output: '{"id":1}' })).toBeUndefined()
  })

  it("reads a terminal's streams and exit code", () => {
    const output = { stdout: "a", stderr: "b", exitCode: 2 }
    expect(getTerminalText(output)).toBe("a\nb")
    expect(getExitCode(output)).toBe(2)
    expect(getTerminalText({ rows: 1 })).toBeUndefined()
  })
})

describe("getToolDataShape", () => {
  it("draws a wrapped list of like objects as a table", () => {
    expect(
      getToolDataShape({
        issues: [
          { id: 1, createdAt: "May 2" },
          { id: 2, open: true },
        ],
      })
    ).toEqual({
      type: "table",
      columns: [
        { key: "id", label: "Id", isNumeric: true },
        { key: "createdAt", label: "Created at", isNumeric: false },
        { key: "open", label: "Open", isNumeric: false },
      ],
      rows: [
        ["1", "May 2", "–"],
        ["2", "–", "Yes"],
      ],
      hidden: 0,
    })
  })

  it("counts the rows it leaves out", () => {
    const list = Array.from({ length: 130 }, (_, id) => ({ id }))
    expect(getToolDataShape(list)).toMatchObject({ type: "table", hidden: 30 })
  })

  it("labels a flat object, and leaves the rest to a tree", () => {
    expect(getToolDataShape({ total_count: 3 })).toEqual({
      type: "rows",
      rows: [{ key: "total_count", label: "Total count", value: "3" }],
    })
    for (const data of [{ a: { b: 1 } }, [1, 2], [], {}, "x", null]) {
      expect(getToolDataShape(data)).toEqual({ type: "tree" })
    }
  })
})

describe("getToolDataNode", () => {
  it("previews a branch and reads its children when asked", () => {
    const node = getToolDataNode({ tags: ["a"], count: 0, none: null })
    expect(node.preview).toBe("3 fields")
    expect(
      node.children?.().map(({ key, kind, preview }) => [key, kind, preview])
    ).toEqual([
      ["tags", "list", "1 item"],
      ["count", "number", "0"],
      ["none", "null", "null"],
    ])
  })
})
