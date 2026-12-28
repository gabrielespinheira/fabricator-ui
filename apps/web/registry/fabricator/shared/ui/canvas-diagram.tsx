"use client"

// The diagram kit for the web: what the canvas can't draw from the kit's data
// alone (words, lanes, tables, mind map topics and system icons) and the
// kit's icons. The kinds, tools, lines and commands themselves are in
// lib/canvas-diagram-model.ts, shared with React Native.
import * as React from "react"
import { cn } from "cn"

import {
  createDiagramKit as createKit,
  DIAGRAM_LABELS,
  type DiagramIcon,
  type DiagramKitOptions,
  type DiagramLabels,
  type DiagramShape,
  type DiagramTableData,
  type DiagramTableRow,
  getDiagramShape,
  getRows,
  getSystemIconName,
} from "@/registry/bases/__base__/lib/canvas-diagram-model"
import { type CanvasKit } from "@/registry/bases/__base__/lib/canvas-kit-model"
import { getPortKey } from "@/registry/bases/__base__/lib/canvas-model"
import {
  CanvasHandle,
  CanvasNode,
  CanvasNodeHeader,
  CanvasNodePart,
  type CanvasNodeProps,
  CanvasNodeText,
  CanvasNodeTitle,
  CanvasShape,
  CanvasShapeWords,
  useCanvas,
  useCanvasNode,
} from "@/registry/bases/__base__/ui/canvas"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: Icons

const ICONS = {
  shapes: (
    <IconPlaceholder
      lucide="ShapesIcon"
      tabler="IconShape"
      hugeicons="GeometricShapes01Icon"
      phosphor="ShapesIcon"
      remixicon="RiShapesLine"
      aria-hidden
    />
  ),
  text: (
    <IconPlaceholder
      lucide="TypeIcon"
      tabler="IconTypography"
      hugeicons="TextIcon"
      phosphor="TextTIcon"
      remixicon="RiText"
      aria-hidden
    />
  ),
  note: (
    <IconPlaceholder
      lucide="StickyNoteIcon"
      tabler="IconNote"
      hugeicons="StickyNote01Icon"
      phosphor="NoteIcon"
      remixicon="RiStickyNoteLine"
      aria-hidden
    />
  ),
  frame: (
    <IconPlaceholder
      lucide="FrameIcon"
      tabler="IconFrame"
      hugeicons="FrameIcon"
      phosphor="FrameCornersIcon"
      remixicon="RiArtboardLine"
      aria-hidden
    />
  ),
  lane: (
    <IconPlaceholder
      lucide="Rows3Icon"
      tabler="IconLayoutRows"
      hugeicons="LayoutThreeRowIcon"
      phosphor="RowsIcon"
      remixicon="RiLayoutRowLine"
      aria-hidden
    />
  ),
  table: (
    <IconPlaceholder
      lucide="TableIcon"
      tabler="IconTable"
      hugeicons="TableIcon"
      phosphor="TableIcon"
      remixicon="RiTableLine"
      aria-hidden
    />
  ),
  topic: (
    <IconPlaceholder
      lucide="NetworkIcon"
      tabler="IconSitemap"
      hugeicons="HierarchyIcon"
      phosphor="TreeStructureIcon"
      remixicon="RiMindMap"
      aria-hidden
    />
  ),
  system: (
    <IconPlaceholder
      lucide="ServerIcon"
      tabler="IconServer"
      hugeicons="ServerStack01Icon"
      phosphor="HardDrivesIcon"
      remixicon="RiServerLine"
      aria-hidden
    />
  ),
  connector: (
    <IconPlaceholder
      lucide="SplineIcon"
      tabler="IconRoute"
      hugeicons="PathIcon"
      phosphor="PathIcon"
      remixicon="RiRouteLine"
      aria-hidden
    />
  ),
  addRow: (
    <IconPlaceholder
      lucide="ListPlusIcon"
      tabler="IconRowInsertBottom"
      hugeicons="PlusSignIcon"
      phosphor="ListPlusIcon"
      remixicon="RiInsertRowBottom"
      aria-hidden
    />
  ),
  addTopic: (
    <IconPlaceholder
      lucide="CornerDownRightIcon"
      tabler="IconCornerDownRight"
      hugeicons="ArrowMoveDownRightIcon"
      phosphor="ArrowElbowDownRightIcon"
      remixicon="RiCornerDownRightLine"
      aria-hidden
    />
  ),
  addSibling: (
    <IconPlaceholder
      lucide="BetweenHorizontalStartIcon"
      tabler="IconRowInsertBottom"
      hugeicons="ArrowDown01Icon"
      phosphor="RowsPlusBottomIcon"
      remixicon="RiInsertRowBottom"
      aria-hidden
    />
  ),
  line: (
    <IconPlaceholder
      lucide="MinusIcon"
      tabler="IconMinus"
      hugeicons="MinusSignIcon"
      phosphor="MinusIcon"
      remixicon="RiSubtractLine"
      aria-hidden
    />
  ),
  ends: (
    <IconPlaceholder
      lucide="MoveRightIcon"
      tabler="IconArrowNarrowRight"
      hugeicons="ArrowRight02Icon"
      phosphor="ArrowRightIcon"
      remixicon="RiArrowRightLine"
      aria-hidden
    />
  ),
  relation: (
    <IconPlaceholder
      lucide="LinkIcon"
      tabler="IconLink"
      hugeicons="Link01Icon"
      phosphor="LinkIcon"
      remixicon="RiLinkM"
      aria-hidden
    />
  ),
  branch: (
    <IconPlaceholder
      lucide="GitBranchIcon"
      tabler="IconGitBranch"
      hugeicons="GitBranchIcon"
      phosphor="GitBranchIcon"
      remixicon="RiGitBranchLine"
      aria-hidden
    />
  ),
} satisfies Record<string, React.ReactNode>

