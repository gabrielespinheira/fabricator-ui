"use client"

import { Controls } from "@/styles/base-fabricator/ui/controls"
import {
  type ControlsField,
  ControlsFields,
} from "@/styles/base-fabricator/ui/controls-fields"

const fields: ControlsField[] = [
  { type: "text", name: "heading", label: "Heading" },
  {
    type: "segmented",
    name: "layout",
    label: "Layout",
    options: ["Stack", "Grid"],
  },
  {
    type: "number",
    name: "columns",
    label: "Columns",
    min: 1,
    max: 6,
    steppers: "split",
    when: { layout: "Grid" },
  },
  {
    type: "group",
    title: "Card",
    collapsible: true,
    fields: [
      { type: "color", name: "background", label: "Background" },
      { type: "slider", name: "radius", label: "Radius", min: 0, max: 40 },
      {
        type: "list",
        name: "links",
        label: "Links",
        itemName: "Link",
        getItemLabel: (link) => (link as { text: string }).text,
        createItem: () => ({ text: "New link", url: "" }),
        fields: [
          { type: "text", name: "text", label: "Text" },
          { type: "text", name: "url", label: "URL", placeholder: "https://" },
        ],
      },
    ],
  },
]

const defaults = {
  heading: "Release notes",
  layout: "Grid",
  columns: 3,
  background: "#f4f4f5",
  radius: 12,
  links: [
    { text: "Changelog", url: "/docs/changelog" },
    { text: "Components", url: "/components" },
  ],
}

export default function ControlsSchema() {
  return (
    <Controls
      defaultValues={defaults}
      className="w-full max-w-80 rounded-lg border bg-card"
    >
      <ControlsFields fields={fields} />
    </Controls>
  )
}
