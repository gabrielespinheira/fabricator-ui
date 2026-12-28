// The automation kit apart from any screen: what a step is, the steps every
// builder needs, which way a flow runs, and what a run's events do to the
// graph. The web and React Native kits give it their own icons and cards.

import { createStepDrawing } from "./canvas-automation-svg"
import { type CanvasGraph } from "./canvas-history"
import {
  type CanvasField,
  type CanvasKit,
  type CanvasNodeDefinition,
  type CanvasPort,
  defineCanvasKit,
} from "./canvas-kit-model"
import { type CanvasLabels } from "./canvas-labels"
import { layoutFlow } from "./canvas-layout-flow"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasEdgeState,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasNodeResult,
  type CanvasNodeStatus,
  createCanvasId,
} from "./canvas-model"

// MARK: A step

/** What a flow hands from step to step; a resource's port takes something else. */
const FLOW = "flow"

/** A way out of a step, such as a condition's Yes. */
type CanvasStepBranch = { id: string; label: string }

/** What a step takes from beside the flow, such as an agent's model. */
type CanvasStepPort = {
  id: string
  label: string
  /** Most of these it takes. */
  max?: number
}

/**
 * A kind of step: its look in the library, its rows in the inspector and how
 * it joins the flow. The kit adds its ports and its card.
 */
type CanvasStep<TData extends CanvasData = CanvasData> = Omit<
  CanvasNodeDefinition<TData>,
  "ports" | "anchors" | "outline" | "inset" | "container" | "isCollapsible"
> & {
  /** Starts a run: nothing goes into it. */
  isStart?: boolean
  /** Ends one: nothing comes out of it. */
  isEnd?: boolean
  /** Its ways out, in place of the one a step has. */
  branches?:
    | readonly CanvasStepBranch[]
    | { from(data: TData): readonly CanvasStepBranch[] }["from"]
  /** What it takes from beside the flow, each on a port of its own. */
  uses?: readonly CanvasStepPort[]
  /** It isn't in the flow: it plugs into the port of this name on another. */
  provides?: string
}

/** The way a flow runs. */
type CanvasFlowDirection = "right" | "down"

/** A kind of step, its fields and branches checked against its own data. */
function defineCanvasStep<TData extends CanvasData>(
  step: CanvasStep<TData>
): CanvasStep {
  // Held in one list with every other; each is only given its own data.
  return step as unknown as CanvasStep
}

const SIDES = {
  right: { into: "left", out: "right", uses: "bottom", provides: "top" },
  down: { into: "top", out: "bottom", uses: "right", provides: "left" },
} as const

function getStepBranches(
  { branches }: CanvasStep,
  data: CanvasData
): readonly CanvasStepBranch[] | undefined {
  return typeof branches === "function" ? branches(data) : branches
}

function getStepPorts(
  step: CanvasStep,
  data: CanvasData,
  direction: CanvasFlowDirection
): CanvasPort[] {
  const sides = SIDES[direction]
  if (step.provides)
    return [
      {
        id: step.provides,
        kind: "source",
        side: sides.provides,
        produces: step.provides,
      },
    ]
  const branches = getStepBranches(step, data)
  const outputs = branches
    ? branches.map(({ id, label }): CanvasPort => ({
        id,
        label,
        kind: "source",
        side: sides.out,
        produces: FLOW,
        max: 1,
      }))
    : [{ kind: "source", side: sides.out, produces: FLOW } satisfies CanvasPort]
  return [
    // The first of its kind is where a line that names no port goes.
    ...(step.isStart
      ? []
      : [
          {
            kind: "target",
            side: sides.into,
            accepts: [FLOW],
          } satisfies CanvasPort,
        ]),
    ...(step.isEnd ? [] : outputs),
    ...(step.uses ?? []).map(({ id, label, max }): CanvasPort => ({
      id,
      label,
      max,
      kind: "target",
      side: sides.uses,
      accepts: [id],
    })),
  ]
}

