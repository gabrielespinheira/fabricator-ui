import { type CanvasKit } from "@/registry/bases/__base__/lib/canvas-kit-model"

// The toolbar, by the ids of the whiteboard kit's tools and commands. A bar
// shows only the ones its canvas has, so React Native, where the app picks its
// own pictures, leaves out `import`.

export const WIDE_TOOLS = [
  "select",
  "hand",
  "|",
  "rectangle",
  "ellipse",
  "diamond",
  "arrow",
  "pen",
  "text",
  "note",
  "eraser",
  "|",
  "import",
]

/** Two fingers move a phone's canvas, so it needs no hand. */
export const PHONE_TOOLS = [
  "select",
  "|",
  "rectangle",
  "ellipse",
  "arrow",
  "pen",
  "text",
  "note",
  "eraser",
]

/** What a sketch has no use for. */
const LEFT_OUT = new Set(["marker", "frame"])

/**
 * The whiteboard kit with a sketch's tools. The style panel sets how they
 * draw, so the choices the kit shows beside the toolbar go.
 */
export function getSketchKit(kit: CanvasKit): CanvasKit {
  return {
    ...kit,
    tools: kit.tools
      .filter(({ id }) => !LEFT_OUT.has(id))
      .map(({ options: _options, ...tool }) => tool),
  }
}
