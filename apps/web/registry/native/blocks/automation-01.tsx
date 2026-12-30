// An operations team that wires its tools together: the workflow edge to
// edge, with the step you pick beside it, as on the website. A phone gives
// Test run the bottom bar and opens a step in the panel's drawer. This holds
// the canvas's controller, above the layout, so the header, the panel and a
// test run work on one graph, and turning the device keeps it.
import * as React from "react"
import {
  DownloadIcon,
  PlusIcon,
  WorkflowIcon,
} from "@fabricator-ui/icons-react-native"
import { Share, View } from "react-native"

import { useAutomationRun } from "@/registry/bases/__base__/blocks/automation-01/hooks/use-automation-run"
import {
  AUTOMATION_EDGES,
  AUTOMATION_NAME,
  AUTOMATION_NODES,
  AUTOMATION_SAMPLE,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-data"
import { AutomationHeader } from "@/registry/native/blocks/automation-01/components/automation-header"
import { AutomationInspector } from "@/registry/native/blocks/automation-01/components/automation-inspector"
import { automationStepsKit } from "@/registry/native/blocks/automation-01/components/automation-kit"
import { AutomationSidebar } from "@/registry/native/blocks/automation-01/components/automation-sidebar"
import {
  AppShell,
  AppShellMain,
  AppShellPanel,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasIssues,
  CanvasLibrary,
  CanvasMinimap,
  CanvasPanel,
  CanvasSearch,
  useCanvasController,
  useCanvasValue,
} from "@/registry/native/ui/canvas"
import {
  applyRunEvents,
  formatRunDuration,
} from "@/registry/native/ui/canvas-automation"
import { useCanvasInspector } from "@/registry/native/ui/canvas-inspector"
import { toast } from "@/registry/native/ui/sonner"
import { Toaster } from "@/registry/native/ui/toast"

const PANEL = "step"
const KITS = [automationStepsKit]

// The flow opens on where tickets come in and split; the lanes run on to
// the right, a pan or the minimap away.
const OPENING_STEPS = [
  "new-ticket",
  "classify",
  "model",
  "help-center",
  "route-topic",
  "find-invoice",
  "create-issue",
  "draft-reply",
  "assign-oncall",
]

export function Automation01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <Toaster>
      <AppShell storageKey="automation-01">
        <Automation onSignOut={onSignOut} />
      </AppShell>
    </Toaster>
  )
}

function Automation({ onSignOut }: { onSignOut?: () => void }) {
  const [workflowId, setWorkflowId] = React.useState("support-triage")
  const [isLibraryOpen, setLibraryOpen] = React.useState(false)
  const [isTesting, setTesting] = React.useState(false)
  const isPhone = useAppShell().size === "phone"
  const panel = useShellPanel(PANEL)
  const canvas = useCanvasController({
    defaultNodes: AUTOMATION_NODES,
    defaultEdges: AUTOMATION_EDGES,
    kits: KITS,
    allowCycles: false,
    mode: isTesting ? "view" : "edit",
    viewReason: "A test run is playing. You can edit when it ends.",
  })
  const { run, start, stop } = useAutomationRun(canvas)
  const issueCount = useCanvasValue(canvas, ({ api }) => api.getIssues().length)
  useCanvasInspector(canvas, () => panel.setOpen(true))

  function exportFile() {
    // What was built, without what the last run left on it.
    const workflow = applyRunEvents(canvas.toJSON(), [{ type: "run-clear" }])
    Share.share({
      title: `${workflowId}.json`,
      message: JSON.stringify({ name: AUTOMATION_NAME, ...workflow }, null, 2),
    }).catch(() => toast.error("The workflow wasn’t shared."))
  }

  return (
    <>
      <AutomationSidebar
        activeId={workflowId}
        onNavigate={setWorkflowId}
        onSignOut={onSignOut}
      />
      <AppShellMain>
        <AutomationHeader
          name={AUTOMATION_NAME}
          issueCount={issueCount}
          run={run}
          onRun={() => {
            setTesting(true)
            start(AUTOMATION_SAMPLE, (done) => {
              setTesting(false)
              toast.success("Test run passed", {
                description: `${AUTOMATION_SAMPLE.title} · ${done.path.length} steps in ${formatRunDuration(done.durationMs)}`,
              })
            })
          }}
          onStop={() => {
            setTesting(false)
            stop()
          }}
          menu={[
            [
              {
                id: "tidy",
                label: "Tidy up",
                icon: <WorkflowIcon />,
                onSelect: () => void canvas.layout(),
              },
              {
                id: "library",
                label: isLibraryOpen && !isPhone ? "Hide steps" : "Add a step",
                icon: <PlusIcon />,
                onSelect: () =>
                  isPhone
                    ? canvas.openLibrary()
                    : setLibraryOpen((open) => !open),
              },
            ],
            [
              {
                id: "export",
                label: "Export as JSON",
                icon: <DownloadIcon />,
                onSelect: exportFile,
              },
            ],
          ]}
        />
        <View className="min-h-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            fitView={{
              // A phone shows the trigger at full size, the next step peeking in.
              nodeIds: isPhone ? OPENING_STEPS.slice(0, 1) : OPENING_STEPS,
              minZoom: 0.5,
            }}
            label={`${AUTOMATION_NAME} workflow`}
            className="flex-1"
          >
            {isLibraryOpen && !isPhone && (
              <CanvasPanel position="top-start">
                <CanvasLibrary />
              </CanvasPanel>
            )}
            <CanvasPanel position="top-end">
              <CanvasSearch />
            </CanvasPanel>
            {/* On a phone Test run sits here; the panel lists what to fix. */}
            {!isPhone && (
              <CanvasPanel position="bottom-start">
                <CanvasIssues />
              </CanvasPanel>
            )}
            <CanvasControls />
            <CanvasMinimap />
          </Canvas>
        </View>
      </AppShellMain>
      <AppShellPanel
        id={PANEL}
        label="Step"
        defaultOpen
        defaultWidth={360}
        minWidth={300}
        maxWidth={480}
      >
        <AutomationInspector canvas={canvas} run={run} />
      </AppShellPanel>
    </>
  )
}
