import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createElement as h } from "react"
import * as composite from "@fabricator-ui/composite"
import {
  Button,
  Scroll,
  Drag,
  Float,
  Surface,
  Text,
} from "@fabricator-ui/composite"
import { renderToStaticMarkup } from "react-dom/server"

assert.deepEqual(Object.keys(composite).sort(), [
  "Button",
  "CompositeProvider",
  "ContextMenu",
  "Drag",
  "Drop",
  "Fade",
  "Float",
  "Group",
  "Icon",
  "Image",
  "Input",
  "Menu",
  "Motion",
  "Resize",
  "Scroll",
  "Sort",
  "Surface",
  "Swipe",
  "Text",
])
const html = renderToStaticMarkup(
  h(
    Surface,
    { level: 2 },
    h(
      Scroll,
      { "aria-label": "Files" },
      h(Drag, { label: "Move file" }, h(Text, { variant: "title" }, "Report"))
    ),
    h(Button, null, "Save")
  )
)
assert.match(html, /fab:type-title/)
assert.match(html, /fab:rounded-\[min/)
assert.match(html, /<button[^>]*>.*Save/)
// A ref-anchored Float renders on the server, where HTMLElement is undefined.
assert.doesNotThrow(() =>
  renderToStaticMarkup(
    h(Float, { relativeTo: { current: null } }, h(Text, null, "Hint"))
  )
)
const css = readFileSync(
  new URL(import.meta.resolve("@fabricator-ui/composite/styles.css")),
  "utf8"
)
assert.ok(css.includes("fab\\:type-title"))
assert.ok(css.includes("data-composite-theme"))
assert.ok(css.includes("data-composite-shape"))
