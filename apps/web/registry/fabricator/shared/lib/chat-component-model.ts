// The app's own UI in a chat, from one definition: the agent gets a tool,
// Thread and Chain of Thought render the app's component for every state of
// the call, and everything that can't render it gets a line of text. Pure,
// with no React, DOM or SDK imports, so a server imports the same file.

import type { AgentStatus } from "./agent-status-model"

// ── Steps ───────────────────────────────────────────────────────────────────
// The calls as Chain of Thought's model holds them. Typed by shape, so this
// file stands alone on a server, and the chain's steps fit as they are.

/** Any step of a chain. */
type ChatStep = {
  id: string
  type: string
  status: AgentStatus
  name?: string
  server?: string
}

/** A tool call: Chain of Thought's `tool` step. */
type ChatCallStep = ChatStep & {
  type: "tool"
  name: string
  input?: unknown
  output?: unknown
  error?: string
  approval?: "requested" | "approved" | "denied"
  awaiting?: boolean
  progress?: unknown
  preliminary?: boolean
  question?: ChatQuestion
  /** A sub-agent's own steps. */
  steps?: readonly ChatStep[]
}

/** An app's data part: Chain of Thought's `data` step. */
type ChatDataStep = ChatStep & { type: "data"; name: string; data: unknown }

/** A question in the composer: Chain of Thought's `ChainQuestion`. */
type ChatQuestion = {
  prompt: string
  options?: readonly { id: string; label: string; description?: string }[]
}

const isCall = (step: ChatStep): step is ChatCallStep => step.type === "tool"
const isData = (step: ChatStep): step is ChatDataStep => step.type === "data"

function flattenSteps(steps: readonly ChatStep[]): ChatStep[] {
  const all: ChatStep[] = []
  for (const step of steps) {
    all.push(step)
    if (isCall(step) && step.steps) all.push(...flattenSteps(step.steps))
  }
  return all
}

// ── Standard Schema ─────────────────────────────────────────────────────────
// The spec's types, copied as its README asks, so the item adds no dependency.
// Zod 4.2+ and ArkType 2.1.28+ implement them; Valibot through its adapter.

type StandardIssue = {
  readonly message: string
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>
}

type StandardResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<StandardIssue> }

type StandardSchema<Input = unknown, Output = Input> = {
  readonly "~standard": {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown
    ) => StandardResult<Output> | Promise<StandardResult<Output>>
    readonly types?: { readonly input: Input; readonly output: Output }
    readonly jsonSchema?: {
      readonly input: (options: { target: string }) => Record<string, unknown>
      readonly output: (options: { target: string }) => Record<string, unknown>
    }
  }
}

/** A JSON Schema object, for apps without a schema library: typed, not validated. */
type JsonSchemaObject = Record<string, unknown> & {
  readonly "~standard"?: never
}

type ChatSchema<T = unknown> = StandardSchema<unknown, T> | JsonSchemaObject

type InferSchema<S> =
  S extends StandardSchema<unknown, infer Output>
    ? Output
    : Record<string, unknown>

type DeepPartial<T> = T extends readonly (infer Item)[]
  ? readonly DeepPartial<Item>[]
  : T extends object
    ? { [Key in keyof T]?: DeepPartial<T[Key]> }
    : T

// ── Definitions ─────────────────────────────────────────────────────────────

/** `show`: the tool runs and returns. `ask`: the person's answer is the result. */
type ChatComponentMode = "show" | "ask"

/**
 * Where a card sits in a reply: `pinned` below the chain, `step` inside it,
 * `composer` in Chat Input's place (ask components only).
 */
type ChatComponentPlacement = "pinned" | "step" | "composer"

type ChatComponentDisplay = "inline" | "panel" | "fullscreen" | "pip"

type ChatComponentSize = { aspectRatio?: string; height?: number }