const SYSTEM_ICONS: Record<DiagramIcon, React.ReactNode> = {
  user: (
    <IconPlaceholder
      lucide="UserIcon"
      tabler="IconUser"
      hugeicons="UserIcon"
      phosphor="UserIcon"
      remixicon="RiUserLine"
      aria-hidden
    />
  ),
  browser: (
    <IconPlaceholder
      lucide="GlobeIcon"
      tabler="IconWorld"
      hugeicons="Globe02Icon"
      phosphor="GlobeIcon"
      remixicon="RiGlobalLine"
      aria-hidden
    />
  ),
  phone: (
    <IconPlaceholder
      lucide="SmartphoneIcon"
      tabler="IconDeviceMobile"
      hugeicons="SmartPhone01Icon"
      phosphor="DeviceMobileIcon"
      remixicon="RiSmartphoneLine"
      aria-hidden
    />
  ),
  server: (
    <IconPlaceholder
      lucide="ServerIcon"
      tabler="IconServer"
      hugeicons="ServerStack01Icon"
      phosphor="HardDrivesIcon"
      remixicon="RiServerLine"
      aria-hidden
    />
  ),
  function: (
    <IconPlaceholder
      lucide="SquareFunctionIcon"
      tabler="IconFunction"
      hugeicons="FunctionSquareIcon"
      phosphor="FunctionIcon"
      remixicon="RiFunctionLine"
      aria-hidden
    />
  ),
  database: (
    <IconPlaceholder
      lucide="DatabaseIcon"
      tabler="IconDatabase"
      hugeicons="DatabaseIcon"
      phosphor="DatabaseIcon"
      remixicon="RiDatabase2Line"
      aria-hidden
    />
  ),
  cache: (
    <IconPlaceholder
      lucide="ZapIcon"
      tabler="IconBolt"
      hugeicons="FlashIcon"
      phosphor="LightningIcon"
      remixicon="RiFlashlightLine"
      aria-hidden
    />
  ),
  queue: (
    <IconPlaceholder
      lucide="LayersIcon"
      tabler="IconStack2"
      hugeicons="Layers01Icon"
      phosphor="StackIcon"
      remixicon="RiStackLine"
      aria-hidden
    />
  ),
  storage: (
    <IconPlaceholder
      lucide="HardDriveIcon"
      tabler="IconServer2"
      hugeicons="HardDriveIcon"
      phosphor="HardDriveIcon"
      remixicon="RiHardDrive2Line"
      aria-hidden
    />
  ),
  mail: (
    <IconPlaceholder
      lucide="MailIcon"
      tabler="IconMail"
      hugeicons="Mail01Icon"
      phosphor="EnvelopeIcon"
      remixicon="RiMailLine"
      aria-hidden
    />
  ),
  key: (
    <IconPlaceholder
      lucide="KeyRoundIcon"
      tabler="IconKey"
      hugeicons="Key01Icon"
      phosphor="KeyIcon"
      remixicon="RiKey2Line"
      aria-hidden
    />
  ),
  cloud: (
    <IconPlaceholder
      lucide="CloudIcon"
      tabler="IconCloud"
      hugeicons="CloudIcon"
      phosphor="CloudIcon"
      remixicon="RiCloudLine"
      aria-hidden
    />
  ),
}

