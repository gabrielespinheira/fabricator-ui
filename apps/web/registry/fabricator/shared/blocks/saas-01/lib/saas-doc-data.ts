import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  type SaasDoc,
  type SaasDocNode,
  type SaasStatus,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-model"

// How Docs shows a page. The pages themselves are in saas-data.

export const DOC_SECTIONS = ["Private", "Company"] as const

export const DOC_COVERS = [
  "/media/saas/cover-dawn.webp",
  "/media/saas/cover-sky.webp",
  "/media/saas/cover-paper.webp",
  "/media/saas/cover-forest.webp",
]

const STATUS_TONES: Record<string, SaasStatus["tone"]> = {
  Draft: "active",
  "In progress": "active",
  Ready: "done",
  Published: "done",
}

/** A page's status as every other app shows it. */
export function getDocStatus(label: string): SaasStatus {
  return { label, tone: STATUS_TONES[label] ?? "active" }
}

export const DOC_PROPERTIES: PropertyDefinition[] = [
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: TEAM.map((id) => ({
      value: id,
      label: PEOPLE[id].name,
      image: PEOPLE[id].image,
    })),
  },
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "Draft", label: "Draft", group: "todo", color: "gray" },
      {
        value: "In progress",
        label: "In progress",
        group: "inProgress",
        color: "yellow",
      },
      { value: "Ready", label: "Ready", group: "complete", color: "green" },
      {
        value: "Published",
        label: "Published",
        group: "complete",
        color: "blue",
      },
    ],
  },
]

/** The tree as rows, each with how far in it sits. */
export function getDocRows(
  nodes: SaasDocNode[],
  depth = 0
): { doc: SaasDoc; depth: number }[] {
  return nodes.flatMap(({ doc, children }) => [
    { doc, depth },
    ...getDocRows(children, depth + 1),
  ])
}