type ChatComponentContext<Input, Output> = {
  input: DeepPartial<Input>
  output?: Output
  status: AgentStatus
  /** The step's tool or `data-*` name, for a definition that matches several. */
  name?: string
}

type ChatComponentOptions<Input, Output> = {
  /** The tool's name, or a `data-*` part's name without `data-`. */
  name: string
  /** A person's name for it, for the card and the fallback line. */
  title?: string
  /** For the agent: what it's for and when to use it. */
  description?: string
  input?: ChatSchema<Input>
  output?: ChatSchema<Output>
  mode?: ChatComponentMode
  placement?: ChatComponentPlacement
  /** The displays its component supports; the first is the default. */
  displays?: readonly ChatComponentDisplay[]
  /** An MCP server's tool: matches `mcp__<server>__<name>`. */
  server?: string
  /**
   * Matches steps by more than a name: any call whose tool has a `ui://`
   * page, for an MCP Apps host. Replaces the name and server match.
   */
  match?: (step: ChatStep) => boolean
  /** Groups calls into versions of one thing; a falsy key keeps a call alone. */
  artifact?: (
    context: ChatComponentContext<Input, Output>
  ) => string | false | null | undefined
  /** Reserves the card's box before anything arrives, so nothing shifts. */
  size?: (
    context: ChatComponentContext<Input, Output>
  ) => ChatComponentSize | undefined
  /** The call as text: the fallback line, Copy, and anything that can't render it. */
  text?: (context: ChatComponentContext<Input, Output>) => string
  /** What the model reads instead of the whole output. */
  modelOutput?: (context: { input: Input; output: Output }) => string
}

type ChatComponent<Input = unknown, Output = unknown> = Readonly<
  Omit<ChatComponentOptions<Input, Output>, "mode" | "placement" | "displays">
> & {
  readonly mode: ChatComponentMode
  readonly placement: ChatComponentPlacement
  readonly displays: readonly ChatComponentDisplay[]
  /** Pairs the definition with the app's renderer, for Thread's `components`. */
  render: <Renderer>(
    renderer: Renderer
  ) => ChatComponentEntry<Input, Output, Renderer>
}

/**
 * Any definition, for lists of them. A definition's input shows up on both
 * sides of its callbacks, so only `any` accepts every one.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyChatComponent = ChatComponent<any, any>

type ChatComponentEntry<
  Input = unknown,
  Output = unknown,
  Renderer = unknown,
> = {
  definition: ChatComponent<Input, Output>
  renderer: Renderer
}

function defineChatComponent<
  InputSchema extends ChatSchema | undefined = undefined,
  OutputSchema extends ChatSchema | undefined = undefined,
>(
  options: ChatComponentOptions<
    InputSchema extends ChatSchema
      ? InferSchema<InputSchema>
      : Record<string, unknown>,
    OutputSchema extends ChatSchema ? InferSchema<OutputSchema> : unknown
  > & { input?: InputSchema; output?: OutputSchema }
) {
  type Input = InputSchema extends ChatSchema
    ? InferSchema<InputSchema>
    : Record<string, unknown>
  type Output = OutputSchema extends ChatSchema
    ? InferSchema<OutputSchema>
    : unknown
  const mode = options.mode ?? "show"
  const placement = options.placement ?? "pinned"
  if (placement === "composer" && mode !== "ask") {
    throw new Error(
      `${options.name}: only an ask component can sit in the composer.`
    )
  }
  const definition: ChatComponent<Input, Output> = {
    ...options,
    mode,
    placement,
    displays: options.displays?.length ? options.displays : ["inline"],
    render: (renderer) => ({ definition, renderer }),
  }
  return definition
}

// ── Matching ────────────────────────────────────────────────────────────────

/** MCP tools arrive as `mcp__<server>__<tool>`. */
function splitMcpName(name: string) {
  const match = /^mcp__(.+?)__(.+)$/.exec(name)
  return match ? { server: match[1]!, tool: match[2]! } : undefined
}