/** What a card draws beside its words, read back from the ports of its kind. */
type CanvasStepLayout = {
  direction: CanvasFlowDirection
  /** The one way in and the one way out, drawn on the card's edges. */
  ends: readonly CanvasPort[]
  branches: readonly CanvasPort[]
  uses: readonly CanvasPort[]
}

function getStepLayout(ports: readonly CanvasPort[]): CanvasStepLayout {
  const isVertical = ports.some(
    ({ kind, side, id }) =>
      (kind === "source" && side === "bottom") ||
      (kind === "target" && side === "top" && id === undefined)
  )
  const isNamed = ({ id, label }: CanvasPort) =>
    id !== undefined && label !== undefined
  return {
    direction: isVertical ? "down" : "right",
    ends: ports.filter((port) => !isNamed(port)),
    branches: ports.filter((port) => isNamed(port) && port.kind === "source"),
    uses: ports.filter((port) => isNamed(port) && port.kind === "target"),
  }
}

// MARK: The steps every builder needs

const AUTOMATION_STEPS = [
  "webhook",
  "schedule",
  "agent",
  "branch",
  "wait",
  "approval",
  "request",
  "email",
] as const

type AutomationStep = (typeof AUTOMATION_STEPS)[number]

const EVERY = ["hour", "day", "weekday", "week"] as const
const MODELS = ["auto", "fast", "thorough"] as const
const UNITS = ["minutes", "hours", "days"] as const
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const

type AutomationLabels = {
  groups: Record<"start" | "ai" | "logic" | "actions", string>
  step: Record<AutomationStep, string>
  about: Record<AutomationStep, string>
  name: string
  every: string
  intervals: Record<(typeof EVERY)[number], string>
  at: string
  instructions: string
  instructionsPlaceholder: string
  model: string
  models: Record<(typeof MODELS)[number], string>
  branches: string
  branch: string
  yes: string
  no: string
  waitFor: string
  unit: string
  units: Record<(typeof UNITS)[number], string>
  approver: string
  method: string
  url: string
  to: string
  subject: string
  message: string
  tidyUp: string
  emptyTitle: string
  emptyDescription: string
  /** "Every weekday at 09:00" */
  schedule: (values: { every: string; at: string }) => string
  /** "Continues after 2 days" */
  waits: (values: { amount: number; unit: string }) => string
  /** What a step says until it's set up. */
  missing: Record<"instructions" | "approver" | "url" | "to", string>
}

const AUTOMATION_LABELS: AutomationLabels = {
  groups: { start: "Start", ai: "AI", logic: "Logic", actions: "Actions" },
  step: {
    webhook: "Webhook",
    schedule: "Schedule",
    agent: "Agent step",
    branch: "Branch",
    wait: "Wait",
    approval: "Ask for approval",
    request: "Call an API",
    email: "Send an email",
  },
  about: {
    webhook: "When another app calls a link",
    schedule: "At a time you choose",
    agent: "Does what you describe",
    branch: "Goes one way or another",
    wait: "Pauses for a while",
    approval: "Pauses until a person answers",
    request: "Sends a request to a link",
    email: "Writes to one person or more",
  },
  name: "Name",
  every: "Every",
  intervals: {
    hour: "Hour",
    day: "Day",
    weekday: "Weekday",
    week: "Week",
  },
  at: "At",
  instructions: "Instructions",
  instructionsPlaceholder: "Read the order and say if it can be refunded.",
  model: "Model",
  models: { auto: "Automatic", fast: "Fast", thorough: "Thorough" },
  branches: "Branches",
  branch: "Branch",
  yes: "Yes",
  no: "No",
  waitFor: "Wait for",
  unit: "Unit",
  units: { minutes: "Minutes", hours: "Hours", days: "Days" },
  approver: "Approver",
  method: "Method",
  url: "Link",
  to: "To",
  subject: "Subject",
  message: "Message",
  tidyUp: "Tidy up",
  emptyTitle: "What starts this automation?",
  emptyDescription: "Pick a first step. You can change it later.",
  schedule: ({ every, at }) => `Every ${every.toLowerCase()} at ${at}`,
  waits: ({ amount, unit }) =>
    `Continues after ${amount} ${
      amount === 1 ? unit.toLowerCase().replace(/s$/, "") : unit.toLowerCase()
    }`,
  missing: {
    instructions: "Say what it should do.",
    approver: "Choose who approves it.",
    url: "Add the link it calls.",
    to: "Say who it goes to.",
  },
}