/** The size each shape reads best at in an icon, in sixty-fourths of it. */
const ICON_SIZES: Partial<
  Record<DiagramShape, { width: number; height: number }>
> = {
  diamond: { width: 58, height: 54 },
  ellipse: { width: 58, height: 46 },
  cylinder: { width: 44, height: 56 },
  document: { width: 48, height: 54 },
  triangle: { width: 56, height: 50 },
  cloud: { width: 60, height: 46 },
  // Its lower part is where its name goes.
  actor: { width: 60, height: 88 },
  bracket: { width: 40, height: 52 },
}

/** A shape's icon is the shape, drawn small, so what's picked is what lands. */
function DiagramShapeIcon({ shape }: { shape: DiagramShape }) {
  const size = ICON_SIZES[shape] ?? { width: 58, height: 42 }
  const { path, detail } = getDiagramShape(shape, size)
  const height = shape === "actor" ? 55 : size.height
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      className="cn-canvas-diagram-shape-icon"
    >
      <path
        d={detail ? `${path}${detail}` : path}
        transform={`translate(${(64 - size.width) / 2} ${(64 - height) / 2})`}
      />
    </svg>
  )
}

// MARK: Kinds the canvas can't draw by itself

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

/** Words with nothing round them, at one of four sizes. */
function DiagramTextNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="text">
      <CanvasNodeText
        data={data}
        data-size={readText(data.size) || "md"}
        className="cn-canvas-diagram-text"
      />
    </CanvasNode>
  )
}

/** A row of a process that belongs to someone: its name in a band, then its steps. */
function DiagramLaneNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="group">
      <CanvasNodeText
        data={data}
        className="cn-canvas-diagram-lane absolute inset-y-0 start-0 flex items-center justify-center"
      />
    </CanvasNode>
  )
}

function DiagramRowKey({ kind }: { kind: DiagramTableRow["key"] }) {
  const isKey = kind !== undefined && kind !== "none"
  return (
    <span
      data-kind={kind}
      role={isKey ? "img" : undefined}
      aria-label={isKey ? DIAGRAM_LABELS.keys[kind] : undefined}
      className="cn-canvas-diagram-row-key flex shrink-0 items-center"
    >
      {kind === "primary" && SYSTEM_ICONS.key}
      {(kind === "foreign" || kind === "unique") && ICONS.relation}
    </span>
  )
}