function matchesDefinition(step: ChatStep, definition: ChatComponent) {
  if (definition.match) return definition.match(step)
  if (isData(step)) return step.name === definition.name
  if (!isCall(step)) return false
  if (step.name === definition.name) {
    return (
      definition.server === undefined ||
      step.server === undefined ||
      step.server === definition.server
    )
  }
  const mcp = splitMcpName(step.name)
  return (
    mcp !== undefined &&
    mcp.tool === definition.name &&
    (definition.server === undefined || mcp.server === definition.server)
  )
}

/** The entry that renders a step: its tool or `data-*` name matches. */
function matchChatComponent<Entry extends { definition: AnyChatComponent }>(
  step: ChatStep,
  components: readonly Entry[] | undefined
): Entry | undefined {
  if (!components?.length) return undefined
  return components.find((entry) =>
    matchesDefinition(step, entry.definition as unknown as ChatComponent)
  )
}

/** Steps a component renders, and how: the chain asks where each goes. */
function getChatComponentPlacement(
  step: ChatStep,
  components: readonly { definition: AnyChatComponent }[] | undefined
) {
  return matchChatComponent(step, components)?.definition.placement
}

// ── Props from a step ───────────────────────────────────────────────────────

type ChatComponentProgress = {
  /** 0 to 1. */
  value?: number
  label?: string
  /** Place in a queue, 1 for next. */
  position?: number
  expectedMs?: number
}

type ChatComponentState<Input = unknown, Output = unknown> = {
  id: string
  /** The step's tool or `data-*` name, as the agent sent it. */
  name: string
  /** The MCP server, when the step names one. */
  server?: string
  status: AgentStatus
  input: DeepPartial<Input>
  /** The agent has finished writing the input. */
  inputComplete: boolean
  /** Preliminary while running, final once settled. */
  output?: Output
  progress?: ChatComponentProgress
  error?: { message: string; code?: string }
  approval?: "requested" | "approved" | "denied"
  /** Why the complete input can't render, in words. */
  invalid?: string
  size?: ChatComponentSize
  text: string
}

/**
 * An MCP `notifications/progress` as a call's progress: `progress` of
 * `total` becomes the 0 to 1 value, and `message` the words. Without a
 * total the count only grows, so it shows as words alone. Feed it from the
 * MCP client's `onprogress` as a `step-update` patch.
 */
function getMcpProgress(params: {
  progress: number
  total?: number
  message?: string
}): ChatComponentProgress {
  const value =
    params.total !== undefined && params.total > 0
      ? Math.max(0, Math.min(1, params.progress / params.total))
      : undefined
  return {
    ...(value !== undefined ? { value } : {}),
    ...(params.message ? { label: params.message } : {}),
  }
}

function isProgress(value: unknown): value is ChatComponentProgress {
  if (!value || typeof value !== "object") return false
  const record = value as Record<string, unknown>
  return ["value", "label", "position", "expectedMs"].some(
    (key) => key in record
  )
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {}
}

/**
 * Checks a complete input synchronously. A schema that validates
 * asynchronously, or plain JSON Schema, passes: the tool checks it too.
 */
function validateChatInput(
  schema: ChatSchema | undefined,
  input: unknown
): { ok: true } | { ok: false; message: string } {
  if (!schema || !("~standard" in schema) || !schema["~standard"])
    return { ok: true }
  const result = schema["~standard"].validate(input)
  if (result instanceof Promise) return { ok: true }
  if (!result.issues) return { ok: true }
  const [issue] = result.issues
  if (!issue) return { ok: false, message: "the input is invalid" }
  const path = (issue.path ?? [])
    .map((segment) =>
      String(typeof segment === "object" ? segment.key : segment)
    )
    .join(".")
  // A field the agent left out reads as missing, whatever the library says.
  if (path && /received undefined|required/i.test(issue.message)) {
    return { ok: false, message: `${path} is missing` }
  }
  const message = issue.message.charAt(0).toLowerCase() + issue.message.slice(1)
  return { ok: false, message: path ? `${path}: ${message}` : message }
}

