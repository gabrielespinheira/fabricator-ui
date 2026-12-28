"use client"

import * as React from "react"

import { notifyAutomation } from "@/registry/bases/__base__/blocks/automation-01/components/automation-controls"
import { AutomationHeader } from "@/registry/bases/__base__/blocks/automation-01/components/automation-header"
import { automationIcons } from "@/registry/bases/__base__/blocks/automation-01/components/automation-icons"
import { AutomationInspector } from "@/registry/bases/__base__/blocks/automation-01/components/automation-inspector"
import { automationStepsKit } from "@/registry/bases/__base__/blocks/automation-01/components/automation-kit"
import { AutomationSidebar } from "@/registry/bases/__base__/blocks/automation-01/components/automation-sidebar"
import { useAutomationRun } from "@/registry/bases/__base__/blocks/automation-01/hooks/use-automation-run"
import {
  AUTOMATION_EDGES,
  AUTOMATION_NAME,
  AUTOMATION_NODES,
  AUTOMATION_SAMPLE,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-data"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  AppShell,
  AppShellMain,
  AppShellPanel,
  useShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"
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
} from "@/registry/bases/__base__/ui/canvas"
import {
  applyRunEvents,
  formatRunDuration,
} from "@/registry/bases/__base__/ui/canvas-automation"
import { useCanvasInspector } from "@/registry/bases/__base__/ui/canvas-inspector"

// For an operations team that wires its tools together: the workflow is the
// page, edge to edge, with the step you pick beside it. The page holds the
// canvas's controller, so the header, the panel and a test run all work on
// one graph. Its kinds of step are in lib/automation-steps.ts. Toasts report
// runs: mount your Toaster once in the app's layout.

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

export default function AutomationPage() {
  return (
    <AppShell storageKey="automation-01" sidebarWidth="14rem">
      <Automation />
    </AppShell>
  )
}

function Automation() {
  const [workflowId, setWorkflowId] = React.useState("support-triage")
  const [isLibraryOpen, setLibraryOpen] = React.useState(false)
  const [isTesting, setTesting] = React.useState(false)
  const isMobile = useIsMobile()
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
    const file = new Blob(
      [JSON.stringify({ name: AUTOMATION_NAME, ...workflow }, null, 2)],
      { type: "application/json" }
    )
    const link = document.createElement("a")
    link.href = URL.createObjectURL(file)
    link.download = `${workflowId}.json`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <>
      <AutomationSidebar activeId={workflowId} onNavigate={setWorkflowId} />
      <AppShellMain>
        <AutomationHeader
          name={AUTOMATION_NAME}
          issueCount={issueCount}
          run={run}
          onRun={() => {
            setTesting(true)
            start(AUTOMATION_SAMPLE, (done) => {
              setTesting(false)
              notifyAutomation(
                "Test run passed",
                `${AUTOMATION_SAMPLE.title} · ${done.path.length} steps in ${formatRunDuration(done.durationMs)}`
              )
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
                icon: automationIcons.workflow,
                onSelect: () => void canvas.layout(),
              },
              {
                id: "library",
                label: isLibraryOpen ? "Hide steps" : "Add a step",
                icon: automationIcons.add,
                onSelect: () =>
                  isMobile
                    ? canvas.openLibrary()
                    : setLibraryOpen((open) => !open),
              },
            ],
            [
              {
                id: "export",
                label: "Export as JSON",
                icon: automationIcons.download,
                onSelect: exportFile,
              },
            ],
          ]}
        />
        <div className="relative min-h-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            fitView={{
              // A phone shows the trigger at full size, the next step peeking in.
              nodeIds: isMobile ? OPENING_STEPS.slice(0, 1) : OPENING_STEPS,
              minZoom: 0.5,
            }}
            label={`${AUTOMATION_NAME} workflow`}
            className="absolute inset-0"
          >
            {isLibraryOpen && !isMobile && (
              <CanvasPanel position="top-start">
                <CanvasLibrary />
              </CanvasPanel>
            )}
            <CanvasPanel position="top-end">
              <CanvasSearch />
            </CanvasPanel>
            {/* On a phone Test run sits here; the panel lists what to fix. */}
            {!isMobile && (
              <CanvasPanel position="bottom-start">
                <CanvasIssues />
              </CanvasPanel>
            )}
            <CanvasControls />
            <CanvasMinimap />
          </Canvas>
        </div>
      </AppShellMain>
      <AppShellPanel
        id={PANEL}
        label="Step"
        defaultOpen
        defaultWidth={300}
        minWidth={280}
        maxWidth={440}
      >
        <AutomationInspector canvas={canvas} run={run} />
      </AppShellPanel>
    </>
  )
}
