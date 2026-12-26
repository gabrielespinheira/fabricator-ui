// The diagram kit for React Native: what the canvas can't draw from the kit's
// data alone (words, lanes, tables, mind map topics and system icons) and the
// kit's icons. The kinds, tools, lines and commands themselves are in
// lib/canvas-diagram-model.ts, shared with the website.
import * as React from "react"
import {
  BetweenHorizontalStartIcon,
  CloudIcon,
  CornerDownRightIcon,
  DatabaseIcon,
  FrameIcon,
  GitBranchIcon,
  GlobeIcon,
  HardDriveIcon,
  Icon,
  KeyRoundIcon,
  LayersIcon,
  LinkIcon,
  ListPlusIcon,
  MailIcon,
  MinusIcon,
  MoveRightIcon,
  NetworkIcon,
  Rows3Icon,
  ServerIcon,
  ShapesIcon,
  SmartphoneIcon,
  SplineIcon,
  SquareFunctionIcon,
  StickyNoteIcon,
  TableIcon,
  TypeIcon,
  UserIcon,
  ZapIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { View } from "react-native"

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
} from "@/registry/fabricator/shared/lib/canvas-diagram-model"
import { type CanvasKit } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import { getPortKey } from "@/registry/fabricator/shared/lib/canvas-model"
import {
  getTextShade,
  mixColors,
} from "@/registry/fabricator/shared/lib/canvas-shades"
import {
  useCanvasScheme,
  useClassColor,
} from "@/registry/native/lib/canvas-color"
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
  useCanvasNodeColor,
} from "@/registry/native/ui/canvas"
import { Text, TextStyle } from "@/registry/native/ui/text"

// MARK: Icons

const ICONS = {
  shapes: <ShapesIcon />,
  text: <TypeIcon />,
  note: <StickyNoteIcon />,
  frame: <FrameIcon />,
  lane: <Rows3Icon />,
  table: <TableIcon />,
  topic: <NetworkIcon />,
  system: <ServerIcon />,
  connector: <SplineIcon />,
  addRow: <ListPlusIcon />,
  addTopic: <CornerDownRightIcon />,
  addSibling: <BetweenHorizontalStartIcon />,
  line: <MinusIcon />,
  ends: <MoveRightIcon />,
  relation: <LinkIcon />,
  branch: <GitBranchIcon />,
} satisfies Record<string, React.ReactNode>

const SYSTEM_ICONS: Record<
  DiagramIcon,
  React.ReactElement<{ size?: number; color?: string }>
> = {
  user: <UserIcon />,
  browser: <GlobeIcon />,
  phone: <SmartphoneIcon />,
  server: <ServerIcon />,
  function: <SquareFunctionIcon />,
  database: <DatabaseIcon />,
  cache: <ZapIcon />,
  queue: <LayersIcon />,
  storage: <HardDriveIcon />,
  mail: <MailIcon />,
  key: <KeyRoundIcon />,
  cloud: <CloudIcon />,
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
    <Icon
      data={{
        name: `diagram-${shape}`,
        node: [["path", { d: detail ? `${path}${detail}` : path }]],
      }}
      viewBox={`${(size.width - 64) / 2} ${(height - 64) / 2} 64 64`}
      strokeWidth={6}
    />
  )
}

// MARK: Kinds the canvas can't draw by itself

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

/** The node's colour, for words on it. */
function useTextColor() {
  const color = useCanvasNodeColor()
  const scheme = useCanvasScheme()
  return color ? getTextShade(color, scheme) : undefined
}

/** Words with nothing round them, at one of four sizes. */
function DiagramTextNode({ data }: CanvasNodeProps) {
  const { isSized } = useCanvasNode()
  const color = useTextColor()
  return (
    <CanvasNode variant="text">
      <CanvasNodeText
        data={data}
        data-size={readText(data.size) || "md"}
        data-sized={isSized}
        className="cn-canvas-diagram-text"
        style={color ? { color } : undefined}
      />
    </CanvasNode>
  )
}

/** A row of a process that belongs to someone: its name in a band, then its steps. */
function DiagramLaneNode({ data }: CanvasNodeProps) {
  return (
    <CanvasNode variant="group">
      <View className="cn-canvas-diagram-lane absolute inset-y-0 left-0 justify-center">
        <CanvasNodeText data={data} className="cn-canvas-diagram-lane-text" />
      </View>
    </CanvasNode>
  )
}

function DiagramRowKey({ kind }: { kind: DiagramTableRow["key"] }) {
  const isKey = kind !== undefined && kind !== "none"
  return (
    <View
      accessibilityRole={isKey ? "image" : undefined}
      accessibilityLabel={isKey ? DIAGRAM_LABELS.keys[kind] : undefined}
      className="cn-canvas-diagram-row-key shrink-0 items-center"
    >
      <TextStyle
        className="cn-canvas-diagram-row-key-text"
        data-kind={kind ?? "none"}
      >
        {kind === "primary" && <KeyRoundIcon size={12} />}
        {(kind === "foreign" || kind === "unique") && <LinkIcon size={12} />}
      </TextStyle>
    </View>
  )
}