function getDefinitionTitle(definition: ChatComponent) {
  return (
    definition.title ??
    definition.name
      .replace(/[_-]+/g, " ")
      .replace(/^\w/, (c) => c.toUpperCase())
  )
}

/** The call's state for its renderer, read from the chain step. */
function getChatComponentState<Input, Output>(
  step: ChatCallStep | ChatDataStep,
  definition: ChatComponent<Input, Output>
): ChatComponentState<Input, Output> {
  const isData = step.type === "data"
  const raw = isData ? step.data : step.input
  const input = asRecord(raw) as DeepPartial<Input>
  // An input still streaming is pending; a call past it has all of it.
  const inputComplete =
    isData ||
    step.status !== "pending" ||
    step.approval !== undefined ||
    step.awaiting === true
  const output = isData
    ? undefined
    : ((step.output ?? (step.preliminary ? step.progress : undefined)) as
        Output | undefined)
  const progress =
    !isData && isProgress(step.progress) && !step.preliminary
      ? step.progress
      : undefined
  const context = { input, output, status: step.status, name: step.name }
  const validation = inputComplete
    ? validateChatInput(definition.input, raw ?? {})
    : { ok: true as const }
  const invalid = validation.ok ? undefined : validation.message
  const title = getDefinitionTitle(definition as unknown as ChatComponent)
  const approval = !isData ? step.approval : undefined
  return {
    id: step.id,
    name: step.name,
    ...(step.server !== undefined ? { server: step.server } : {}),
    status: step.status,
    input,
    inputComplete,
    ...(output !== undefined ? { output } : {}),
    ...(progress ? { progress } : {}),
    ...(!isData && step.error ? { error: { message: step.error } } : {}),
    ...(approval === "requested" ||
    approval === "approved" ||
    approval === "denied"
      ? { approval }
      : {}),
    ...(invalid ? { invalid } : {}),
    ...(definition.size ? { size: definition.size(context) } : {}),
    text: definition.text?.(context) ?? title,
  }
}

/** The line shown where a component can't be: its text, or why it couldn't show. */
function getChatComponentFallback(
  state: Pick<ChatComponentState, "text" | "invalid" | "output">,
  definition: AnyChatComponent
) {
  const title = getDefinitionTitle(definition)
  const url = getSafeUrl(asRecord(state.output).url)
  return {
    title: state.invalid
      ? `Couldn't show ${title}: ${state.invalid}`
      : state.text,
    ...(url ? { url } : {}),
  }
}

/** Only `https:`, `blob:` and `data:image/*` URLs reach a component's links and media. */
function getSafeUrl(value: unknown) {
  if (typeof value !== "string") return undefined
  if (/^data:image\//i.test(value)) return value
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "blob:"
      ? value
      : undefined
  } catch {
    return undefined
  }
}

// ── References ──────────────────────────────────────────────────────────────

/**
 * Something the person points the agent at: a take, a film at a moment. It
 * travels as a Chat Input mention with `kind: "artifact"`.
 */
type ChatReference = {
  kind: "artifact"
  id: string
  /** The chip's text: "Launch film v1 at 0:04". */
  label: string
  key: string
  version: number
  /** Seconds into media. */
  at?: number
  take?: string
}

function formatAt(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}

/** The reference as the model reads it. */
function toChatReferenceText(reference: Omit<ChatReference, "kind" | "id">) {
  const take = reference.take ? ` · take ${reference.take}` : ""
  const at = reference.at !== undefined ? ` at ${formatAt(reference.at)}` : ""
  return `[${reference.label}${take}${at}](artifact:${encodeURIComponent(reference.key)}@${reference.version})`
}

const REFERENCE_PATTERN =
  /\[([^\]]+?)(?: · take ([^\]\s]+))?(?: at (\d+):(\d{2}))?\]\(artifact:([^)@]+)@(\d+)\)/g

