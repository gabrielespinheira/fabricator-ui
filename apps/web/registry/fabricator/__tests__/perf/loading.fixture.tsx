// Every component with a loading state, in the states a wait takes it through.
// A case keeps one tree while its state changes, as a page does. A component
// that gains a loading state gains a case here.
import * as React from "react"
import { createRoot, hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"

import * as Composite from "@/registry/bases/__base__/lib/composite"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"
import { AreaChart } from "@/registry/bases/__base__/ui/area-chart"
import { BarChart } from "@/registry/bases/__base__/ui/bar-chart"
import {
  BottomNav,
  BottomNavAction,
  BottomNavGroup,
} from "@/registry/bases/__base__/ui/bottom-nav"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Canvas } from "@/registry/bases/__base__/ui/canvas"
import { ChainOfThoughtImage } from "@/registry/bases/__base__/ui/chain-of-thought"
import {
  CitationProvider,
  Citations,
} from "@/registry/bases/__base__/ui/citation"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
} from "@/registry/bases/__base__/ui/command"
import { ContextWindow } from "@/registry/bases/__base__/ui/context-window"
import {
  ControlButton,
  ControlColor,
  ControlFile,
  ControlImage,
  ControlNumber,
  Controls,
  ControlSegmented,
  ControlSelect,
  ControlSlider,
  ControlSwitch,
  ControlText,
  ControlTextarea,
  ControlValue,
} from "@/registry/bases/__base__/ui/controls"
import { DonutChart } from "@/registry/bases/__base__/ui/donut-chart"
import {
  FileUpload,
  FileUploadArea,
  FileUploadField,
  useFileUpload,
} from "@/registry/bases/__base__/ui/file-upload"
import { HeatCalendar } from "@/registry/bases/__base__/ui/heat-calendar"
import {
  ImageGeneration,
  ImageGenerationMedia,
  ImageGenerationStatus,
} from "@/registry/bases/__base__/ui/image-generation"
import { InstrumentDial } from "@/registry/bases/__base__/ui/instrument-dial"
import { Kanban } from "@/registry/bases/__base__/ui/kanban"
import { Markdown } from "@/registry/bases/__base__/ui/markdown"
import { MessageText } from "@/registry/bases/__base__/ui/message"
import { MessageScrollerHistory } from "@/registry/bases/__base__/ui/message-scroller"
import { PieChart } from "@/registry/bases/__base__/ui/pie-chart"
import { RadialChart } from "@/registry/bases/__base__/ui/radial-chart"
import { ResourceTimeline } from "@/registry/bases/__base__/ui/resource-timeline"
import {
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarProvider,
} from "@/registry/bases/__base__/ui/sidebar"
import { StatusBar } from "@/registry/bases/__base__/ui/status-bar"
import {
  TabStrip,
  TabStripList,
  TabStripTab,
} from "@/registry/bases/__base__/ui/tab-strip"
import { TestResults } from "@/registry/bases/__base__/ui/test-results"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadHistory,
  ThreadMessages,
  ThreadViewport,
} from "@/registry/bases/__base__/ui/thread"
import { TodoList } from "@/registry/bases/__base__/ui/todo-list"
import { ToolApproval } from "@/registry/bases/__base__/ui/tool-approval"
import {
  ToolCall,
  ToolCallOutput,
} from "@/registry/bases/__base__/ui/tool-call"

type States = Record<string, React.ReactNode>
type Case = {
  /** The room it is given. Without it, it takes its content's width. */
  width?: number
  /** Parts that keep their own place too, not just the case as a whole. */
  parts?: string
  /** Its parts change shape on purpose: only where they start counts. */
  onlyStarts?: boolean
  states: States
}

/** A wait in the middle of a control's life. */
const waits = (render: (isWaiting: boolean) => React.ReactNode): States => ({
  before: render(false),
  waiting: render(true),
  after: render(false),
})

/** The wait for the first data. */
const arrives = (render: (isWaiting: boolean) => React.ReactNode): States => ({
  waiting: render(true),
  arrived: render(false),
})

const noop = () => {}

function Icon(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <circle cx="12" cy="12" r="9" />
    </svg>
  )
}

// MARK: Controls

const VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const
const SIZES = ["xs", "sm", "default", "lg"] as const
const ICON_SIZES = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const

