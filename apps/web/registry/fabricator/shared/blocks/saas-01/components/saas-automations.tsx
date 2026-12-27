"use client"

import * as React from "react"

import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasWaitingRows } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  SaasHeader,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  WORKFLOW_EDGES,
  WORKFLOW_NODES,
  WORKFLOW_RESULTS,
  WORKFLOW_STEPS,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-workflow"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Canvas,
  CanvasControls,
  useCanvasController,
} from "@/registry/bases/__base__/ui/canvas"
import {
  applyRunEvents,
  type CanvasRunEvent,
  commitRunEvents,
  createAutomationKit,
} from "@/registry/bases/__base__/ui/canvas-automation"
import { CanvasInspector } from "@/registry/bases/__base__/ui/canvas-inspector"

const KITS = [
  createAutomationKit({
    steps: WORKFLOW_STEPS.map((step) => ({
      ...step,
      icon: step.icon === "idle" ? saasIcons.idle : APP_ICONS[step.icon],
    })),
    exclude: true,
  }),
]

/** A run that already happened, as the canvas shows it. */
const FINISHED: CanvasRunEvent[] = [
  { type: "run-start" },
  ...WORKFLOW_RESULTS.map((result) => ({
    type: "step-finish" as const,
    ...result,
  })),
  { type: "run-finish" },
]

const STEP_TIME = 450

export default function SaasAutomations() {
  const { isLoading } = useSaasQuery("automations")
  // A canvas keeps the graph it opened with, so the one that arrives opens it.
  return <Workflow key={String(isLoading)} isLoading={isLoading} />
}

function Workflow({ isLoading }: { isLoading: boolean }) {
  const { state, dispatch } = useSaas()
  const { size } = useAppShell()
  const [isTesting, setTesting] = React.useState(false)
  const timer = React.useRef<number>(undefined)
  const [opening] = React.useState(() => {
    if (isLoading) return { nodes: [], edges: [] }
    const graph = { nodes: WORKFLOW_NODES, edges: WORKFLOW_EDGES }
    return state.isMerged ? applyRunEvents(graph, FINISHED) : graph
  })
  const canvas = useCanvasController({
    defaultNodes: opening.nodes,
    defaultEdges: opening.edges,
    kits: KITS,
    allowCycles: false,
    loading: isLoading,
    mode: isTesting ? "view" : "edit",
    viewReason: "A test run is playing. You can edit when it ends.",
  })

  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  // Replace the timer with your run's events from your backend.
  const test = () => {
    setTesting(true)
    commitRunEvents(canvas.api, [{ type: "run-start" }])
    const play = (index: number) => {
      const result = WORKFLOW_RESULTS[index]
      if (!result) {
        commitRunEvents(canvas.api, [{ type: "run-finish" }])
        setTesting(false)
        dispatch({ type: "test-run", id: crypto.randomUUID() })
        notifySaas("Test run passed. Nothing was sent.")
        return
      }
      commitRunEvents(canvas.api, [
        { type: "step-start", stepId: result.stepId },
      ])
      timer.current = window.setTimeout(() => {
        commitRunEvents(canvas.api, [{ type: "step-finish", ...result }])
        play(index + 1)
      }, STEP_TIME)
    }
    play(0)
  }

  return (
    <>
      <SaasHeader title="Automations">
        <Button size="sm" onClick={test} loading={isTesting}>
          {saasIcons.play}
          Test run
        </Button>
      </SaasHeader>
      <AppShellContent className="flex overflow-hidden">
        <div className="relative min-w-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            fitView={{
              // A phone starts on the first step at a size it can read.
              nodeIds: size === "phone" ? ["merged", "ticket"] : undefined,
              padding: 0.06,
              minZoom: 0.5,
              maxZoom: 1,
            }}
            label="Fix shipped workflow"
            className="absolute inset-0"
          >
            <CanvasControls />
          </Canvas>
        </div>
        <CanvasInspector
          controller={canvas}
          className="w-72 shrink-0"
          empty={<RunHistory isLoading={isLoading} />}
        />
      </AppShellContent>
    </>
  )
}

/** The workflow, while none of its steps is picked. */
function RunHistory({ isLoading }: { isLoading: boolean }) {
  const { state } = useSaas()
  return (
    <div className="flex flex-col gap-(--density-gap-24) px-(--density-10)">
      <div className="flex flex-col gap-(--density-4)">
        <h2 className="font-medium">Fix shipped</h2>
        <p className="text-pretty text-muted-foreground">
          When a fix merges, it moves the ticket, tells the customer and the
          team, and clears the risk.
        </p>
      </div>
      <section className="flex flex-col gap-(--density-gap-8)">
        <h3 className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
          Runs
        </h3>
        {isLoading ? (
          <SaasWaitingRows count={2} rowClassName="h-6" />
        ) : state.runs.length === 0 ? (
          <p>No runs yet. Merge the fix in Files, or press Test run.</p>
        ) : (
          <ul className="flex flex-col gap-(--density-gap-8)">
            {state.runs.map((run) => (
              <li key={run.id} className="flex items-center gap-(--density-8)">
                <SaasStatusLabel status={{ tone: "done", label: "Passed" }} />
                <span className="ms-auto text-(length:--type-sm-size) text-muted-foreground tabular-nums">
                  {run.kind === "merge" ? "Merge" : "Test"}, {run.steps} steps
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