/** The references in a message the model or a stored thread wrote. */
function parseChatReferences(
  text: string
): Omit<ChatReference, "kind" | "id">[] {
  return [...text.matchAll(REFERENCE_PATTERN)].map((match) => ({
    label: match[1]!,
    key: decodeURIComponent(match[5]!),
    version: Number(match[6]),
    ...(match[2] ? { take: match[2] } : {}),
    ...(match[3] !== undefined
      ? { at: Number(match[3]) * 60 + Number(match[4]) }
      : {}),
  }))
}

/** A reference's id: the same chip for the same moment of the same version. */
function getChatReferenceId(reference: Omit<ChatReference, "kind" | "id">) {
  return `artifact:${reference.key}@${reference.version}${reference.take ? `#${reference.take}` : ""}${
    reference.at !== undefined ? `~${reference.at}` : ""
  }`
}

/**
 * A message's text as text and reference parts, for Message Text's chips:
 * the person reads "Launch film v1 at 0:04", the model reads the link.
 */
function splitChatReferences(
  text: string
): (
  | { type: "text"; text: string }
  | { type: "mention"; kind: "artifact"; id: string; label: string }
)[] {
  const parts: ReturnType<typeof splitChatReferences> = []
  let last = 0
  for (const match of text.matchAll(REFERENCE_PATTERN)) {
    const start = match.index ?? 0
    if (start > last)
      parts.push({ type: "text", text: text.slice(last, start) })
    const [reference] = parseChatReferences(match[0])
    const take = reference!.take ? ` · take ${reference!.take}` : ""
    const at =
      reference!.at !== undefined ? ` at ${formatAt(reference!.at)}` : ""
    parts.push({
      type: "mention",
      kind: "artifact",
      id: getChatReferenceId(reference!),
      label: `${reference!.label}${take}${at}`,
    })
    last = start + match[0].length
  }
  if (last < text.length) parts.push({ type: "text", text: text.slice(last) })
  return parts
}

/**
 * The composer's parts as the text a message sends: each reference chip
 * becomes its link, so the model reads it and a reload redraws the chip.
 */
function joinChatReferences(
  parts: readonly (
    | { type: "text"; text: string }
    | { type: "mention"; id: string; label: string }
  )[],
  references: ReadonlyMap<string, Omit<ChatReference, "kind" | "id">>
) {
  return parts
    .map((part) => {
      if (part.type === "text") return part.text
      const reference = references.get(part.id)
      return reference ? toChatReferenceText(reference) : part.label
    })
    .join("")
}

// ── Exporters ───────────────────────────────────────────────────────────────

const JSON_SCHEMA_TARGET = "draft-2020-12"

/** The JSON Schema for the agent, from a Standard JSON Schema or a plain one. */
function toJsonSchema(schema: ChatSchema | undefined): Record<string, unknown> {
  if (!schema) return { type: "object", properties: {} }
  if ("~standard" in schema && schema["~standard"]) {
    const converter = schema["~standard"].jsonSchema
    if (!converter) {
      throw new Error(
        `The ${schema["~standard"].vendor} schema has no JSON Schema converter.`
      )
    }
    return converter.input({ target: JSON_SCHEMA_TARGET })
  }
  return schema
}

function isStandard(schema: ChatSchema | undefined): schema is StandardSchema {
  return (
    schema !== undefined &&
    "~standard" in schema &&
    schema["~standard"] !== undefined
  )
}

type ToolExecute = (input: never, options: never) => unknown

type AiSdkToolOptions = {
  /** Each `show` component's handler, by name; an async generator streams preliminary outputs. */
  execute?: Readonly<Record<string, ToolExecute>>
  /** The AI SDK's `jsonSchema` helper, for definitions with plain JSON Schema. */
  jsonSchema?: (schema: Record<string, unknown>) => unknown
}

/**
 * The definitions as an AI SDK tool set for `streamText`. A `show` component
 * runs its `execute`; an `ask` component is a client tool the person answers.
 */
function toAiSdkTools(
  components: readonly AnyChatComponent[],
  { execute = {}, jsonSchema }: AiSdkToolOptions = {}
) {
  const tools: Record<string, Record<string, unknown>> = {}
  for (const component of components as readonly ChatComponent[]) {
    if (!component.input) continue
    const schemaFor = (schema: ChatSchema | undefined) =>
      isStandard(schema)
        ? schema
        : schema && jsonSchema
          ? jsonSchema(schema)
          : undefined
    const inputSchema = schemaFor(component.input)
    if (!inputSchema) {
      throw new Error(
        `${component.name}: pass the AI SDK's jsonSchema to use a plain JSON Schema.`
      )
    }
    const outputSchema = schemaFor(component.output)
    const handler = execute[component.name]
    if (component.mode === "show" && !handler) {
      throw new Error(
        `${component.name}: a show component needs its execute handler.`
      )
    }
    const modelOutput = component.modelOutput
    tools[component.name] = {
      ...(component.description ? { description: component.description } : {}),
      ...(component.title ? { title: component.title } : {}),
      inputSchema,
      ...(outputSchema ? { outputSchema } : {}),
      ...(component.mode === "show" ? { execute: handler } : {}),
      ...(modelOutput
        ? {
            toModelOutput: ({
              input,
              output,
            }: {
              input: unknown
              output: unknown
            }) => ({
              type: "text",
              value: modelOutput({ input, output }),
            }),
          }
        : {}),
    }
  }
  return tools
}

