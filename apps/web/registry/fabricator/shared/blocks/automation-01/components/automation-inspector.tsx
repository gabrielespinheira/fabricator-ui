"use client"

import * as React from "react"

import { automationIcons } from "@/registry/bases/__base__/blocks/automation-01/components/automation-icons"
import { AUTOMATION_STATS } from "@/registry/bases/__base__/blocks/automation-01/lib/automation-data"
import {
  type AutomationRun,
  isResourceEdge,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-model"
import { type CanvasNode } from "@/registry/bases/__base__/lib/canvas-model"
import {
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/bases/__base__/ui/app-shell"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  type CanvasController,
  useCanvas,
} from "@/registry/bases/__base__/ui/canvas"
import { formatRunDuration } from "@/registry/bases/__base__/ui/canvas-automation"
import { CanvasInspectorFields } from "@/registry/bases/__base__/ui/canvas-inspector"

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
      <AppShellPanelContent className="flex flex-col gap-(--density-gap-24) px-(--density-16) pt-(--density-8) pb-[max(var(--density-gap-24),env(safe-area-inset-bottom))]">
        {step && <StepSummary canvas={canvas} node={step} />}
        <CanvasInspectorFields
          controller={controller}
          className="-mx-(--density-12)"
        />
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
    <section className="flex flex-col gap-(--density-8)">
      <h3 className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  )
}

function Facts({
  facts,
}: {
  facts: readonly { label: string; value: string }[]
}) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-16) gap-y-(--density-6)">
      {facts.map((fact) => (
        <div key={fact.label} className="contents">
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className="min-w-0 wrap-break-word">{fact.value}</dd>
        </div>
      ))}
    </dl>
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
  if (ids.length === 0) return <p className="text-muted-foreground">{empty}</p>
  return (
    <ul className="-mx-(--density-8) flex flex-col">
      {ids.map((id) => (
        <li key={id}>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => {
              canvas.select({ nodeIds: [id] })
              canvas.focusNode(id)
            }}
          >
            {canvas.getKind(canvas.getNode(id)?.type)?.icon}
            <span className="truncate">{canvas.getNodeName(id)}</span>
          </Button>
        </li>
      ))}
    </ul>
  )
}

const STATUS = {
  running: { label: "Running", variant: "info" },
  success: { label: "Passed", variant: "success" },
  skipped: { label: "Skipped", variant: "outline" },
  error: { label: "Failed", variant: "destructive" },
  warning: { label: "Needs a look", variant: "warning" },
} as const

type StepProps = { canvas: CanvasController; node: CanvasNode }

function getText(value: unknown) {
  return typeof value === "string" ? value : undefined
}

function StepSummary({ canvas, node }: StepProps) {
  const { status, data } = node
  const kind = canvas.getKind(node.type)
  const badge = status && status !== "idle" ? STATUS[status] : undefined
  return (
    <div className="flex flex-col gap-(--density-12)">
      <p className="text-pretty text-muted-foreground">
        {getText(data.description) ?? kind?.description}
      </p>
      <div className="flex flex-wrap gap-(--density-6)">
        <Badge variant="secondary">
          {kind?.icon}
          {getText(data.app) ?? kind?.label}
        </Badge>
        {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
      </div>
    </div>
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
          <div className="flex flex-col gap-(--density-4) rounded-(--radius-control) bg-muted px-(--density-12) py-(--density-8)">
            <span className="font-mono text-(length:--type-sm-size) leading-(--type-sm-leading) wrap-break-word">
              {output}
            </span>
            <span className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground tabular-nums">
              {formatRunDuration(durationMs ?? 0)}
            </span>
          </div>
        </Section>
      )}
      <Button
        variant="outline"
        className="self-start text-destructive-text"
        disabled={!canvas.isEditable}
        onClick={() => canvas.deleteElements({ nodeIds: [node.id] })}
      >
        {automationIcons.trash}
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
      <p className="text-pretty text-muted-foreground">
        Pick a step on the canvas to rename it, change its settings and see what
        it returned in the last test run.
      </p>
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
