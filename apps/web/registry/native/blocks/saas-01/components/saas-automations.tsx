import * as React from "react"
import { View } from "react-native"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  createId,
  type SaasState,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  WORKFLOW_EDGES,
  WORKFLOW_NODES,
  WORKFLOW_RESULTS,
  WORKFLOW_RUN,
  WORKFLOW_STEP_TIME,
  WORKFLOW_STEPS,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-workflow"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasWaitingRows } from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  SaasHeader,
  SaasStatusLabel,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Canvas,
  CanvasControls,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import {
  applyRunEvents,
  commitRunEvents,
  createAutomationKit,
} from "@/registry/native/ui/canvas-automation"
import { CanvasInspector } from "@/registry/native/ui/canvas-inspector"
import { Text } from "@/registry/native/ui/text"

const KITS = [
  createAutomationKit({
    steps: WORKFLOW_STEPS.map((step) => ({
      ...step,
      icon: step.icon === "idle" ? saasIcons.idle : APP_ICONS[step.icon],
    })),
    exclude: true,
  }),
]

export function SaasAutomations() {
  const { isLoading } = useSaasQuery("automations")
  // A canvas keeps the graph it opened with, so the one that arrives opens it.
  return <Workflow key={String(isLoading)} isLoading={isLoading} />
}

function Workflow({ isLoading }: { isLoading: boolean }) {
  const { state, dispatch } = useSaas()
  const { size } = useAppShell()
  const [isTesting, setTesting] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const [opening] = React.useState(() => {
    if (isLoading) return { nodes: [], edges: [] }
    const graph = { nodes: WORKFLOW_NODES, edges: WORKFLOW_EDGES }
    return state.isMerged ? applyRunEvents(graph, WORKFLOW_RUN) : graph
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

  React.useEffect(() => () => clearTimeout(timer.current), [])

  // Replace the timer with your run's events from your backend.
  const test = () => {
    setTesting(true)
    commitRunEvents(canvas.api, [{ type: "run-start" }])
    const play = (index: number) => {
      const result = WORKFLOW_RESULTS[index]
      if (!result) {
        commitRunEvents(canvas.api, [{ type: "run-finish" }])
        setTesting(false)
        dispatch({ type: "test-run", id: createId("run") })
        notifySaas("Test run passed. Nothing was sent.")
        return
      }
      commitRunEvents(canvas.api, [
        { type: "step-start", stepId: result.stepId },
      ])
      timer.current = setTimeout(() => {
        commitRunEvents(canvas.api, [{ type: "step-finish", ...result }])
        play(index + 1)
      }, WORKFLOW_STEP_TIME)
    }
    play(0)
  }

  return (
    <>
      <SaasHeader title="Automations">
        <Button size="sm" onPress={test} loading={isTesting}>
          {saasIcons.play}
          Test run
        </Button>
      </SaasHeader>
      <View className="min-h-0 flex-1 flex-row">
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
          className="min-w-0 flex-1"
        >
          <CanvasControls />
        </Canvas>
        <CanvasInspector
          controller={canvas}
          className="w-64 shrink-0"
          empty={<RunHistory runs={state.runs} isLoading={isLoading} />}
        />
      </View>
    </>
  )
}

/**
 * The workflow, while none of its steps is picked. A phone's sheet draws outside
 * the store's provider, so the runs come from above.
 */
function RunHistory({
  runs,
  isLoading,
}: {
  runs: SaasState["runs"]
  isLoading: boolean
}) {
  return (
    <View className="gap-(--density-gap-24) px-(--density-10)">
      <View className="gap-(--density-4)">
        <Text role="heading" aria-level={2} weight="medium">
          Fix shipped
        </Text>
        <Text tone="muted">
          When a fix merges, it moves the ticket, tells the customer and the
          team, and clears the risk.
        </Text>
      </View>
      <View className="gap-(--density-gap-8)">
        <Text role="heading" aria-level={3} variant="sm" tone="muted">
          Runs
        </Text>
        {isLoading ? (
          <SaasWaitingRows count={2} rowClassName="h-6" />
        ) : runs.length === 0 ? (
          <Text>No runs yet. Merge the fix in Files, or press Test run.</Text>
        ) : (
          runs.map((run) => (
            <View
              key={run.id}
              accessible
              className="flex-row items-center justify-between gap-(--density-8)"
            >
              <SaasStatusLabel status={{ tone: "done", label: "Passed" }} />
              <Text variant="sm" tone="muted" tabular>
                {run.kind === "merge" ? "Merge" : "Test"}, {run.steps} steps
              </Text>
            </View>
          ))
        )}
      </View>
    </View>
  )
}