type McpToolConfig = {
  name: string
  config: {
    title?: string
    description?: string
    inputSchema: Record<string, unknown>
    outputSchema?: Record<string, unknown>
    annotations?: Record<string, unknown>
  }
  /** Wraps a handler's output as MCP's result: the short text and the whole output. */
  toResult: (
    input: unknown,
    output: unknown
  ) => {
    content: { type: "text"; text: string }[]
    structuredContent?: Record<string, unknown>
  }
}

/** The definitions as MCP tools, for agents that connect to an MCP server. */
function toMcpTools(components: readonly AnyChatComponent[]): McpToolConfig[] {
  return (components as readonly ChatComponent[])
    .filter((component) => component.input !== undefined)
    .map((component) => {
      const outputSchema = component.output
        ? toJsonSchema(component.output)
        : undefined
      return {
        name: component.name,
        config: {
          ...(component.title ? { title: component.title } : {}),
          ...(component.description
            ? { description: component.description }
            : {}),
          inputSchema: toJsonSchema(component.input),
          ...(outputSchema ? { outputSchema } : {}),
          annotations: { readOnlyHint: component.mode === "ask" },
        },
        toResult: (input, output) => {
          const text =
            component.modelOutput?.({
              input: input,
              output: output,
            }) ?? JSON.stringify(output)
          const structured =
            output && typeof output === "object" && !Array.isArray(output)
          return {
            content: [{ type: "text", text }],
            ...(structured
              ? { structuredContent: output as Record<string, unknown> }
              : {}),
          }
        },
      }
    })
}

/** A section for the system prompt: what each component is for and how references read. */
function getChatComponentGuide(components: readonly AnyChatComponent[]) {
  const lines = (components as readonly ChatComponent[])
    .filter((component) => component.input !== undefined)
    .map((component) => {
      const after =
        component.mode === "ask"
          ? "The person answers it; their answer is the tool's result."
          : "It shows in the chat as an interactive card. If the person should choose or review, end your turn after it."
      return `- \`${component.name}\`: ${component.description ?? getDefinitionTitle(component)} ${after}`
    })
  if (lines.length === 0) return ""
  return [
    "## Interface components",
    "These tools show the person a card in the chat instead of text.",
    ...lines,
    "",
    "When the person refers to something a card made, their message holds a reference such as `[Launch film v1 at 0:04](artifact:film%3Alaunch@1)`: the label, then the artifact's key and version. Use the key and version to find what they mean.",
  ].join("\n")
}

