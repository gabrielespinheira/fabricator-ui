import * as React from "react"
import { Trash2Icon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { AUTOMATION_STATS } from "@/registry/bases/__base__/blocks/automation-01/lib/automation-data"
import {
  type AutomationRun,
  isResourceEdge,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-model"
import {
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/native/ui/app-shell"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import {
  type CanvasController,
  type CanvasNodeRecord,
  useCanvas,
} from "@/registry/native/ui/canvas"
import { formatRunDuration } from "@/registry/native/ui/canvas-automation"
import { CanvasInspectorFields } from "@/registry/native/ui/canvas-inspector"
import { Text } from "@/registry/native/ui/text"

/**
 * The panel beside the canvas: what's selected, or the workflow. The rows come
 * from each kind of step; what a step runs after and before is the app's.
 */
export function AutomationInspector({
  canvas: controller,
  run,
}: {
  canvas: CanvasController
  run: AutomationRun | null
}) {
  const canvas = useCanvas(controller)
  const { nodeIds, edgeIds } = canvas.selection
  const [nodeId] = nodeIds
  const node =
    nodeId !== undefined && nodeIds.length + edgeIds.length === 1
      ? canvas.nodes.find(({ id }) => id === nodeId)
      : undefined
  // A group or a note has rows and no part in the flow.
  const step = node && canvas.getKind(node.type)?.ports ? node : undefined
  const hasSelection = nodeIds.length + edgeIds.length > 0
  return (
    <>
      <AppShellPanelHeader className="ps-(--density-16)">
        <AppShellPanelTitle>
          {step ? "Step" : hasSelection ? "Selection" : "Workflow"}
        </AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-(--density-gap-24) px-(--density-16) pt-(--density-8) pb-(--density-gap-24)"
      >
        {step && <StepSummary canvas={canvas} node={step} />}
        {hasSelection && (
          <CanvasInspectorFields
            controller={controller}
            className="-mx-(--density-12)"
          />
        )}
        {step && <StepDetails key={step.id} canvas={canvas} node={step} />}
        {!hasSelection && <WorkflowSummary canvas={canvas} run={run} />}
      </AppShellPanelContent>
    </>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <View className="gap-(--density-8)">
      <Text role="heading" variant="sm" tone="muted">
        {title}
      </Text>
      {children}
    </View>
  )
}

function Facts({
  facts,
}: {
  facts: readonly { label: string; value: string }[]
}) {
  return (
    <View className="gap-(--density-6)">
      {facts.map(({ label, value }) => (
        <View key={label} accessible className="flex-row">
          <Text tone="muted" className="w-[45%]">
            {label}
          </Text>
          <Text tabular className="min-w-0 flex-1">
            {value}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** Steps by name. Pressing one goes to it on the canvas. */
function StepLinks({
  canvas,
  ids,
  empty,
}: {
  canvas: CanvasController
  ids: readonly string[]
  empty: string
}) {
  if (ids.length === 0) return <Text tone="muted">{empty}</Text>
  return (
    <View className="-mx-(--density-8)">
      {ids.map((id) => (
        <Button
          key={id}
          variant="ghost"
          className="justify-start self-stretch"
          onPress={() => {
            canvas.select({ nodeIds: [id] })
            canvas.focusNode(id)
          }}
        >
          {canvas.getKind(canvas.getNode(id)?.type)?.icon}
          <Text numberOfLines={1} className="min-w-0 shrink">
            {canvas.getNodeName(id)}
          </Text>
        </Button>
      ))}
    </View>
  )
}

const STATUS = {
  running: { label: "Running", variant: "info" },
  success: { label: "Passed", variant: "success" },
  skipped: { label: "Skipped", variant: "outline" },
  error: { label: "Failed", variant: "destructive" },
  warning: { label: "Needs a look", variant: "warning" },
} as const

type StepProps = { canvas: CanvasController; node: CanvasNodeRecord }

function getText(value: unknown) {
  return typeof value === "string" ? value : undefined
}

function StepSummary({ canvas, node }: StepProps) {
  const { status, data } = node
  const kind = canvas.getKind(node.type)
  const badge = status && status !== "idle" ? STATUS[status] : undefined
  return (
    <View className="gap-(--density-12)">
      <Text tone="muted">{getText(data.description) ?? kind?.description}</Text>
      <View className="flex-row flex-wrap gap-(--density-6)">
        <Badge variant="secondary">
          {kind?.icon}
          {getText(data.app) ?? kind?.label}
        </Badge>
        {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
      </View>
    </View>
  )
}

function StepDetails({ canvas, node }: StepProps) {
  const incoming = canvas.edges.filter(({ target }) => target === node.id)
  const outgoing = canvas.edges.filter(({ source }) => source === node.id)
  const { output, durationMs } = node.result ?? {}
  const handles = canvas.getHandles(node.id)
  const isResource = outgoing.some(isResourceEdge)
  const hasUses = handles.some(({ kind, id }) => kind === "target" && id)
  const isLed = handles.some(({ kind, id }) => kind === "target" && !id)
  return (
    <>
      {hasUses && (
        <Section title="Uses">
          <StepLinks
            canvas={canvas}
            ids={incoming.filter(isResourceEdge).map(({ source }) => source)}
            empty="No model yet. Connect one to its Model port."
          />
        </Section>
      )}
      {isLed && (
        <Section title="Runs after">
          <StepLinks
            canvas={canvas}
            ids={incoming
              .filter((edge) => !isResourceEdge(edge))
              .map(({ source }) => source)}
            empty="Nothing yet. Connect a step into this one."
          />
        </Section>
      )}
      <Section title={isResource ? "Used by" : "Runs before"}>
        <StepLinks
          canvas={canvas}
          ids={outgoing.map(({ target }) => target)}
          empty="Nothing. The run ends here."
        />
      </Section>
      {output !== undefined && (
        <Section title="Last test run">
          <View className="gap-(--density-4) rounded-(--radius-control) bg-muted px-(--density-12) py-(--density-8)">
            <Text className="font-mono text-(length:--type-code-size) leading-(--type-code-leading) font-medium">
              {output}
            </Text>
            <Text variant="sm" tone="muted" tabular>
              {formatRunDuration(durationMs ?? 0)}
            </Text>
          </View>
        </Section>
      )}
      <Button
        variant="destructive"
        className="self-start"
        disabled={!canvas.isEditable}
        onPress={() => canvas.deleteElements({ nodeIds: [node.id] })}
      >
        <Trash2Icon />
        Delete step
      </Button>
    </>
  )
}

const RESULTS: Record<AutomationRun["status"], string> = {
  running: "Running",
  success: "Passed",
  stopped: "Stopped",
}

function WorkflowSummary({
  canvas,
  run,
}: {
  canvas: CanvasController
  run: AutomationRun | null
}) {
  const steps = canvas.nodes.filter(({ type }) => canvas.getKind(type)?.ports)
  const issues = canvas.getIssues()
  return (
    <>
      <Text tone="muted">
        Pick a step on the canvas to rename it, change its settings and see what
        it returned in the last test run.
      </Text>
      <Section title="Overview">
        <Facts
          facts={[
            { label: "Steps", value: String(steps.length) },
            { label: "Connections", value: String(canvas.edges.length) },
            ...AUTOMATION_STATS,
          ]}
        />
      </Section>
      <Section title={issues.length > 0 ? "Fix before publishing" : "Ready"}>
        <StepLinks
          canvas={canvas}
          ids={issues.map(({ nodeId }) => nodeId)}
          empty="Every step is set up."
        />
      </Section>
      {run && (
        <Section title="Last test run">
          <Facts
            facts={[
              { label: "Result", value: RESULTS[run.status] },
              { label: "Steps", value: String(run.path.length) },
              { label: "Took", value: formatRunDuration(run.durationMs) },
            ]}
          />
        </Section>
      )}
    </>
  )
}
