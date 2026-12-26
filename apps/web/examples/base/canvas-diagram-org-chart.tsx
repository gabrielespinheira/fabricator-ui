"use client"

import { createTreeLayout } from "@/styles/base-fabricator/lib/canvas-layout-tree"
import { Avatar, AvatarFallback } from "@/styles/base-fabricator/ui/avatar"
import {
  Canvas,
  type CanvasEdgeRecord,
  CanvasNode,
  CanvasNodeDescription,
  type CanvasNodeProps,
  type CanvasNodeRecord,
  CanvasNodeTitle,
  defineCanvasKit,
  defineCanvasNode,
} from "@/styles/base-fabricator/ui/canvas"

type Person = { name: string; role: string }

function PersonNode({ data }: CanvasNodeProps) {
  const { name, role } = data as Person
  return (
    <CanvasNode className="w-52 flex-row items-center gap-(--density-gap-12)">
      <Avatar>
        <AvatarFallback>
          {name
            .split(" ")
            .map((word) => word[0])
            .join("")}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <CanvasNodeTitle>{name}</CanvasNodeTitle>
        <CanvasNodeDescription>{role}</CanvasNodeDescription>
      </div>
    </CanvasNode>
  )
}

// A kit of one kind. Its fields rename people in place and in an inspector,
// its ports let each have one lead, and Tidy up draws the tree again.
const orgKit = defineCanvasKit({
  name: "org",
  nodes: [
    defineCanvasNode<Person>({
      type: "person",
      label: "Person",
      component: PersonNode,
      data: { name: "New hire", role: "Role" },
      ports: [
        { kind: "target", side: "top", max: 1 },
        { kind: "source", side: "bottom" },
      ],
      fields: [
        { type: "text", name: "name", label: "Name" },
        { type: "text", name: "role", label: "Role" },
      ],
    }),
  ],
  layouts: [
    {
      id: "org-chart",
      label: "Tidy up",
      engine: createTreeLayout({ aligned: true }),
      options: { direction: "down", nodeGap: 24, rankGap: 56 },
    },
  ],
  edgeDefaults: { type: "orthogonal" },
})

function person(
  id: string,
  name: string,
  role: string,
  x: number,
  y: number
): CanvasNodeRecord {
  return { id, type: "person", position: { x, y }, data: { name, role } }
}

const nodes = [
  person("maya", "Maya Chen", "Chief executive", 406, 0),
  person("sofia", "Sofia Davis", "Engineering", 116, 120),
  person("jackson", "Jackson Lee", "Design", 464, 120),
  person("william", "William Kim", "Support", 696, 120),
  person("olivia", "Olivia Martin", "Platform", 0, 240),
  person("isabella", "Isabella Nguyen", "Mobile", 232, 240),
  person("lena", "Lena Ortiz", "Brand", 464, 240),
]

function leads(source: string, ...team: string[]): CanvasEdgeRecord[] {
  return team.map((target) => ({
    id: `${source}-${target}`,
    type: "orthogonal",
    source,
    target,
  }))
}

const edges = [
  ...leads("maya", "sofia", "jackson", "william"),
  ...leads("sofia", "olivia", "isabella"),
  ...leads("jackson", "lena"),
]

export function CanvasDiagramOrgChart() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      kits={[orgKit]}
      allowCycles={false}
      label="Team"
      className="h-[480px] w-full rounded-xl"
    />
  )
}
