import { describe, expect, it } from "vitest"

import type { Manifest } from "../manifest"
import {
  collectItems,
  convertNodes,
  type SourceElement,
  type SourceNode,
} from "./node-to-element"

const manifest: Manifest = {
  version: "0.0.0-test",
  components: {
    "fab-button": {
      name: "Button",
      item: "button",
      props: {
        variant: { kind: "enum", values: ["default", "outline"] },
        disabled: { kind: "boolean" },
        render: { kind: "node" },
      },
    },
    "fab-dialog": {
      name: "Dialog",
      item: "dialog",
      props: {
        open: { kind: "boolean" },
        onOpenChange: { kind: "function" },
        defaultOpen: { kind: "boolean" },
      },
    },
    "fab-dialog-trigger": {
      name: "DialogTrigger",
      item: "dialog",
      props: { render: { kind: "node" } },
    },
    "fab-input": {
      name: "Input",
      item: "input",
      props: {},
      isChildless: true,
    },
    "fab-bar-chart": {
      name: "BarChart",
      item: "bar-chart",
      props: { data: { kind: "json" }, height: { kind: "number" } },
    },
  },
  blocks: { "login-01": { name: "LoginPage" } },
}

function element(
  tag: string,
  attributes: Record<string, string> = {},
  children: SourceNode[] = []
): SourceElement {
  return {
    type: "element",
    tag,
    attributes: Object.entries(attributes),
    children,
  }
}

const text = (value: string): SourceNode => ({ type: "text", text: value })

describe("convertNodes", () => {
  it("types attributes from the manifest", () => {
    const { nodes, diagnostics } = convertNodes(
      [
        element("fab-button", { variant: "outline", disabled: "" }, [
          text("Save"),
        ]),
      ],
      manifest
    )
    expect(diagnostics).toEqual([])
    expect(nodes[0]).toMatchObject({
      type: "component",
      props: { variant: "outline", disabled: true },
      children: [{ type: "text", text: "Save" }],
    })
  })

  it("turns slot children into props and keeps the rest as children", () => {
    const { nodes } = convertNodes(
      [
        element("fab-dialog-trigger", {}, [
          element("fab-button", { slot: "render", variant: "outline" }),
          text("Open"),
        ]),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({
      type: "component",
      slots: {
        render: { type: "component", props: { variant: "outline" } },
      },
      children: [{ type: "text", text: "Open" }],
    })
  })

  it("reads JSON from a script slot and from an attribute", () => {
    const { nodes, diagnostics } = convertNodes(
      [
        element("fab-bar-chart", { height: "240" }, [
          element("script", { type: "application/json", slot: "data" }, [
            text('[{"month":"Jan","visitors":186}]'),
          ]),
        ]),
      ],
      manifest
    )
    expect(diagnostics).toEqual([])
    expect(nodes[0]).toMatchObject({
      props: { height: 240, data: [{ month: "Jan", visitors: 186 }] },
    })
  })

  it("moves siblings swallowed by a self-closed childless element back out", () => {
    const { nodes, diagnostics } = convertNodes(
      [element("fab-input", {}, [element("fab-button", {}, [text("Go")])])],
      manifest
    )
    expect(nodes.map((node) => node.type === "component" && node.tag)).toEqual([
      "fab-input",
      "fab-button",
    ])
    expect(diagnostics[0]?.message).toContain("</fab-input>")
  })

  it("suggests the closest tag for an unknown one", () => {
    const { nodes, diagnostics } = convertNodes(
      [element("fab-buton")],
      manifest
    )
    expect(nodes[0]).toMatchObject({ type: "error" })
    expect(diagnostics[0]).toMatchObject({
      severity: "error",
      message: "Unknown element <fab-buton>. Did you mean <fab-button>?",
    })
  })

  it("warns on a bad enum value and a misspelt attribute", () => {
    const { diagnostics } = convertNodes(
      [element("fab-button", { variant: "ghostly", varient: "outline" })],
      manifest
    )
    expect(diagnostics.map((diagnostic) => diagnostic.message)).toEqual([
      '<fab-button variant> expects one of "default", "outline", got "ghostly".',
      '<fab-button> has no "varient" attribute. Did you mean "variant"?',
    ])
  })

  it("drops inline handlers and scripts", () => {
    const { nodes, diagnostics } = convertNodes(
      [
        element("fab-button", { onclick: "alert(1)" }, [
          element("script", {}, [text("alert(2)")]),
        ]),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({ props: {}, children: [] })
    expect(diagnostics).toHaveLength(2)
  })

  it("marks an openable component with an id as controllable", () => {
    const { nodes } = convertNodes(
      [element("fab-dialog", { id: "invite" })],
      manifest
    )
    expect(nodes[0]).toMatchObject({ controlId: "invite" })
  })

  it("maps host attributes to React props", () => {
    const { nodes } = convertNodes(
      [
        element("div", { class: "flex gap-2", style: "max-width: 20rem" }, [
          element("input", { value: "Ada", readonly: "", required: "" }),
          element("label", { for: "name" }, [text("Name")]),
        ]),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({
      type: "host",
      props: { className: "flex gap-2", style: { maxWidth: "20rem" } },
      children: [
        {
          props: { defaultValue: "Ada", readOnly: true, required: true },
        },
        { props: { htmlFor: "name" } },
      ],
    })
  })

  it("drops indentation inside components and keeps spaces between inline text", () => {
    const { nodes } = convertNodes(
      [
        element("fab-button", {}, [text("\n  "), text("Go"), text("\n")]),
        element("p", {}, [
          element("b", {}, [text("a")]),
          text(" "),
          element("i", {}, [text("b")]),
        ]),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({ children: [{ text: "Go" }] })
    expect(nodes[1]).toMatchObject({
      children: [{ tag: "b" }, { text: " " }, { tag: "i" }],
    })
  })

  it("keeps a line break between inline elements as one space, and drops it at the edges", () => {
    const { nodes } = convertNodes(
      [
        element("p", {}, [
          text("\n  "),
          element("b", {}, [text("a")]),
          text("\n  "),
          element("i", {}, [text("b")]),
          text("\n"),
        ]),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({
      children: [{ tag: "b" }, { text: " " }, { tag: "i" }],
    })
  })

  it("keeps whitespace in pre as written", () => {
    const { nodes } = convertNodes(
      [
        element("pre", {}, [
          element("b", {}, [text("a")]),
          text("\n  "),
          text("b"),
        ]),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({
      children: [{ tag: "b" }, { text: "\n  " }, { text: "b" }],
    })
  })

  it("resolves blocks and icons", () => {
    const { nodes, diagnostics } = convertNodes(
      [
        element("fab-block", { name: "login-01" }),
        element("fab-icon", { name: "house", class: "size-4" }),
        element("fab-block", { name: "login-1" }),
      ],
      manifest
    )
    expect(nodes[0]).toMatchObject({ type: "block", exportName: "LoginPage" })
    expect(nodes[1]).toMatchObject({
      type: "icon",
      props: { name: "house", className: "size-4" },
    })
    expect(diagnostics[0]?.message).toBe(
      'Unknown block "login-1". Did you mean "login-01"?'
    )
  })
})

describe("collectItems", () => {
  it("lists every chunk, slots and blocks included", () => {
    const { nodes } = convertNodes(
      [
        element("fab-dialog-trigger", {}, [
          element("fab-button", { slot: "render" }),
        ]),
        element("fab-block", { name: "login-01" }),
      ],
      manifest
    )
    expect([...collectItems(nodes)].sort()).toEqual([
      "block:login-01",
      "button",
      "dialog",
    ])
  })
})