// ── Artifacts ───────────────────────────────────────────────────────────────

/** A message on the path, as Thread's model holds it. */
type ChatArtifactMessage = {
  id: string
  role: string
  run?: { steps: readonly ChatStep[] }
}

type ChatArtifactVersion = {
  /** 1 for the first call. */
  version: number
  messageId: string
  step: ChatCallStep | ChatDataStep
}

/** A key's calls in order across the branch shown: each call is a version. */
type ChatArtifact = {
  key: string
  versions: readonly ChatArtifactVersion[]
}

type ChatArtifacts = {
  byKey: ReadonlyMap<string, ChatArtifact>
  /** Each artifact step's key and version. */
  byStep: ReadonlyMap<string, { key: string; version: number }>
}

/**
 * Groups the calls of components with an `artifact` key across the path. An
 * edit changes the path, so versions follow the branch.
 */
function getChatArtifacts(
  path: readonly ChatArtifactMessage[],
  components: readonly { definition: AnyChatComponent }[] | undefined
): ChatArtifacts {
  const byKey = new Map<string, ChatArtifactVersion[]>()
  const byStep = new Map<string, { key: string; version: number }>()
  if (components?.length) {
    for (const message of path) {
      if (message.role !== "assistant" || !message.run) continue
      for (const step of flattenSteps(message.run.steps)) {
        if (!isCall(step) && !isData(step)) continue
        const definition = matchChatComponent(step, components)?.definition as
          ChatComponent | undefined
        if (!definition?.artifact) continue
        const input = (isData(step) ? step.data : step.input) ?? {}
        const output = isCall(step) ? step.output : undefined
        const key = definition.artifact({
          input: input,
          output: output,
          status: step.status,
        })
        if (!key) continue
        const versions = byKey.get(key) ?? []
        versions.push({
          version: versions.length + 1,
          messageId: message.id,
          step,
        })
        byKey.set(key, versions)
        byStep.set(step.id, { key, version: versions.length })
      }
    }
  }
  return {
    byKey: new Map(
      [...byKey].map(([key, versions]) => [key, { key, versions }])
    ),
    byStep,
  }
}

/** The UI's own artifact state: which one the panel shows. Not stored. */
type ChatArtifactUi = { panel?: { key: string; version?: number } }

/** What a step's card shows. */
type ChatArtifactView =
  /** A later call in the same turn has the card. */
  | { state: "merged"; key: string }
  /** The card, whole: the newest version, or the newest in its turn. */
  | { state: "current"; key: string; version: number; versions: number }
  /** An older version in an earlier turn: one line with Show. */
  | { state: "replaced"; key: string; version: number; latest: number }
  /** The newest version, shown in the panel: one line with Return. */
  | { state: "elsewhere"; key: string; version: number; where: "panel" }

/**
 * Where a step's artifact shows: calls with one key in one turn merge into
 * the turn's last call, the newest turn's card is whole, older turns fold,
 * and a key open in the panel leaves a line in its place.
 */
function getArtifactView(
  artifacts: ChatArtifacts,
  stepId: string,
  ui: ChatArtifactUi = {}
): ChatArtifactView | undefined {
  const entry = artifacts.byStep.get(stepId)
  if (!entry) return undefined
  const { key, version } = entry
  const { versions } = artifacts.byKey.get(key)!
  const self = versions[version - 1]!
  const next = versions[version]
  if (next && next.messageId === self.messageId) return { state: "merged", key }
  const latest = versions.length
  const isNewestTurn = versions[latest - 1]!.messageId === self.messageId
  if (!isNewestTurn) return { state: "replaced", key, version, latest }
  if (ui.panel?.key === key)
    return { state: "elsewhere", key, version, where: "panel" }
  return { state: "current", key, version, versions: latest }
}

