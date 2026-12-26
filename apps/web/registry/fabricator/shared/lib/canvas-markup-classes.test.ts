import { readFileSync } from "node:fs"
import path from "node:path"
import { expect, it } from "vitest"

import { getNamedFields } from "./canvas-kit-model"
import { type CanvasMarkup } from "./canvas-markup-model"
import {
  type CanvasElementDefinition,
  createElements,
  ELEMENT_LABELS,
} from "./canvas-wireframe-elements"
import { getScreenMarkup, WIREFRAME_LABELS } from "./canvas-wireframe-model"

const definitions = createElements(
  {
    icons: {} as never,
    glyphs: {} as never,
  },
  ELEMENT_LABELS
)
const kinds = new Map(
  definitions.map((definition) => [definition.type, definition])
)

const WORDS = ["", "https://fabricator.sharphaw.com/cover.png"]

/** An element as it starts, then once for each value one of its fields takes. */
function getLooks(definition: CanvasElementDefinition) {
  const data = definition.data ?? {}
  const fields =
    typeof definition.fields === "function"
      ? definition.fields(data)
      : (definition.fields ?? [])
  return [
    data,
    ...getNamedFields(fields).flatMap((field) => {
      if (field.type === "switch")
        return [true, false].map((value) => ({ ...data, [field.name]: value }))
      if (field.type === "segmented" || field.type === "select")
        return field.options.map((option) => ({
          ...data,
          [field.name]: typeof option === "string" ? option : option.value,
        }))
      return typeof data[field.name] === "string"
        ? WORDS.map((value) => ({ ...data, [field.name]: value }))
        : []
    }),
  ]
}

function getClasses(markup: CanvasMarkup): string[] {
  if (markup === null || typeof markup === "string") return []
  const { props = {}, children = [], fill } = markup
  return [
    ...[props.className, fill].flatMap((classes) =>
      typeof classes === "string" ? classes.split(/\s+/).filter(Boolean) : []
    ),
    ...Object.values(props).flatMap((value) =>
      typeof value === "object" && value !== null && "tag" in value
        ? getClasses(value as CanvasMarkup)
        : []
    ),
    ...children.flatMap(getClasses),
  ]
}

// The React package renames its classes, which it finds in `cn()`. A screen's
// are data, so `ui/canvas-markup.tsx` lists them for it: one left out would
// draw without its style in a package app.
it("lists each class a screen is drawn with", () => {
  const used = new Set(
    ["iphone", "safari"].flatMap((device) =>
      definitions.flatMap((definition) =>
        getLooks(definition).flatMap((data) =>
          ["stack", "row"].flatMap((holder) =>
            [true, false].flatMap((isEven) =>
              getClasses(
                getScreenMarkup(
                  {
                    title: "Screen",
                    device,
                    content: [
                      { id: "alone", type: definition.type, data },
                      {
                        id: "holder",
                        type: holder,
                        data: { isEven },
                        children: [{ id: "held", type: definition.type, data }],
                      },
                    ],
                  },
                  kinds,
                  {
                    isLinked: () => true,
                    className: "flex-1",
                    labels: WIREFRAME_LABELS,
                  }
                )
              )
            )
          )
        )
      )
    )
  )
  const source = readFileSync(
    path.join(import.meta.dirname, "../ui/canvas-markup.tsx"),
    "utf8"
  )
  const table = source.match(/const CLASSES[^{]*\{([^]*?)\n\}/)?.[1] ?? ""
  const listed = [...table.matchAll(/^\s*"?([^\s":]+)"?:\s*"([^"]+)",$/gm)]
  expect(used.size).toBeGreaterThan(20)
  expect(listed.map(([, , value]) => value).sort()).toEqual([...used].sort())
})
