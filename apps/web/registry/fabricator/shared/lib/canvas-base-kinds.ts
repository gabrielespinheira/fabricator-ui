// The kinds of node every canvas knows without a kit, as data: what they're
// called, where they connect and which text a rename changes. Each platform
// draws them itself.

import { type CanvasNodeDefinition, defineCanvasKit } from "./canvas-kit-model"

const BASE_KINDS: readonly CanvasNodeDefinition[] = [
  {
    type: "default",
    // No name of its own: an untitled one is known by its id.
    label: "",
    isListed: false,
    ports: (data) => {
      const isVertical = data.orientation === "vertical"
      return [
        { kind: "target", side: isVertical ? "top" : "left" },
        { kind: "source", side: isVertical ? "bottom" : "right" },
      ]
    },
    fields: [
      { type: "text", name: "title", label: "Name" },
      { type: "textarea", name: "description", label: "Description" },
    ],
  },
  {
    type: "note",
    label: "Note",
    isListed: false,
    text: "text",
    isColorable: true,
    resize: { minWidth: 120, minHeight: 64 },
    fields: [{ type: "textarea", name: "text", label: "Text" }],
  },
  {
    type: "group",
    label: "Group",
    isListed: false,
    text: "label",
    container: true,
    isCollapsible: true,
    resize: { minWidth: 160, minHeight: 96 },
    fields: [{ type: "text", name: "label", label: "Name" }],
  },
  {
    type: "placeholder",
    label: "",
    isListed: false,
    ports: [{ kind: "target", side: "left" }],
  },
]

const BASE_KIT = defineCanvasKit({ name: "base", nodes: BASE_KINDS })

const BASE_TYPES: ReadonlySet<string> = new Set(
  BASE_KINDS.map(({ type }) => type)
)

export { BASE_KIT, BASE_TYPES }