/** A table of a database, or a class: its fields one per row, each joined by its own lines. */
function DiagramTableNode({ data }: CanvasNodeProps<DiagramTableData>) {
  const node = useCanvasNode()
  const color = useTextColor()
  const { selection } = useCanvas()
  const { inner } = selection
  // A line may leave a row on either side, so the dot of a joined row would
  // mark the wrong one half the time: they show while they can be used.
  const portStyle = node.isSelected ? undefined : { opacity: 0 }
  return (
    <CanvasNode className="cn-canvas-diagram-table">
      <CanvasNodeHeader className="cn-canvas-diagram-table-header">
        <CanvasNodeTitle style={color ? { color } : undefined}>
          {readText(data.title)}
        </CanvasNodeTitle>
      </CanvasNodeHeader>
      <View className="cn-canvas-diagram-rows">
        {getRows(data).map((row) => (
          <CanvasNodePart
            key={row.id}
            partId={row.id}
            className="cn-canvas-diagram-row relative flex-row items-center"
          >
            <DiagramRowKey kind={row.key} />
            <Text
              numberOfLines={1}
              data-empty={!row.name}
              className="cn-canvas-diagram-row-name min-w-0 shrink"
            >
              {row.name || DIAGRAM_LABELS.row}
            </Text>
            <Text
              numberOfLines={1}
              className="cn-canvas-diagram-row-type ms-auto shrink-0"
            >
              {row.type}
            </Text>
            {/* Its own outline: a border would move what's in the row. */}
            {inner?.nodeId === node.id && inner.id === row.id && (
              <View
                pointerEvents="none"
                className="cn-canvas-diagram-row-ring absolute inset-0"
              />
            )}
            <CanvasHandle
              kind="target"
              side="left"
              id={row.id}
              className="cn-canvas-diagram-row-handle"
              style={portStyle}
            />
            <CanvasHandle
              kind="source"
              side="right"
              id={row.id}
              className="cn-canvas-diagram-row-handle"
              style={portStyle}
            />
          </CanvasNodePart>
        ))}
      </View>
    </CanvasNode>
  )
}

const topicVariants = cva("cn-canvas-diagram-topic-fill")
const topicRootVariants = cva("cn-canvas-diagram-topic-root-fill")
const topicPageVariants = cva("cn-canvas-diagram-topic-page")
/** How strong a branch's colour is on its topics, as the website mixes it. */
const TOPIC_TINTS = { light: 0.14, dark: 0.22 }

/** An idea of a mind map. The one in the middle is filled. */
function DiagramTopicNode({ type, data, width, height }: CanvasNodeProps) {
  const node = useCanvasNode()
  const { api } = useCanvas()
  const definition = api.getKind(type)
  const color = useCanvasNodeColor()
  const scheme = useCanvasScheme()
  const base = useClassColor(topicVariants(), "#f0f0f0")
  const root = useClassColor(topicRootVariants(), "#171717")
  const page = useClassColor(topicPageVariants(), "#ffffff")
  const isRoot = !node.connectedPorts.has(getPortKey("target", null))
  return (
    <CanvasNode variant="shape" className="cn-canvas-diagram-topic">
      {definition && (
        <CanvasShape
          definition={definition}
          data={data}
          width={width}
          height={height}
          fill={
            isRoot
              ? root
              : color
                ? mixColors(color, page, TOPIC_TINTS[scheme])
                : base
          }
          stroke="transparent"
        />
      )}
      <CanvasShapeWords width={width}>
        <CanvasNodeText
          data={data}
          data-root={isRoot}
          className="cn-canvas-diagram-topic-text"
        />
      </CanvasShapeWords>
    </CanvasNode>
  )
}

/** Part of a system: its picture on a tile, with its name under it. */
function DiagramIconNode({ data }: CanvasNodeProps) {
  const node = useCanvasNode()
  const color = useCanvasNodeColor()
  const icon = SYSTEM_ICONS[getSystemIconName(data.icon)]
  return (
    <CanvasNode variant="shape" className="cn-canvas-diagram-icon">
      <View
        importantForAccessibility="no-hide-descendants"
        className="cn-canvas-diagram-icon-tile shrink-0 items-center justify-center"
      >
        {color && (
          <View
            className="cn-canvas-diagram-icon-tint absolute inset-0"
            style={{ backgroundColor: color }}
          />
        )}
        {React.cloneElement(icon, { size: 24, color: color ?? undefined })}
        <View
          data-selected={node.isSelected}
          data-mark={node.mark ?? "none"}
          className="cn-canvas-diagram-icon-ring absolute inset-0"
        />
      </View>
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