/** A table of a database, or a class: its fields one per row, each joined by its own lines. */
function DiagramTableNode({ id, data }: CanvasNodeProps<DiagramTableData>) {
  const { api } = useCanvas()
  return (
    <CanvasNode className="cn-canvas-diagram-table">
      <CanvasNodeHeader className="cn-canvas-diagram-table-header">
        <CanvasNodeTitle
          onDoubleClick={(event) => {
            event.stopPropagation()
            api.startEditing(id)
          }}
        >
          {readText(data.title)}
        </CanvasNodeTitle>
      </CanvasNodeHeader>
      <div className="cn-canvas-diagram-rows flex flex-col">
        {getRows(data).map((row) => (
          <CanvasNodePart
            key={row.id}
            partId={row.id}
            className="cn-canvas-diagram-row relative flex items-center"
          >
            <DiagramRowKey kind={row.key} />
            <span
              data-empty={!row.name || undefined}
              className="cn-canvas-diagram-row-name min-w-0 truncate"
            >
              {row.name || DIAGRAM_LABELS.row}
            </span>
            <span className="cn-canvas-diagram-row-type ms-auto shrink-0">
              {row.type}
            </span>
            <CanvasHandle
              kind="target"
              side="left"
              id={row.id}
              label={row.name}
              className="cn-canvas-diagram-row-handle"
            />
            <CanvasHandle
              kind="source"
              side="right"
              id={row.id}
              label={row.name}
              className="cn-canvas-diagram-row-handle"
            />
          </CanvasNodePart>
        ))}
      </div>
    </CanvasNode>
  )
}

/** An idea of a mind map. The one in the middle is filled. */
function DiagramTopicNode({ type, data, width, height }: CanvasNodeProps) {
  const node = useCanvasNode()
  const { api } = useCanvas()
  const definition = api.getKind(type)
  const isRoot = !node.connectedPorts.has(getPortKey("target", null))
  return (
    <CanvasNode
      variant="shape"
      data-root={isRoot || undefined}
      className="cn-canvas-diagram-topic group/canvas-diagram-topic"
    >
      {definition && (
        <CanvasShape
          definition={definition}
          data={data}
          width={width}
          height={height}
        />
      )}
      <CanvasShapeWords>
        <CanvasNodeText
          data={data}
          className="cn-canvas-diagram-topic-text col-start-2 row-start-2"
        />
      </CanvasShapeWords>
    </CanvasNode>
  )
}

/** Part of a system: its picture on a tile, with its name under it. */
function DiagramIconNode({ data }: CanvasNodeProps) {
  const node = useCanvasNode()
  return (
    <CanvasNode variant="shape" className="cn-canvas-diagram-icon">
      <span
        aria-hidden
        className="cn-canvas-diagram-icon-tile flex shrink-0 items-center justify-center"
      >
        {SYSTEM_ICONS[getSystemIconName(data.icon)]}
      </span>
      <CanvasNodeTitle className="cn-canvas-diagram-icon-name">
        {readText(data.label) || node.name}
      </CanvasNodeTitle>
    </CanvasNode>
  )
}

// MARK: The kit

/** The diagram kit with words of your own, or without the kinds you name. */
function createDiagramKit(options?: DiagramKitOptions): CanvasKit {
  return createKit(
    {
      components: {
        text: DiagramTextNode,
        lane: DiagramLaneNode,
        table: DiagramTableNode,
        topic: DiagramTopicNode,
        icon: DiagramIconNode,
      },
      icons: ICONS,
      getShapeIcon: (shape) => <DiagramShapeIcon shape={shape} />,
      getSystemIcon: (icon) => SYSTEM_ICONS[icon],
    },
    options
  )
}

/**
 * Flowcharts, entity diagrams, state machines, mind maps, org charts and
 * system maps: `<Canvas kits={[diagramKit]} />`.
 */
const diagramKit = createDiagramKit()

export {
  createDiagramKit,
  diagramKit,
  type DiagramIcon,
  type DiagramKitOptions,
  type DiagramLabels,
  type DiagramShape,
  type DiagramTableData,
  type DiagramTableRow,
}