function readText(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

function readField(item: unknown, key: string) {
  return typeof item === "object" && item !== null && key in item
    ? readText(Reflect.get(item, key))
    : ""
}

/** A step's branches as its data holds them, whatever a file put there. */
function readBranches(data: CanvasData): CanvasStepBranch[] {
  const { branches } = data
  if (!Array.isArray(branches)) return []
  return branches.flatMap((branch: unknown) => {
    if (typeof branch !== "object" || branch === null) return []
    const { id, label } = branch as Partial<CanvasStepBranch>
    return typeof id === "string" ? [{ id, label: readText(label) }] : []
  })
}

function toOptions<TValue extends string>(
  values: readonly TValue[],
  labels: Record<TValue, string>
) {
  return values.map((value) => ({ value, label: labels[value] }))
}

function isOneOf<TValue extends string>(
  values: readonly TValue[],
  value: unknown
): value is TValue {
  return values.some((item) => item === value)
}

/** True when the field is filled in, else what to say about it. */
function check(value: unknown, problem: string): true | string {
  return readText(value) ? true : problem
}

function createSteps(
  labels: AutomationLabels,
  icons: AutomationKitPlatform["icons"]
): CanvasStep[] {
  const { groups, missing } = labels
  const name: CanvasField = { type: "text", name: "title", label: labels.name }
  const kind = (
    type: AutomationStep,
    {
      data,
      fields = [],
      ...step
    }: Omit<CanvasStep, "type" | "label" | "data"> & {
      data?: CanvasData
    }
  ): CanvasStep => ({
    type,
    label: labels.step[type],
    description: labels.about[type],
    icon: icons[type],
    data: { title: labels.step[type], ...data },
    getDescription: (own) => readText(own.description) || labels.about[type],
    fields: [name, ...(Array.isArray(fields) ? fields : [])],
    ...step,
  })

  return [
    kind("webhook", {
      group: groups.start,
      color: "blue",
      isStart: true,
      keywords: ["trigger", "event", "incoming"],
    }),
    kind("schedule", {
      group: groups.start,
      color: "blue",
      isStart: true,
      keywords: ["trigger", "cron", "timer", "every"],
      data: { every: "weekday", at: "09:00" },
      fields: [
        {
          type: "select",
          name: "every",
          label: labels.every,
          options: toOptions(EVERY, labels.intervals),
        },
        { type: "text", name: "at", label: labels.at, maxLength: 5 },
      ],
      getDescription: ({ every, at }) =>
        labels.schedule({
          every: labels.intervals[isOneOf(EVERY, every) ? every : "day"],
          at: readText(at) || "09:00",
        }),
    }),
    kind("agent", {
      group: groups.ai,
      color: "purple",
      keywords: ["ai", "llm", "prompt", "model"],
      data: { prompt: "", model: "auto" },
      fields: [
        {
          type: "textarea",
          name: "prompt",
          label: labels.instructions,
          placeholder: labels.instructionsPlaceholder,
        },
        {
          type: "select",
          name: "model",
          label: labels.model,
          options: toOptions(MODELS, labels.models),
        },
      ],
      getDescription: ({ prompt }) => readText(prompt) || labels.about.agent,
      validate: ({ prompt }) => check(prompt, missing.instructions),
    }),
    kind("branch", {
      group: groups.logic,
      color: "orange",
      keywords: ["if", "condition", "router", "switch"],
      data: {
        branches: [
          { id: "yes", label: labels.yes },
          { id: "no", label: labels.no },
        ],
      },
      branches: readBranches,
      fields: [
        {
          type: "list",
          name: "branches",
          label: labels.branches,
          itemName: labels.branch,
          getItemLabel: (item, index) =>
            readField(item, "label") || `${labels.branch} ${index + 1}`,
          createItem: () => ({ id: createCanvasId(), label: labels.branch }),
          fields: [{ type: "text", name: "label", label: labels.name }],
        },
      ],
    }),
    kind("wait", {
      group: groups.logic,
      color: "yellow",
      keywords: ["delay", "pause", "sleep"],
      data: { amount: 1, unit: "days" },
      fields: [
        {
          type: "number",
          name: "amount",
          label: labels.waitFor,
          min: 1,
          max: 999,
          step: 1,
        },
        {
          type: "select",
          name: "unit",
          label: labels.unit,
          options: toOptions(UNITS, labels.units),
        },
      ],
      getDescription: ({ amount, unit }) =>
        labels.waits({
          amount: typeof amount === "number" ? amount : 1,
          unit: labels.units[isOneOf(UNITS, unit) ? unit : "days"],
        }),
    }),
    kind("approval", {
      group: groups.logic,
      color: "yellow",
      keywords: ["review", "human", "confirm"],
      data: { approver: "" },
      fields: [{ type: "text", name: "approver", label: labels.approver }],
      validate: ({ approver }) => check(approver, missing.approver),
    }),
    kind("request", {
      group: groups.actions,
      color: "teal",
      keywords: ["http", "api", "fetch", "webhook"],
      data: { method: "GET", url: "" },
      fields: [
        {
          type: "select",
          name: "method",
          label: labels.method,
          options: METHODS,
        },
        {
          type: "text",
          name: "url",
          label: labels.url,
          placeholder: "https://api.acme.com/orders",
        },
      ],
      getDescription: ({ method, url }) =>
        readText(url)
          ? `${readText(method) || "GET"} ${readText(url)}`
          : labels.about.request,
      validate: ({ url }) => check(url, missing.url),
    }),
    kind("email", {
      group: groups.actions,
      color: "teal",
      keywords: ["mail", "message", "send"],
      data: { to: "", subject: "", message: "" },
      fields: [
        { type: "text", name: "to", label: labels.to },
        { type: "text", name: "subject", label: labels.subject },
        { type: "textarea", name: "message", label: labels.message },
      ],
      getDescription: ({ subject }) => readText(subject) || labels.about.email,
      validate: ({ to }) => check(to, missing.to),
    }),
  ]
}

// MARK: The kit

/** What a platform draws the kit's data with. */
type AutomationKitPlatform = {
  components: {
    step: CanvasNodeDefinition["component"]
    resource: CanvasNodeDefinition["component"]
  }
  icons: Record<AutomationStep, CanvasNodeDefinition["icon"]>
}

type AutomationKitOptions = {
  /** Steps of your own, listed before the kit's. */
  steps?: readonly CanvasStep[]
  /** The kit's own steps to leave out, or `true` for all of them. */
  exclude?: readonly AutomationStep[] | true
  /** The way flows run; to the right when unset. */
  direction?: CanvasFlowDirection
  labels?: Partial<AutomationLabels>
}

const CANVAS_WORDS: Partial<CanvasLabels> = {
  node: "step",
  addNode: "Add step…",
  library: "Add a step",
  libraryPlaceholder: "Search steps…",
  search: "Find a step",
  searchPlaceholder: "Find a step or a command…",
  insertNode: "Add a step here",
  outline: "Steps",
  nodes: "Steps",
}

function createAutomationKit(
  { components, icons }: AutomationKitPlatform,
  {
    steps: own = [],
    exclude = [],
    direction = "right",
    labels: words,
  }: AutomationKitOptions = {}
): CanvasKit {
  const labels: AutomationLabels = { ...AUTOMATION_LABELS, ...words }
  const taken = new Set(own.map(({ type }) => type))
  const steps = [
    ...own,
    ...createSteps(labels, icons).filter(
      ({ type }) =>
        exclude !== true &&
        !taken.has(type) &&
        !exclude.some((name) => name === type)
    ),
  ]
  const nodes = steps.map((step): CanvasNodeDefinition => {
    const {
      isStart: _isStart,
      isEnd: _isEnd,
      branches: _branches,
      uses: _uses,
      provides,
      ...definition
    } = step
    const ports = (data: CanvasData) => getStepPorts(step, data, direction)
    return {
      isColorable: true,
      follows: !provides,
      // A card of an app's own is its own to draw.
      toSvg: definition.component
        ? undefined
        : createStepDrawing({
            label: step.label,
            isResource: Boolean(provides),
            getLayout: (data) => getStepLayout(ports(data)),
            formatDuration: formatRunDuration,
          }),
      getDescription: ({ description }) =>
        readText(description) || step.description || "",
      ...definition,
      ports,
      component:
        definition.component ??
        (provides ? components.resource : components.step),
    }
  })
  const starts = steps.filter(({ isStart }) => isStart)
  return defineCanvasKit({
    name: "automation",
    nodes,
    layouts: [
      {
        id: "flow",
        label: labels.tidyUp,
        engine: layoutFlow,
        options: {
          direction,
          nodeGap: direction === "right" ? 40 : 56,
          rankGap: direction === "right" ? 80 : 56,
        },
      },
    ],
    empty: {
      title: labels.emptyTitle,
      description: labels.emptyDescription,
      kinds: starts.slice(0, 3).map(({ type }) => type),
    },
    labels: CANVAS_WORDS,
    edgeDefaults: { type: "orthogonal" },
  })
}

// MARK: A run

/** What a run reports as it goes. A step's id is its node's. */
type CanvasRunEvent =
  /** A new run: what the last one left is cleared. */
  | { type: "run-start" }
  | { type: "step-start"; stepId: string }
  | {
      type: "step-finish"
      stepId: string
      /** `success` when unset. */
      status?: Exclude<CanvasNodeStatus, "idle" | "running">
      /** What it returned, or what went wrong, in a line. */
      output?: string
      durationMs?: number
      /** The branches it took; all of them when unset. */
      branches?: readonly string[]
    }
  /** Done, or stopped: steps it never reached end skipped. */
  | { type: "run-finish" }
  /** Puts the graph back as it was before any run. */
  | { type: "run-clear" }

const isDone = (status: CanvasNodeStatus | undefined) =>
  status === "success" || status === "warning"

/** What a graph shows after a run's events, one after another. */
function applyRunEvents<TGraph extends CanvasGraph>(
  graph: TGraph,
  events: readonly CanvasRunEvent[]
): TGraph {
  const nodes = [...graph.nodes]
  const edges = [...graph.edges]
  const at = new Map(nodes.map(({ id }, index) => [id, index]))

  const setNode = (
    index: number,
    status: CanvasNodeStatus | undefined,
    result?: CanvasNodeResult
  ) => {
    const node = nodes[index]
    if (!node || (node.status === status && node.result === result)) return
    const { status: _status, result: _result, ...rest } = node
    nodes[index] = {
      ...rest,
      ...(status === undefined ? {} : { status }),
      ...(result === undefined ? {} : { result }),
    }
  }
  const setEdges = (
    getState: (edge: CanvasEdge) => CanvasEdgeState | undefined
  ) =>
    edges.forEach((edge, index) => {
      const state = getState(edge)
      if (state !== (edge.state ?? "idle")) edges[index] = { ...edge, state }
    })
  const getStatus = (id: string) => nodes[at.get(id) ?? -1]?.status

  // Notes, frames and what stands apart have no part in a run.
  const joined = new Set(
    edges.flatMap(({ source, target }) => [source, target])
  )
  const isStep = ({ id, status }: CanvasNode) =>
    status !== undefined || joined.has(id)
  const entered = new Set(edges.map(({ target }) => target))

  for (const event of events) {
    switch (event.type) {
      case "run-start":
        nodes.forEach((node, index) => {
          if (isStep(node)) setNode(index, "idle")
        })
        setEdges(() => "idle")
        break
      case "run-clear":
        nodes.forEach((_, index) => setNode(index, undefined))
        setEdges(() => "idle")
        break
      case "step-start": {
        const { stepId } = event
        setNode(at.get(stepId) ?? -1, "running")
        setEdges(({ source, target, state = "idle" }) =>
          target === stepId && state !== "skipped" && isDone(getStatus(source))
            ? "flowing"
            : state
        )
        break
      }
      case "step-finish": {
        const { stepId, status = "success", branches } = event
        const { output, durationMs } = event
        setNode(at.get(stepId) ?? -1, status, {
          ...(output === undefined ? {} : { output }),
          ...(durationMs === undefined ? {} : { durationMs }),
        })
        setEdges(({ source, target, sourceHandle, state = "idle" }) => {
          if (target === stepId && state === "flowing") return "taken"
          if (source !== stepId) return state
          const isTaken =
            isDone(status) &&
            (!branches || branches.includes(sourceHandle ?? ""))
          return isTaken ? state : "skipped"
        })
        break
      }
      case "run-finish": {
        // A model or a tool plugs into a named port and gets no event of its
        // own: the step that used it says it had a part.
        const used = new Set(
          edges.flatMap(({ source, target, targetHandle }) =>
            targetHandle &&
            !entered.has(source) &&
            getStatus(source) === "idle" &&
            isDone(getStatus(target))
              ? [source]
              : []
          )
        )
        nodes.forEach(({ id, status }, index) => {
          if ((status === "idle" && !used.has(id)) || status === "running")
            setNode(index, "skipped")
        })
        setEdges(({ source, target, state = "idle" }) =>
          state === "taken" || (used.has(source) && isDone(getStatus(target)))
            ? "taken"
            : "skipped"
        )
        break
      }
    }
  }
  return { ...graph, nodes, edges }
}

/** The canvas a run is shown on; a controller is one. */
type CanvasRunTarget = {
  getNodes(): readonly CanvasNode[]
  getEdges(): readonly CanvasEdge[]
  commit(
    nodeChanges: CanvasNodeChange[],
    edgeChanges: CanvasEdgeChange[],
    options: { history: boolean; isTrusted: boolean }
  ): unknown
}

/**
 * Shows a run's events on a canvas as they come in. Only the steps and lines
 * that changed draw again, and none of it is an undo step.
 */
function commitRunEvents(
  canvas: CanvasRunTarget,
  events: readonly CanvasRunEvent[]
) {
  const before = { nodes: canvas.getNodes(), edges: canvas.getEdges() }
  const after = applyRunEvents<CanvasGraph>(before, events)
  canvas.commit(
    after.nodes.flatMap((node, index): CanvasNodeChange[] =>
      node === before.nodes[index]
        ? []
        : [
            {
              id: node.id,
              type: "update",
              item: { status: node.status, result: node.result },
            },
          ]
    ),
    after.edges.flatMap((edge, index): CanvasEdgeChange[] =>
      edge === before.edges[index]
        ? []
        : [{ id: edge.id, type: "update", item: { state: edge.state } }]
    ),
    { history: false, isTrusted: true }
  )
}

/** How long a step took, in a few letters: "240 ms", "1.2 s", "3 min". */
function formatRunDuration(ms: number) {
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  return `${Math.round(ms / 60_000)} min`
}

export {
  applyRunEvents,
  AUTOMATION_LABELS,
  AUTOMATION_STEPS,
  commitRunEvents,
  createAutomationKit,
  defineCanvasStep,
  FLOW,
  formatRunDuration,
  getStepLayout,
  getStepPorts,
  type AutomationKitOptions,
  type AutomationKitPlatform,
  type AutomationLabels,
  type AutomationStep,
  type CanvasFlowDirection,
  type CanvasRunEvent,
  type CanvasRunTarget,
  type CanvasStep,
  type CanvasStepBranch,
  type CanvasStepLayout,
  type CanvasStepPort,
}
