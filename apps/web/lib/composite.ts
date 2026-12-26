import {
  REACT_PACKAGE,
  toPackageIcons,
} from "@/app/(app)/components/_lib/playground"

export const compositeRoot = "/composite/docs"
/** What an app imports the library from. */
export const compositePackage = REACT_PACKAGE + "/composite"
export const compositeSections = [
  {
    id: "primitives",
    label: "Primitives",
    items: ["surface", "group", "text", "icon", "image", "button", "input"],
  },
  {
    id: "traits",
    label: "Traits",
    items: [
      "float",
      "motion",
      "drag",
      "drop",
      "sort",
      "scroll",
      "fade",
      "resize",
      "swipe",
      "context-menu",
    ],
  },
  {
    id: "examples",
    label: "Examples",
    items: [
      "avatar",
      "card",
      "search-input",
      "tooltip",
      "tab-strip",
      "drawer",
      "carousel",
      "kanban",
    ],
  },
] as const
export type CompositeSection = (typeof compositeSections)[number]
export type CompositeId = CompositeSection["items"][number]
export function getCompositeTitle(id: string) {
  if (id === "context-menu") return "ContextMenu"
  return id.charAt(0).toUpperCase() + id.slice(1).replaceAll("-", " ")
}
export function getCompositePath(id: CompositeId) {
  const section = compositeSections.find((group) =>
    group.items.some((name) => name === id)
  )
  if (!section) throw new RangeError("Unknown Composite lesson: " + id)
  return compositeRoot + "/" + section.id + "/" + id
}

export function resolveLesson(section: CompositeSection, value: string | null) {
  return section.items.find((item) => item === value) ?? section.items[0]
}
export type LessonValues = Record<string, string | number | boolean | string[]>
export function getLessonName(id: string, example = false) {
  return "composite-" + id + (example ? "-example" : "")
}

export function getCompositeSource(source: string, values: LessonValues) {
  return toPackageIcons(source)
    .replace("@/styles/base-fabricator/lib/composite", compositePackage)
    .replace(/export function \w+\(\{[^}]*\}/, (parameters) =>
      parameters.replace(
        /\b(\w+) = ("[^"]*"|[\d.]+|true|false)(?=[, }\n])/g,
        (match, key: string) =>
          Object.hasOwn(values, key)
            ? key + " = " + JSON.stringify(values[key])
            : match
      )
    )
}

// The drawer exports one runnable component per step. Keep only the selected
// step and the shared hook when it is needed in a copied example.
export function getDrawerSource(source: string, step = "Motion") {
  const [header, ...stages] = source.split("export function CompositeDrawer")
  const suffix = step === "Motion" ? "" : step
  const stage = stages.find((entry) => entry.startsWith(suffix + "("))
  if (!stage || !header) throw new Error("Missing drawer step " + step)
  const [imports, hook] = header.split("function useTerms")
  if (!imports || !hook) throw new Error("Missing drawer imports or useTerms")
  const body =
    (step === "Surface" ? "" : "function useTerms" + hook) +
    "export function CompositeDrawer" +
    stage
  const used = imports
    .replace(
      /^import \{([^}]+)\} from (.*)\n/gm,
      (_, names: string, path: string) => {
        const parts = names
          .split(",")
          .map((name) => name.trim())
          .filter(
            (name) =>
              (name && body.includes("<" + name)) ||
              (name === "XIcon" && body.includes(name))
          )
        return parts.length
          ? "import { " + parts.join(", ") + " } from " + path + "\n"
          : ""
      }
    )
    .replace(
      'import * as React from "react"\n',
      step === "Surface" ? "" : 'import * as React from "react"\n'
    )
  return used.trim() + "\n\n" + body.trim()
}