const VALUES = {
  text: "winter",
  notes: "Two\nlines",
  number: 3,
  slider: 40,
  color: "#0f766e",
  align: "Left",
  on: true,
  plan: "Pro",
  image: null,
  file: null,
  views: 10,
}

const tabs: States = Object.fromEntries(
  [undefined, "loading", "error"].map((status) => [
    status ?? "ready",
    <TabStrip key="tabs" value="a" onValueChange={noop} onClose={noop}>
      <TabStripList aria-label="Files">
        <TabStripTab value="a" status={status as "loading" | undefined}>
          README.md
        </TabStripTab>
        <TabStripTab value="b" icon={<Icon />} status={status as never}>
          Docs
        </TabStripTab>
        <TabStripTab value="c">Notes</TabStripTab>
      </TabStripList>
    </TabStrip>,
  ])
)

const controls: Record<string, Case> = {
  Button: {
    parts: "[data-slot=button]",
    states: waits((loading) => (
      <div className="flex flex-col gap-2">
        {SIZES.map((size) => (
          <div key={size} className="flex gap-2">
            {VARIANTS.map((variant) => (
              <Button
                key={variant}
                size={size}
                variant={variant}
                loading={loading}
              >
                Save changes
              </Button>
            ))}
          </div>
        ))}
        <div className="flex gap-2">
          <Button loading={loading}>
            <Icon data-icon="inline-start" />
            Invite people
          </Button>
          <Button variant="outline" loading={loading}>
            Continue
            <Icon data-icon="inline-end" />
          </Button>
          <Button className="w-28" loading={loading}>
            A label on two lines
          </Button>
          <Button
            nativeButton={false}
            render={<a href="#docs">Read the docs</a>}
            loading={loading}
          />
          {ICON_SIZES.map((size) => (
            <Button key={size} size={size} aria-label="Sync" loading={loading}>
              <Icon />
            </Button>
          ))}
        </div>
      </div>
    )),
  },
  "Composite Button": {
    parts: "[data-slot=button]",
    states: waits((loading) => (
      <Composite.Group selection="single" defaultValue="list">
        <Composite.Surface direction="row" gap={2}>
          <Composite.Button itemId="list" loading={loading}>
            <Composite.Icon icon={Icon} />
            List
          </Composite.Button>
          <Composite.Button itemId="board" size="sm" loading={loading}>
            Board
          </Composite.Button>
          <Composite.Button className="w-28" loading={loading}>
            A label on two lines
          </Composite.Button>
          <Composite.Button href="#docs" disabled loading={loading}>
            Read the docs
          </Composite.Button>
          <Composite.Button size="icon" aria-label="Sync" loading={loading}>
            <Composite.Icon icon={Icon} />
          </Composite.Button>
        </Composite.Surface>
      </Composite.Group>
    )),
  },
  "Bottom Nav action": {
    width: 390,
    parts: "[data-slot^=bottom-nav-action]",
    states: waits((isPending) => (
      <BottomNav aria-label="Actions" style={{ position: "static" }}>
        <BottomNavGroup>
          <BottomNavAction label="Publish" showLabel pending={isPending} />
        </BottomNavGroup>
        <BottomNavGroup>
          <BottomNavAction icon={<Icon />} label="Share" />
        </BottomNavGroup>
      </BottomNav>
    )),
  },
  "Controls button": {
    width: 280,
    states: waits((isPending) => (
      <Controls defaultValues={{}}>
        <ControlButton pending={isPending}>Randomize</ControlButton>
      </Controls>
    )),
  },
  Controls: {
    width: 320,
    parts: "[data-slot=control]",
    states: arrives((loading) => (
      <Controls
        values={loading ? {} : VALUES}
        onValuesChange={noop}
        loading={loading}
      >
        <ControlText name="text" label="Text" />
        <ControlTextarea name="notes" label="Notes" />
        <ControlNumber name="number" label="Number" />
        <ControlSlider name="slider" label="Slider" min={0} max={100} />
        <ControlColor name="color" label="Color" />
        <ControlSegmented
          name="align"
          label="Align"
          options={["Left", "Center"]}
        />
        <ControlSwitch name="on" label="On" />
        <ControlSelect name="plan" label="Plan" options={["Free", "Pro"]} />
        <ControlImage name="image" label="Image" />
        <ControlFile name="file" label="File" />
        <ControlValue name="views" label="Views" />
      </Controls>
    )),
  },
  Command: {
    width: 480,
    parts: "[data-slot=command-input]",
    states: arrives((loading) => (
      <Command loading={loading} shouldFilter={false}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandLoading />
          {!loading && (
            <CommandGroup>
              {["Invoices", "Members", "Reports"].map((page) => (
                <CommandItem key={page}>
                  <Icon />
                  {page}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    )),
  },
  "Tab Strip": {
    width: 520,
    parts: "[data-slot=tab-strip-tab]",
    states: tabs,
  },
  // In a tight tab without an icon, the title's end makes way for the status.
  "Tab Strip titles": {
    width: 520,
    parts: "[data-slot=tab-strip-title]",
    onlyStarts: true,
    states: tabs,
  },
}

// MARK: Charts

const SHARE = [
  { name: "web", value: 420 },
  { name: "ios", value: 210 },
  { name: "android", value: 160 },
]
const SHARE_CONFIG = {
  web: { label: "Web" },
  ios: { label: "iOS" },
  android: { label: "Android" },
}
const VISITS_CONFIG = {
  value: { label: "Visits" },
  other: { label: "Other visits" },
}
const DAYS = Array.from({ length: 30 }, (_, index) => ({
  date: `2026-11-${String(index + 1).padStart(2, "0")}`,
  status: index === 12 ? "down" : "up",
  value: (index * 7) % 11,
  other: (index * 5) % 7,
}))
const STATUSES = {
  up: { label: "Operational", color: "success" },
  down: { label: "Outage", color: "destructive" },
} as const

const share = (loading: boolean) => ({
  label: "Share",
  data: loading ? [] : SHARE,
  config: SHARE_CONFIG,
  loading,
})
const visits = (loading: boolean) => ({
  label: "Visits",
  data: loading ? [] : DAYS,
  index: "date" as const,
  config: VISITS_CONFIG,
  loading,
})
const parts = "[data-slot=chart-legend], [data-slot=donut-chart-list] > *"

const charts: Record<string, Case> = {
  "Area Chart": {
    width: 560,
    parts,
    states: arrives((loading) => <AreaChart {...visits(loading)} />),
  },
  "Bar Chart": {
    width: 560,
    parts,
    states: arrives((loading) => <BarChart {...visits(loading)} />),
  },
  "Pie Chart": {
    width: 420,
    parts,
    states: arrives((loading) => <PieChart {...share(loading)} />),
  },
  "Donut Chart with a list": {
    width: 560,
    parts,
    states: arrives((loading) => <DonutChart list {...share(loading)} />),
  },
  "Radial Chart": {
    width: 420,
    parts,
    states: arrives((loading) => <RadialChart max={500} {...share(loading)} />),
  },
  "Instrument Dial": {
    width: 560,
    states: arrives((loading) => (
      <InstrumentDial max={500} {...share(loading)} />
    )),
  },
  "Status Bar": {
    width: 420,
    states: arrives((loading) => (
      <StatusBar
        label="API"
        data={loading ? [] : DAYS}
        index="date"
        statuses={STATUSES}
        loading={loading}
      />
    )),
  },
  "Heat Calendar": {
    width: 420,
    states: arrives((loading) => (
      <HeatCalendar
        label="Activity"
        data={loading ? [] : DAYS}
        loading={loading}
      />
    )),
  },
}

// MARK: Work

const CARDS = [
  { id: "a", title: "Gift notes", column: "todo" },
  { id: "b", title: "Size guide", column: "todo" },
]
const VANS = Array.from({ length: 12 }, (_, index) => ({
  id: `van-${index}`,
  title: `Van ${index}`,
}))
const SUITE = "Authentication"
const passed = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: `Case ${index}`,
    status: "passed" as const,
  }))

const timeline = (defaultView: "day" | "week"): Case => ({
  width: 900,
  parts:
    "[data-slot=resource-timeline-skeleton] > *, [data-slot=resource-timeline-resource]",
  onlyStarts: true,
  states: arrives((isWaiting) => (
    <ResourceTimeline
      className="h-96 w-full"
      resourceLabel="Van"
      defaultView={defaultView}
      defaultDate={new Date("2026-06-15T10:00:00Z")}
      resources={isWaiting ? undefined : VANS}
      defaultEvents={isWaiting ? undefined : []}
    />
  )),
})

const work: Record<string, Case> = {
  Kanban: {
    width: 720,
    parts: "[data-slot=kanban-column], [data-slot=kanban-column-header] button",
    states: waits((isLoading) => (
      <Kanban
        columns={[
          { id: "todo", name: "To do" },
          { id: "done", name: "Done" },
        ]}
        properties={[]}
        getColumnId={(card: (typeof CARDS)[number]) => card.column}
        pages={
          new Map([
            ["todo", { items: CARDS, nextCursor: "2", total: 9, isLoading }],
            ["done", { items: [], nextCursor: null, total: 0 }],
          ])
        }
        hasHeaderAdd
        paging="button"
        onAddCard={noop}
      />
    )),
  },
  "Resource Timeline, a day": timeline("day"),
  "Resource Timeline, a week": timeline("week"),
  "Canvas node": {
    width: 640,
    parts: "[data-slot=canvas-node]",
    states: Object.fromEntries(
      (["idle", "running", "success"] as const).map((status) => [
        status,
        <Canvas
          key="canvas"
          mode="static"
          className="h-64 w-full"
          label="Flow"
          fitView={false}
          nodes={[
            {
              id: "a",
              position: { x: 40, y: 40 },
              data: { title: "Send a message to them now" },
              status,
            },
          ]}
        />,
      ])
    ),
  },
  "Test Results": {
    width: 560,
    states: {
      running: (
        <TestResults
          suites={[
            {
              name: SUITE,
              tests: [
                ...passed(4),
                { name: "Expired token", status: "running" },
              ],
            },
          ]}
          status="running"
          currentTest="Expired token"
          collapseOnComplete={false}
        />
      ),
      passed: (
        <TestResults
          suites={[{ name: SUITE, tests: passed(5) }]}
          status="complete"
          duration={3250}
          collapseOnComplete={false}
        />
      ),
    },
  },
  "Sidebar rows": {
    width: 256,
    parts: "[data-slot=sidebar-menu-item]",
    states: arrives((isWaiting) => (
      <SidebarProvider>
        <SidebarMenu>
          {[0, 1, 2].map((index) => (
            <SidebarMenuItem key={index}>
              {isWaiting ? (
                <SidebarMenuSkeleton showIcon />
              ) : (
                <SidebarMenuButton>
                  <Icon />
                  <span>Reports</span>
                </SidebarMenuButton>
              )}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarProvider>
    )),
  },
}

// MARK: Files

const toPicture = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`)}`
const PICTURE = toPicture(800, 450)
// Never answers, so it stays the image that is still on its way.
const PENDING_PICTURE = "/pending.png"

type Run = {
  onProgress: (value: number) => void
  resolve: (value: unknown) => void
}

const FILES = [
  new File(["x".repeat(4096)], "release-notes.pdf", {
    type: "application/pdf",
  }),
]

function AddOnMount() {
  const { addFiles } = useFileUpload()
  React.useEffect(() => {
    const timer = setTimeout(() => addFiles(FILES), 0)
    return () => clearTimeout(timer)
    // Once: the state it is given moves the upload on from here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

/** One upload, taken as far as the state says. */
function Upload({
  progress,
  children,
}: {
  progress: number | "done"
  children: React.ReactNode
}) {
  const runs = React.useRef<Run[]>([])
  React.useEffect(() => {
    for (const run of runs.current) {
      if (progress === "done") run.resolve(undefined)
      else run.onProgress(progress)
    }
  }, [progress])
  return (
    <FileUpload
      onUpload={(_file, { onProgress }) =>
        new Promise((resolve) => {
          runs.current.push({ onProgress, resolve })
        })
      }
    >
      <AddOnMount />
      {children}
    </FileUpload>
  )
}

const uploads = (children: React.ReactNode): States =>
  Object.fromEntries(
    ([0, 5, 42, 100, "done"] as const).map((progress) => [
      typeof progress === "number" ? `${progress}%` : progress,
      <Upload key="upload" progress={progress}>
        {children}
      </Upload>,
    ])
  )

const files: Record<string, Case> = {
  "File Upload area": { width: 420, states: uploads(<FileUploadArea />) },
  "File Upload field": { width: 420, states: uploads(<FileUploadField />) },
  "Markdown image": {
    width: 420,
    states: arrives((isWaiting) => (
      <Markdown>{`Before\n\n![A chart](${isWaiting ? PENDING_PICTURE : PICTURE})\n\nAfter`}</Markdown>
    )),
  },
  // The frame an app asks for holds while the photo loads, and without it.
  "Composite Image": {
    width: 420,
    parts: "[data-slot=composite-image]",
    states: Object.fromEntries(
      Object.entries({
        waiting: PENDING_PICTURE,
        arrived: PICTURE,
        failed: "data:,",
      }).map(([state, src]) => [
        state,
        <Composite.Surface key="photos" gap={2} padding={2} level={2}>
          <Composite.Image src={src} alt="A chart" ratio={2} fallback="None" />
          <Composite.Surface direction="row" gap={2}>
            <Composite.Image
              src={src}
              alt="A chart"
              width={40}
              height={40}
              shape="pill"
              fallback="AC"
            />
            <Composite.Text>Ada Costa</Composite.Text>
          </Composite.Surface>
        </Composite.Surface>,
      ])
    ),
  },
  "Chain of Thought image": {
    width: 420,
    states: {
      waiting: <ChainOfThoughtImage src={PENDING_PICTURE} alt="A chart" />,
      wide: <ChainOfThoughtImage src={PICTURE} alt="A chart" />,
      tall: <ChainOfThoughtImage src={toPicture(450, 800)} alt="A chart" />,
    },
  },
}

// MARK: Assistant

const SOURCES = [1, 2, 3].map((index) => ({
  id: `source-${index}`,
  title: `Source ${index}`,
  url: `https://example.com/${index}`,
}))
const CATEGORIES = [
  { id: "system", label: "System prompt", tokens: 3100 },
  { id: "tools", label: "Tools", tokens: 9600 },
  { id: "files", label: "Files", tokens: 58000 },
  { id: "conversation", label: "Conversation", tokens: 60000 },
]
const BRANCH = { index: 0, count: 1 }

const contextWindow = {
  model: "claude-opus-5-5",
  limit: 200000,
  onClear: noop,
  onCompact: noop,
}

function Conversation({
  isRunning = false,
  history,
}: {
  isRunning?: boolean
  history?: Partial<Parameters<typeof Thread>[0]["controller"]["history"]>
}) {
  const status = isRunning ? "running" : "success"
  return (
    <Thread
      style={{ height: 420 }}
      controller={
        {
          messages: [
            {
              id: "question",
              role: "user",
              status: "sent",
              text: "Which plan includes SSO?",
              parentId: null,
              branch: BRANCH,
            },
            {
              id: "answer",
              role: "assistant",
              parentId: "question",
              branch: BRANCH,
              run: {
                status,
                startedAt: 0,
                endedAt: isRunning ? undefined : 4000,
                steps: [
                  {
                    id: "text",
                    type: "message",
                    text: "SSO comes with the Business plan.",
                    status,
                  },
                ],
              },
            },
          ],
          status: isRunning ? "streaming" : "ready",
          history,
          loadEarlier: noop,
          send: noop,
          retry: noop,
          feedback: noop,
        } as unknown as Parameters<typeof Thread>[0]["controller"]
      }
    >
      <ThreadViewport history={<ThreadHistory autoLoad={false} />}>
        <ThreadMessages />
      </ThreadViewport>
    </Thread>
  )
}

const APPROVAL_PARTS =
  "[data-slot=tool-approval-header] > *, [data-slot=tool-approval-actions] button"
const approves = (
  props: Partial<React.ComponentProps<typeof ToolApproval>>
): States =>
  Object.fromEntries(
    (["pending", "approving"] as const).map((status) => [
      status,
      <ToolApproval
        key="approval"
        status={status}
        tool="web.fetch"
        onApprove={noop}
        onDeny={noop}
        {...props}
      />,
    ])
  )

const assistant: Record<string, Case> = {
  "Thread, a reply ends": {
    width: 560,
    parts: "[data-slot=message-scroller-item]",
    states: {
      streaming: <Conversation isRunning />,
      ended: <Conversation />,
    },
  },
  "Thread, earlier messages": {
    width: 560,
    parts: "[data-slot=message-scroller-item]",
    states: {
      idle: <Conversation history={{ hasEarlier: true, loading: false }} />,
      loading: <Conversation history={{ hasEarlier: true, loading: true }} />,
      failed: (
        <Conversation
          history={{ hasEarlier: true, loading: false, error: new Error() }}
        />
      ),
    },
  },
  "Message Scroller history": {
    width: 480,
    parts: "[data-slot=button]",
    states: waits((loading) => (
      <MessageScrollerHistory
        hasMore
        loading={loading}
        autoLoad={false}
        onLoad={noop}
      />
    )),
  },
  "Tool Approval": {
    width: 560,
    parts: APPROVAL_PARTS,
    states: approves({
      placement: "composer",
      scopes: [{ id: "chat", label: "In this chat" }],
      onAlwaysAllow: noop,
    }),
  },
  // Its badge is the shorter one here.
  "Tool Approval, a risk": {
    width: 560,
    parts: APPROVAL_PARTS,
    states: approves({ risk: "high", riskLabel: "Risky" }),
  },
  "Tool Call output": {
    width: 560,
    states: Object.fromEntries(
      ["", "$ bun test"].map((output) => [
        output ? "first line" : "waiting",
        <ToolCall
          key="call"
          status="running"
          title="Running the tests"
          kind="terminal"
        >
          <ToolCallOutput output={output} />
        </ToolCall>,
      ])
    ),
  },
  "Todo List": {
    width: 420,
    states: arrives((planning) => (
      <TodoList
        planning={planning}
        items={
          planning
            ? []
            : ["Read", "Write", "Check"].map((content) => ({
                content,
                status: "pending" as const,
              }))
        }
      />
    )),
  },
  Citations: {
    width: 480,
    states: arrives((loading) => (
      <CitationProvider sources={loading ? [] : SOURCES} loading={loading}>
        <Citations />
      </CitationProvider>
    )),
  },
  "Context Window": {
    width: 320,
    states: arrives((loading) => (
      <ContextWindow
        {...contextWindow}
        categories={loading ? [] : CATEGORIES}
        loading={loading}
      />
    )),
  },
  "Context Window, compacting": {
    width: 320,
    states: waits((compacting) => (
      <ContextWindow
        {...contextWindow}
        categories={CATEGORIES}
        compacting={compacting}
        onCancelCompact={noop}
      />
    )),
  },
  "Image Generation": {
    width: 320,
    states: {
      queued: (
        <ImageGeneration status="queued" prompt="A lighthouse at dusk">
          <ImageGenerationMedia />
          <ImageGenerationStatus position={2} onCancel={noop} />
        </ImageGeneration>
      ),
      generating: (
        <ImageGeneration
          status="generating"
          prompt="A lighthouse at dusk"
          progress={0.4}
        >
          <ImageGenerationMedia />
          <ImageGenerationStatus onCancel={noop} />
        </ImageGeneration>
      ),
      complete: (
        <ImageGeneration status="complete" prompt="A lighthouse at dusk">
          <ImageGenerationMedia src={PICTURE} />
          <ImageGenerationStatus duration={14000} onCancel={noop} />
        </ImageGeneration>
      ),
    },
  },
}

// MARK: Page

const cases: Record<string, Case> = {
  ...controls,
  ...charts,
  ...work,
  ...files,
  ...assistant,
}

// MARK: First drawing

// The first state anyone sees is the server's drawing, before the page runs.
// Every case above is measured there too. These have no wait of their own, but
// something they only know once they run: which rows match, whether a text
// folds, where the composer goes.

const PLANS = [{ id: "free" }, { id: "pro" }, { id: "business" }]
const LOG = Array.from({ length: 30 }, (_, line) => `Step ${line} done`)

const drawings: Record<string, Case> = {
  "A menu with rows": {
    width: 320,
    parts: "[data-slot=command-item]",
    states: {
      drawn: (
        <Command>
          <CommandInput />
          <CommandList>
            <CommandEmpty />
            <CommandGroup heading="Plans">
              {PLANS.map(({ id }) => (
                <CommandItem key={id}>{id}</CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      ),
    },
  },
  "A menu without rows": {
    width: 320,
    parts: "[data-slot=command-empty]",
    states: {
      drawn: (
        <Command>
          <CommandInput />
          <CommandList>
            <CommandEmpty>Start typing to search</CommandEmpty>
          </CommandList>
        </Command>
      ),
    },
  },
  "A pasted log": {
    width: 480,
    states: { drawn: <MessageText>{LOG.join("\n")}</MessageText> },
  },
  "A thread that greets": {
    width: 480,
    parts: "[data-slot=thread-composer]",
    states: { drawn: <Greeting placement="center" /> },
  },
  "A thread that greets at the bottom": {
    width: 480,
    parts: "[data-slot=thread-composer]",
    states: { drawn: <Greeting placement="bottom" /> },
  },
}

function Greeting({ placement }: { placement: "center" | "bottom" }) {
  return (
    <Thread
      style={{ height: 420 }}
      controller={
        { messages: [], status: "ready", send: noop } as unknown as Parameters<
          typeof Thread
        >[0]["controller"]
      }
    >
      <ThreadViewport>
        <ThreadEmpty placement={placement} />
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer />
    </Thread>
  )
}

/** A case's boxes as the server drew it, and once the page runs. */
async function draw(name: string, isNarrow: boolean) {
  const item = cases[name] ?? drawings[name]
  const page = (
    <Stage width={isNarrow ? NARROW : item.width}>
      {Object.values(item.states)[0]}
    </Stage>
  )
  const container = document.createElement("div")
  document.body.append(container)
  container.innerHTML = renderToString(page)
  // What waits out of sight for its place, such as a canvas node or a thread
  // that opens at its end, hasn't been seen anywhere yet.
  const drawn = readBoxes(item, true)
  const running = hydrateRoot(container, page)
  const runs = await settle(item)
  running.unmount()
  container.remove()
  return { "the server's drawing": drawn, "what runs": runs }
}

// MARK: Streaming

// A page arrives with a section whose data is still on its way. If a context
// around it changes meanwhile, React drops the HTML the server sent and shows
// the section's fallback: content the reader already had turns back into its
// loading state. So what frames a page starts up without changing one.

const RestlessContext = React.createContext(0)

/** What the check has to notice: a value that changes once mounted. */
function Restless({ children }: { children: React.ReactNode }) {
  const [value, setValue] = React.useState(0)
  React.useLayoutEffect(() => setValue(1), [])
  return <RestlessContext value={value}>{children}</RestlessContext>
}

const RESTLESS = "A restless provider"

const frames: Record<string, (page: React.ReactNode) => React.ReactNode> = {
  [RESTLESS]: (page) => <Restless>{page}</Restless>,
  "App Shell": (page) => (
    <AppShell>
      <AppShellMain>
        <AppShellHeader />
        <AppShellContent>{page}</AppShellContent>
      </AppShellMain>
    </AppShell>
  ),
  "An App Shell panel": (page) => (
    <AppShell>
      <AppShellMain>
        <AppShellContent>A page</AppShellContent>
      </AppShellMain>
      <AppShellPanel id="details" label="Details" defaultOpen>
        {page}
      </AppShellPanel>
    </AppShell>
  ),
  Sidebar: (page) => (
    <SidebarProvider>
      <SidebarInset>{page}</SidebarInset>
    </SidebarProvider>
  ),
  // Tabs without a choice of the app's pick their first as they start.
  "Composite tabs": (page) => (
    <Composite.CompositeProvider>
      <Composite.Group selection="tabs">
        <Composite.Surface role="tablist" aria-label="Views" direction="row">
          <Composite.Button itemId="one">One</Composite.Button>
          <Composite.Button itemId="two">Two</Composite.Button>
        </Composite.Surface>
        <Composite.Surface role="tabpanel" itemId="one" level={1}>
          {page}
        </Composite.Surface>
      </Composite.Group>
    </Composite.CompositeProvider>
  ),
  "Composite Traits": (page) => (
    <Composite.ContextMenu actions={[{ label: "Copy", onPress: noop }]}>
      <Composite.Scroll>
        <Composite.Motion enter="slide" effect="rise">
          <Composite.Resize min={100} max={400} defaultValue={300}>
            <Composite.Drag label="Card">
              <Composite.Surface level={2}>{page}</Composite.Surface>
            </Composite.Drag>
          </Composite.Resize>
        </Composite.Motion>
      </Composite.Scroll>
    </Composite.ContextMenu>
  ),
}

const pending = new Promise<string>(noop)

function Section({ data }: { data: Promise<string> | null }) {
  return <p data-section="">{data ? React.use(data) : "Sent by the server"}</p>
}

function getFramedPage(name: string, data: Promise<string> | null) {
  return frames[name](
    <section>
      <React.Suspense fallback={<p>Loading</p>}>
        <Section data={data} />
      </React.Suspense>
    </section>
  )
}

/** Whether the section is still what the server sent once its frame is up. */
async function streamsInto(name: string) {
  const container = document.createElement("div")
  document.body.append(container)
  container.innerHTML = renderToString(getFramedPage(name, null))
  const frame = hydrateRoot(container, getFramedPage(name, pending))
  await wait(250)
  const isKept = container.querySelector("[data-section]") !== null
  frame.unmount()
  container.remove()
  return isKept
}

// The room a card has on a phone. A label that changes beside a title can take
// a line from it here, and nowhere wider.
const NARROW = 280

type Current = { name: string; state: string; width?: number }

let setCurrent: (current: Current | null) => void = noop

function Page() {
  const [current, set] = React.useState<Current | null>(null)
  setCurrent = set
  if (!current) return null
  const { width, states } = cases[current.name]
  return (
    <Stage key={current.name} width={current.width ?? width}>
      {states[current.state]}
    </Stage>
  )
}

/** A case with something beside it and under it, which it could push. */
function Stage({
  width,
  children,
}: {
  width: number | undefined
  children: React.ReactNode
}) {
  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: "flex", alignItems: "flex-start" }}>
        <div
          data-case=""
          style={{ width: width ?? "max-content", flexShrink: 0 }}
        >
          {children}
        </div>
        <button type="button" data-beside="">
          Cancel
        </button>
      </div>
      <p data-below="">What comes next</p>
    </div>
  )
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function getBox(element: Element) {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x, y, width, height }
}

/** What may not move: the case, what stands beside and under it, its parts. */
function readBoxes({ parts, onlyStarts }: Case, onlySeen = false) {
  const [itself, beside, below] = ["case", "beside", "below"].map((name) =>
    document.querySelector(`[data-${name}]`)
  )
  if (!itself || !beside || !below) return null
  const found = parts
    ? [...document.querySelectorAll(`[data-case] :is(${parts})`)]
    : []
  const { x, y } = getBox(below)
  const boxes: Record<string, Partial<ReturnType<typeof getBox>>> = {
    itself: getBox(itself),
    "what stands beside it": getBox(beside),
    "what comes under it": { x, y },
  }
  // By place, so a stand-in is measured against what arrives there.
  found.forEach((element, index) => {
    if (onlySeen && !element.checkVisibility({ visibilityProperty: true }))
      return
    const box = getBox(element)
    boxes[`part ${index + 1}`] = onlyStarts ? { x: box.x, y: box.y } : box
  })
  return { boxes, isMissingParts: Boolean(parts) && found.length === 0 }
}

/** The boxes once two looks in a row agree, for what measures itself first. */
async function settle(item: Case) {
  let last = ""
  for (let look = 1; look <= 50; look += 1) {
    await wait(40)
    const read = readBoxes(item)
    const text = JSON.stringify(read)
    if (read && text === last && (!read.isMissingParts || look === 50))
      return read
    last = text
  }
  throw new Error("The case never settles")
}

Object.assign(window.__perf, {
  names: Object.keys(cases),
  drawings: [...Object.keys(cases), ...Object.keys(drawings)],
  isWide: (name: string) =>
    ((cases[name] ?? drawings[name]).width ?? 0) > NARROW,
  draw,
  frames: Object.keys(frames),
  streamsInto,
  /** The boxes of a case in each of its states, in order. */
  read: async (name: string, isNarrow: boolean) => {
    const item = cases[name]
    const seen: Record<string, Awaited<ReturnType<typeof settle>>> = {}
    for (const state of Object.keys(item.states)) {
      setCurrent({ name, state, width: isNarrow ? NARROW : undefined })
      seen[state] = await settle(item)
    }
    setCurrent(null)
    return seen
  },
})

const root = document.getElementById("root")
if (!root) throw new Error("The fixture page has no #root")
createRoot(root).render(<Page />)