// ── askUser ─────────────────────────────────────────────────────────────────

type AskUserInput = {
  question: string
  options?: readonly { id?: string; label: string; description?: string }[]
}

/**
 * The built-in question: the agent asks, the composer becomes the question,
 * and the person's answer is the tool's result.
 */
const askUser = defineChatComponent({
  name: "askUser",
  title: "Question",
  description:
    "Ask the person a question when you need their choice to go on. Offer options when there are a few clear ones.",
  input: {
    type: "object",
    properties: {
      question: {
        type: "string",
        description: "The question, in one sentence.",
      },
      options: {
        type: "array",
        items: {
          type: "object",
          properties: { id: { type: "string" }, label: { type: "string" } },
          required: ["label"],
        },
      },
    },
    required: ["question"],
  },
  mode: "ask",
  placement: "composer",
  text: ({ input, output }) => {
    const question = String((input as AskUserInput).question ?? "")
    const answer =
      typeof output === "string" || typeof output === "number"
        ? String(output)
        : output !== undefined
          ? JSON.stringify(output)
          : undefined
    return answer !== undefined ? `${question} ${answer}` : question
  },
})

/** The question an `askUser` call (or a step with its own) puts in the composer. */
function getChainQuestion(step: ChatCallStep): ChatQuestion | undefined {
  if (step.question) return step.question
  if (!matchesDefinition(step, askUser as unknown as ChatComponent))
    return undefined
  const input = asRecord(step.input) as Partial<AskUserInput>
  if (typeof input.question !== "string") return undefined
  return {
    prompt: input.question,
    ...(Array.isArray(input.options)
      ? {
          options: input.options.map((option, index) => ({
            id: option.id ?? String(index),
            label: option.label,
            ...(option.description ? { description: option.description } : {}),
          })),
        }
      : {}),
  }
}

/**
 * Calls a component that asks (`askUser`) carry their question, so a chain's
 * header counts them as asking rather than as tools at work.
 */
function markChatQuestions<Step extends ChatStep>(
  steps: readonly Step[],
  components: readonly { definition: AnyChatComponent }[] | undefined
): readonly Step[] {
  if (!components?.length) return steps
  let changed = false
  const next = steps.map((step) => {
    if (!isCall(step) || step.question !== undefined) return step
    if (matchChatComponent(step, components)?.definition.mode !== "ask") {
      return step
    }
    changed = true
    return { ...step, question: getChainQuestion(step) ?? { prompt: "" } }
  })
  return changed ? next : steps
}

export {
  askUser,
  markChatQuestions,
  getArtifactView,
  getChatArtifacts,
  defineChatComponent,
  getChainQuestion,
  getChatComponentFallback,
  getChatComponentGuide,
  getChatComponentPlacement,
  getChatComponentState,
  getChatReferenceId,
  joinChatReferences,
  splitChatReferences,
  getSafeUrl,
  matchChatComponent,
  parseChatReferences,
  toAiSdkTools,
  getMcpProgress,
  toChatReferenceText,
  toJsonSchema,
  toMcpTools,
  validateChatInput,
  type AnyChatComponent,
  type AskUserInput,
  type ChatArtifact,
  type ChatArtifactMessage,
  type ChatArtifactUi,
  type ChatArtifactVersion,
  type ChatArtifactView,
  type ChatArtifacts,
  type ChatCallStep,
  type ChatDataStep,
  type ChatQuestion,
  type ChatStep,
  type ChatComponent,
  type ChatComponentDisplay,
  type ChatComponentEntry,
  type ChatComponentMode,
  type ChatComponentOptions,
  type ChatComponentPlacement,
  type ChatComponentProgress,
  type ChatComponentSize,
  type ChatComponentState,
  type ChatReference,
  type ChatSchema,
  type DeepPartial,
  type JsonSchemaObject,
  type StandardSchema,
}
