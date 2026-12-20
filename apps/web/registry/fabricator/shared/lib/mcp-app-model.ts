// An MCP Apps host, without a frame: the ext-apps spec (2026-01-26) as a
// bridge that takes the View's JSON-RPC messages and posts the host's. The
// web component posts through a sandbox proxy iframe, the native one through
// a WebView; both drive this same model.
// https://github.com/modelcontextprotocol/ext-apps

const MCP_APP_PROTOCOL_VERSION = "2026-01-26"
const MCP_APP_MIME_TYPE = "text/html;profile=mcp-app"

// ── Tools and resources ─────────────────────────────────────────────────────

type McpAppVisibility = "model" | "app"

type McpAppTool = {
  name: string
  /** The tool's name for people, when the server gives one. */
  title?: string
  description?: string
  inputSchema?: unknown
  _meta?: {
    ui?: { resourceUri?: string; visibility?: readonly McpAppVisibility[] }
    /** Deprecated before GA, still read. */
    "ui/resourceUri"?: string
    [key: string]: unknown
  }
}

type McpAppCsp = {
  connectDomains?: readonly string[]
  resourceDomains?: readonly string[]
  frameDomains?: readonly string[]
  baseUriDomains?: readonly string[]
}

type McpAppPermissions = {
  camera?: object
  microphone?: object
  geolocation?: object
  clipboardWrite?: object
}

type McpAppResourceMeta = {
  csp?: McpAppCsp
  permissions?: McpAppPermissions
  domain?: string
  prefersBorder?: boolean
}

/** A `ui://` page as the host renders it, from `resources/read`. */
type McpAppResource = {
  uri: string
  html: string
  meta?: McpAppResourceMeta
}

/** The page a tool renders with, in either `_meta` form. */
function getMcpAppResourceUri(tool: McpAppTool | undefined) {
  const uri = tool?._meta?.ui?.resourceUri ?? tool?._meta?.["ui/resourceUri"]
  return typeof uri === "string" && uri.startsWith("ui://") ? uri : undefined
}

/** A tool's name for people: its `title`, or `deploy_status` as "Deploy status". */
function getMcpToolTitle(tool: McpAppTool) {
  if (tool.title) return tool.title
  const words = tool.name
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Who may call a tool. Both, unless it says otherwise. */
function getMcpToolVisibility(tool: McpAppTool): readonly McpAppVisibility[] {
  return tool._meta?.ui?.visibility ?? ["model", "app"]
}

/** The tools the agent sees: never one only the app may call. */
function getMcpModelTools<Tool extends McpAppTool>(tools: readonly Tool[]) {
  return tools.filter((tool) => getMcpToolVisibility(tool).includes("model"))
}

type McpResourceContents = {
  uri: string
  mimeType?: string
  text?: string
  blob?: string
  _meta?: { ui?: McpAppResourceMeta; [key: string]: unknown }
}

/**
 * The page from a `resources/read` result. Undefined when it isn't an MCP App
 * page: a URI outside `ui://` or another MIME type.
 */
function toMcpAppResource(read: {
  contents: readonly McpResourceContents[]
}): McpAppResource | undefined {
  const content = read.contents.find(
    (item) =>
      item.uri.startsWith("ui://") && item.mimeType === MCP_APP_MIME_TYPE
  )
  if (!content) return undefined
  const html =
    content.text ??
    (content.blob !== undefined ? decodeBase64(content.blob) : undefined)
  if (html === undefined) return undefined
  return { uri: content.uri, html, meta: content._meta?.ui }
}

function decodeBase64(value: string) {
  const bytes = Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

// ── Sandbox: CSP and permissions ────────────────────────────────────────────

/**
 * An origin a page may name: a scheme, a host with an optional `*.` and an
 * optional port. Anything else (a quote, a `;`, a keyword) could loosen the
 * policy, so it's dropped.
 */
const ORIGIN =
  /^(https|wss|http|ws):\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$/i

function origins(list: readonly string[] | undefined) {
  return (list ?? []).filter((origin) => ORIGIN.test(origin))
}

/**
 * The page's Content Security Policy, from `ui.csp`. Without it, the spec's
 * restrictive default: no network, no outside resources, no frames.
 */
function getMcpAppCsp(csp: McpAppCsp | undefined) {
  const resources = origins(csp?.resourceDomains)
  const connect = origins(csp?.connectDomains)
  const frames = origins(csp?.frameDomains)
  const bases = origins(csp?.baseUriDomains)
  const join = (...parts: string[]) => parts.filter(Boolean).join(" ")
  return [
    "default-src 'none'",
    `script-src ${join("'self' 'unsafe-inline'", ...resources)}`,
    `style-src ${join("'self' 'unsafe-inline'", ...resources)}`,
    `img-src ${join("'self' data:", ...resources)}`,
    `font-src ${join("'self' data:", ...resources)}`,
    `media-src ${join("'self' data:", ...resources)}`,
    `connect-src ${connect.length ? connect.join(" ") : "'none'"}`,
    `frame-src ${frames.length ? frames.join(" ") : "'none'"}`,
    `base-uri ${bases.length ? bases.join(" ") : "'self'"}`,
    "object-src 'none'",
  ].join("; ")
}

const PERMISSION_FEATURES = {
  camera: "camera",
  microphone: "microphone",
  geolocation: "geolocation",
  clipboardWrite: "clipboard-write",
} as const

/** The frame's `allow` attribute for the permissions a page asks for. */
function getMcpAppAllow(permissions: McpAppPermissions | undefined) {
  if (!permissions) return ""
  return (Object.keys(PERMISSION_FEATURES) as (keyof McpAppPermissions)[])
    .filter((key) => permissions[key])
    .map((key) => PERMISSION_FEATURES[key])
    .join("; ")
}

/**
 * The page with its policy as the first thing in it, after the doctype, so
 * nothing in the page runs before the policy applies.
 */
function withMcpAppCsp(html: string, csp: string) {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, "&quot;")}">`
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)
  return doctype
    ? `${doctype[0]}${meta}${html.slice(doctype[0].length)}`
    : `${meta}${html}`
}

// ── Theme ───────────────────────────────────────────────────────────────────

/**
 * The spec's variables, each from a Fabricator token (`--name`) or a literal.
 * A token the platform can't read falls back to the literal after it.
 */
const MCP_APP_STYLE_TOKENS = {
  "--color-background-primary": ["--background", "#ffffff"],
  "--color-background-secondary": ["--muted", "#f5f5f5"],
  "--color-background-tertiary": ["--accent", "#ebebeb"],
  "--color-background-inverse": ["--foreground", "#171717"],
  "--color-background-ghost": [undefined, "transparent"],
  "--color-background-info": ["--info-surface-1", "#eef4ff"],
  "--color-background-danger": ["--destructive-surface-1", "#fff0ee"],
  "--color-background-success": ["--success-surface-1", "#edfaf1"],
  "--color-background-warning": ["--warning-surface-1", "#fff8e6"],
  "--color-background-disabled": ["--muted", "#f5f5f5"],
  "--color-text-primary": ["--foreground", "#171717"],
  "--color-text-secondary": ["--muted-foreground", "#666666"],
  "--color-text-tertiary": ["--muted-foreground", "#666666"],
  "--color-text-inverse": ["--background", "#ffffff"],
  "--color-text-info": ["--info-text", "#1d4ed8"],
  "--color-text-danger": ["--destructive-text", "#c2261d"],
  "--color-text-success": ["--success-text", "#16723b"],
  "--color-text-warning": ["--warning-text", "#8a5a00"],
  "--color-text-disabled": ["--muted-foreground", "#666666"],
  "--color-text-ghost": ["--muted-foreground", "#666666"],
  "--color-border-primary": ["--border", "#e5e5e5"],
  "--color-border-secondary": ["--border", "#e5e5e5"],
  "--color-border-tertiary": ["--input", "#e5e5e5"],
  "--color-border-inverse": ["--foreground", "#171717"],
  "--color-border-ghost": [undefined, "transparent"],
  "--color-border-info": ["--info-border", "#93b4f5"],
  "--color-border-danger": ["--destructive-border", "#f3a49c"],
  "--color-border-success": ["--success-border", "#8fd3a8"],
  "--color-border-warning": ["--warning-border", "#e8c06a"],
  "--color-border-disabled": ["--border", "#e5e5e5"],
  "--color-ring-primary": ["--ring", "#a3a3a3"],
  "--color-ring-secondary": ["--ring", "#a3a3a3"],
  "--color-ring-inverse": ["--background", "#ffffff"],
  "--color-ring-info": ["--info", "#2563eb"],
  "--color-ring-danger": ["--destructive", "#dc2626"],
  "--color-ring-success": ["--success", "#16a34a"],
  "--color-ring-warning": ["--warning", "#d97706"],
  "--font-sans": ["--font-sans", "system-ui, sans-serif"],
  "--font-mono": ["--font-mono", "ui-monospace, monospace"],
  "--font-weight-normal": [undefined, "400"],
  "--font-weight-medium": ["--font-weight-medium", "500"],
  "--font-weight-semibold": ["--font-weight-semibold", "600"],
  "--font-weight-bold": [undefined, "700"],
  "--font-text-xs-size": ["--type-xs-size", "12px"],
  "--font-text-sm-size": ["--type-sm-size", "14px"],
  "--font-text-md-size": ["--type-base-size", "16px"],
  "--font-text-lg-size": ["--type-lg-size", "18px"],
  "--font-heading-xs-size": ["--type-h6-size", "14px"],
  "--font-heading-sm-size": ["--type-h5-size", "16px"],
  "--font-heading-md-size": ["--type-h4-size", "18px"],
  "--font-heading-lg-size": ["--type-h3-size", "20px"],
  "--font-heading-xl-size": ["--type-h2-size", "24px"],
  "--font-heading-2xl-size": ["--type-h1-size", "30px"],
  "--font-heading-3xl-size": ["--type-page-size", "36px"],
  "--font-text-xs-line-height": ["--type-xs-leading", "1.4"],
  "--font-text-sm-line-height": ["--type-sm-leading", "1.45"],
  "--font-text-md-line-height": ["--type-base-leading", "1.5"],
  "--font-text-lg-line-height": ["--type-lg-leading", "1.5"],
  "--font-heading-xs-line-height": ["--type-h6-leading", "1.4"],
  "--font-heading-sm-line-height": ["--type-h5-leading", "1.35"],
  "--font-heading-md-line-height": ["--type-h4-leading", "1.3"],
  "--font-heading-lg-line-height": ["--type-h3-leading", "1.25"],
  "--font-heading-xl-line-height": ["--type-h2-leading", "1.2"],
  "--font-heading-2xl-line-height": ["--type-h1-leading", "1.15"],
  "--font-heading-3xl-line-height": ["--type-page-leading", "1.1"],
  "--border-radius-xs": ["--radius-mark", "4px"],
  "--border-radius-sm": ["--radius-control", "8px"],
  "--border-radius-md": ["--radius-surface", "10px"],
  "--border-radius-lg": ["--radius-card", "14px"],
  "--border-radius-xl": ["--radius-panel", "18px"],
  "--border-radius-full": [undefined, "9999px"],
  "--border-width-regular": [undefined, "1px"],
  "--shadow-hairline": ["--shadow-1", "0 0 0 1px rgb(0 0 0 / 0.08)"],
  "--shadow-sm": ["--shadow-2", "0 1px 2px rgb(0 0 0 / 0.08)"],
  "--shadow-md": ["--shadow-4", "0 4px 12px rgb(0 0 0 / 0.1)"],
  "--shadow-lg": ["--shadow-6", "0 12px 32px rgb(0 0 0 / 0.14)"],
} as const satisfies Record<string, readonly [string | undefined, string]>

type McpAppStyleVariable = keyof typeof MCP_APP_STYLE_TOKENS

/** Every variable the spec standardises, in its order. */
const MCP_APP_STYLE_VARIABLES = Object.keys(
  MCP_APP_STYLE_TOKENS
) as McpAppStyleVariable[]

/** The tokens to read, for a platform that reads them in one batch. */
const MCP_APP_THEME_TOKENS = [
  ...new Set(
    Object.values(MCP_APP_STYLE_TOKENS)
      .map(([token]) => token)
      .filter(
        (token): token is NonNullable<typeof token> => token !== undefined
      )
  ),
]

const GENERIC_FAMILY =
  /\b(sans-serif|serif|monospace|system-ui|ui-sans-serif|ui-monospace|cursive|fantasy)\b/

/**
 * A family list ends with a generic family, so a page that can't load the
 * app's font (a sandbox loads none) draws the system's instead of a serif.
 */
function withGenericFamily(name: McpAppStyleVariable, value: string) {
  if (name !== "--font-sans" && name !== "--font-mono") return value
  if (GENERIC_FAMILY.test(value)) return value
  return name === "--font-mono"
    ? `${value}, ui-monospace, monospace`
    : `${value}, system-ui, sans-serif`
}

/**
 * The spec's variables in the current theme. `read` resolves a token to a
 * value the page can use (a colour, a length); a number reads as pixels.
 */
function getMcpAppStyleVariables(
  read: (token: string) => string | number | undefined
): Record<McpAppStyleVariable, string> {
  const variables = {} as Record<McpAppStyleVariable, string>
  for (const name of MCP_APP_STYLE_VARIABLES) {
    const [token, fallback] = MCP_APP_STYLE_TOKENS[name]
    const raw = token ? read(token) : undefined
    const value =
      typeof raw === "number"
        ? name.includes("line-height") || name.includes("weight")
          ? String(raw)
          : `${raw}px`
        : raw?.trim()
    variables[name] = withGenericFamily(name, value || fallback)
  }
  return variables
}

// ── The bridge ──────────────────────────────────────────────────────────────

type McpAppDisplayMode = "inline" | "fullscreen" | "pip"

type McpAppHostContext = {
  theme?: "light" | "dark"
  styles?: {
    variables?: Partial<Record<McpAppStyleVariable, string>>
    css?: { fonts?: string }
  }
  displayMode?: McpAppDisplayMode
  availableDisplayModes?: readonly McpAppDisplayMode[]
  containerDimensions?: {
    width?: number
    maxWidth?: number
    height?: number
    maxHeight?: number
  }
  locale?: string
  timeZone?: string
  userAgent?: string
  platform?: "web" | "desktop" | "mobile"
  deviceCapabilities?: { touch?: boolean; hover?: boolean }
  safeAreaInsets?: { top: number; right: number; bottom: number; left: number }
}

type JsonRpcId = string | number

type McpAppMessage = {
  jsonrpc: "2.0"
  id?: JsonRpcId
  method?: string
  params?: unknown
  result?: unknown
  error?: { code: number; message: string; data?: unknown }
}

type McpAppCallToolResult = {
  content?: readonly unknown[]
  structuredContent?: unknown
  isError?: boolean
  _meta?: unknown
}

type McpAppPhase = "loading" | "connecting" | "ready" | "closing" | "closed"

type McpAppBridgeOptions = {
  /** Posts a message to the frame: the sandbox proxy, or the WebView. */
  post: (message: McpAppMessage) => void
  /** The page and its policy. */
  resource: McpAppResource
  /** The call that showed the page, for `toolInfo`. */
  tool?: McpAppTool
  /** The server's tools, to check what the page may call. */
  tools?: readonly McpAppTool[]
  /** The host's context when the page asks for it. */
  context: () => McpAppHostContext
  hostInfo?: { name: string; version: string }
  /** The page's own `tools/call`, already checked against `visibility`. */
  onCallTool?: (call: {
    name: string
    arguments?: Record<string, unknown>
  }) => Promise<McpAppCallToolResult>
  onReadResource?: (read: { uri: string }) => Promise<unknown>
  /** `ui/message`: what the page wants to say in the chat. Throw to refuse. */
  onMessage?: (message: { role: "user"; text: string }) => void | Promise<void>
  /** `ui/open-link`. Throw (or reject) when the person declines. */
  onOpenLink?: (url: string) => void | Promise<void>
  onModelContext?: (context: {
    content?: readonly unknown[]
    structuredContent?: Record<string, unknown>
  }) => void
  /** A display the page asked for; returns the one it got. */
  onDisplayMode?: (mode: McpAppDisplayMode) => McpAppDisplayMode
  onSizeChange?: (size: { width?: number; height?: number }) => void
  onLog?: (entry: unknown) => void
  onPhase?: (phase: McpAppPhase) => void
}

const METHOD_NOT_FOUND = -32601
const INVALID_PARAMS = -32602
const REFUSED = -32000

function isMessage(value: unknown): value is McpAppMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { jsonrpc?: unknown }).jsonrpc === "2.0"
  )
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

/**
 * One page's session. Feed it what the frame posts (`receive`) and what the
 * call does (`input`, `result`, `cancel`); it answers the page, holds
 * everything until the page says `initialized`, and sends only what's still
 * true then: the latest partial input, the input, the result.
 */
function createMcpAppBridge(options: McpAppBridgeOptions) {
  let phase: McpAppPhase = "loading"
  let appModes: readonly McpAppDisplayMode[] | undefined
  let lastContext: McpAppHostContext | undefined
  let nextId = 1
  const pending = new Map<JsonRpcId, (message: McpAppMessage) => void>()

  // The call's state, sent in order once the page is ready.
  let partial: Record<string, unknown> | undefined
  let input: Record<string, unknown> | undefined
  let inputSent = false
  let outcome:
    | { type: "result"; result: McpAppCallToolResult }
    | { type: "cancelled"; reason: string }
    | undefined
  let outcomeSent = false

  const setPhase = (next: McpAppPhase) => {
    if (phase === next) return
    phase = next
    options.onPhase?.(next)
  }
  const notify = (method: string, params: unknown) =>
    options.post({ jsonrpc: "2.0", method, params })
  const reply = (id: JsonRpcId, result: unknown) =>
    options.post({ jsonrpc: "2.0", id, result })
  const fail = (id: JsonRpcId, code: number, message: string) =>
    options.post({ jsonrpc: "2.0", id, error: { code, message } })

  function flush() {
    if (phase !== "ready") return
    if (!inputSent && input === undefined && partial !== undefined) {
      notify("ui/notifications/tool-input-partial", { arguments: partial })
      partial = undefined
    }
    if (!inputSent && input !== undefined) {
      notify("ui/notifications/tool-input", { arguments: input })
      inputSent = true
      partial = undefined
    }
    // A result needs its input first; a cancel can come at any time.
    if (
      !outcomeSent &&
      outcome &&
      (inputSent || outcome.type === "cancelled")
    ) {
      if (outcome.type === "result") {
        notify("ui/notifications/tool-result", outcome.result)
      } else {
        notify("ui/notifications/tool-cancelled", { reason: outcome.reason })
      }
      outcomeSent = true
    }
  }

  function hostCapabilities() {
    const csp = options.resource.meta?.csp
    return {
      openLinks: options.onOpenLink ? {} : undefined,
      serverTools: options.onCallTool ? {} : undefined,
      serverResources: options.onReadResource ? {} : undefined,
      logging: {},
      sandbox: {
        permissions: options.resource.meta?.permissions,
        csp: csp
          ? {
              connectDomains: origins(csp.connectDomains),
              resourceDomains: origins(csp.resourceDomains),
              frameDomains: origins(csp.frameDomains),
              baseUriDomains: origins(csp.baseUriDomains),
            }
          : undefined,
      },
    }
  }

  function currentMode() {
    return lastContext?.displayMode ?? options.context().displayMode ?? "inline"
  }

  async function handleRequest(
    message: McpAppMessage & { id: JsonRpcId; method: string }
  ) {
    const params = (message.params ?? {}) as Record<string, unknown>
    switch (message.method) {
      case "ui/initialize": {
        const capabilities = params.appCapabilities as
          | { availableDisplayModes?: McpAppDisplayMode[] }
          | undefined
        appModes = capabilities?.availableDisplayModes
        lastContext = options.context()
        setPhase("connecting")
        reply(message.id, {
          protocolVersion: MCP_APP_PROTOCOL_VERSION,
          hostInfo: options.hostInfo ?? {
            name: "fabricator-ui",
            version: "1.0.0",
          },
          hostCapabilities: hostCapabilities(),
          hostContext: {
            ...lastContext,
            ...(options.tool ? { toolInfo: { tool: options.tool } } : {}),
          },
        })
        return
      }
      case "ping":
        reply(message.id, {})
        return
      case "tools/call": {
        const name = params.name
        if (typeof name !== "string") {
          fail(message.id, INVALID_PARAMS, "tools/call needs a tool name")
          return
        }
        const tool = options.tools?.find((item) => item.name === name)
        if (!tool || !getMcpToolVisibility(tool).includes("app")) {
          fail(message.id, REFUSED, `${name} can't be called from the app`)
          return
        }
        if (!options.onCallTool) {
          fail(message.id, METHOD_NOT_FOUND, "This host doesn't call tools")
          return
        }
        try {
          const result = await options.onCallTool({
            name,
            arguments: params.arguments as Record<string, unknown> | undefined,
          })
          reply(message.id, result)
        } catch (error) {
          fail(message.id, REFUSED, errorMessage(error, "The tool call failed"))
        }
        return
      }
      case "resources/read": {
        if (!options.onReadResource || typeof params.uri !== "string") {
          fail(message.id, METHOD_NOT_FOUND, "This host doesn't read resources")
          return
        }
        try {
          reply(message.id, await options.onReadResource({ uri: params.uri }))
        } catch (error) {
          fail(message.id, REFUSED, errorMessage(error, "The read failed"))
        }
        return
      }
      case "ui/open-link": {
        const url = params.url
        if (typeof url !== "string" || !/^https?:\/\//i.test(url)) {
          fail(message.id, INVALID_PARAMS, "Invalid URL")
          return
        }
        if (!options.onOpenLink) {
          fail(message.id, REFUSED, "Link opening denied")
          return
        }
        try {
          await options.onOpenLink(url)
          reply(message.id, {})
        } catch (error) {
          fail(
            message.id,
            REFUSED,
            errorMessage(error, "Link opening denied by user")
          )
        }
        return
      }
      case "ui/message": {
        const content = params.content as
          | { type?: string; text?: unknown }
          | undefined
        if (content?.type !== "text" || typeof content.text !== "string") {
          fail(message.id, INVALID_PARAMS, "Invalid message format")
          return
        }
        if (!options.onMessage) {
          fail(message.id, REFUSED, "Message sending denied")
          return
        }
        try {
          await options.onMessage({ role: "user", text: content.text })
          reply(message.id, {})
        } catch (error) {
          fail(
            message.id,
            REFUSED,
            errorMessage(error, "Message sending denied")
          )
        }
        return
      }
      case "ui/request-display-mode": {
        const mode = params.mode as McpAppDisplayMode
        const hostModes = options.context().availableDisplayModes ?? ["inline"]
        const allowed =
          hostModes.includes(mode) &&
          (appModes === undefined || appModes.includes(mode))
        const next =
          allowed && options.onDisplayMode
            ? options.onDisplayMode(mode)
            : currentMode()
        reply(message.id, { mode: next })
        return
      }
      case "ui/update-model-context": {
        options.onModelContext?.({
          content: params.content as readonly unknown[] | undefined,
          structuredContent: params.structuredContent as
            | Record<string, unknown>
            | undefined,
        })
        reply(message.id, {})
        return
      }
      default:
        fail(message.id, METHOD_NOT_FOUND, `${message.method} isn't supported`)
    }
  }

  function handleNotification(method: string, params: unknown) {
    switch (method) {
      case "ui/notifications/sandbox-proxy-ready": {
        const { html, meta } = options.resource
        notify("ui/notifications/sandbox-resource-ready", {
          html,
          csp: meta?.csp,
          permissions: meta?.permissions,
        })
        return
      }
      case "ui/notifications/initialized":
        if (phase !== "connecting") return
        setPhase("ready")
        flush()
        return
      case "ui/notifications/size-changed": {
        const size = (params ?? {}) as { width?: unknown; height?: unknown }
        const clean = (value: unknown) =>
          typeof value === "number" && Number.isFinite(value) && value >= 0
            ? Math.ceil(value)
            : undefined
        options.onSizeChange?.({
          width: clean(size.width),
          height: clean(size.height),
        })
        return
      }
      case "notifications/message":
        options.onLog?.(params)
        return
      default:
    }
  }

  return {
    get phase() {
      return phase
    },
    /** A message from the frame; anything that isn't JSON-RPC is ignored. */
    receive(data: unknown) {
      if (!isMessage(data) || phase === "closed") return
      if (data.method === undefined) {
        if (data.id !== undefined) {
          const resolve = pending.get(data.id)
          pending.delete(data.id)
          resolve?.(data)
        }
        return
      }
      if (data.id !== undefined) {
        void handleRequest(
          data as McpAppMessage & { id: JsonRpcId; method: string }
        )
      } else {
        handleNotification(data.method, data.params)
      }
    },
    /** Streams the arguments while the agent writes them. */
    partialInput(args: Record<string, unknown>) {
      if (inputSent || input !== undefined) return
      partial = args
      flush()
    },
    input(args: Record<string, unknown>) {
      if (input !== undefined) return
      input = args
      flush()
    },
    result(result: McpAppCallToolResult) {
      if (outcome) return
      outcome = { type: "result", result }
      flush()
    },
    cancel(reason = "Cancelled") {
      if (outcome) return
      outcome = { type: "cancelled", reason }
      flush()
    },
    /** Sends what changed (theme, display, size) once the page is ready. */
    setContext(next: McpAppHostContext) {
      if (phase !== "ready") return
      const previous = lastContext ?? {}
      const changed = Object.fromEntries(
        Object.entries(next).filter(
          ([key, value]) =>
            JSON.stringify(previous[key as keyof McpAppHostContext]) !==
            JSON.stringify(value)
        )
      )
      lastContext = { ...previous, ...next }
      if (Object.keys(changed).length > 0) {
        notify("ui/notifications/host-context-changed", changed)
      }
    },
    /**
     * Asks the page to save its work before it goes, waiting up to `timeout`
     * ms for its answer. A page that never got ready just closes.
     */
    teardown(reason = "closed", timeout = 1000): Promise<void> {
      if (phase === "closed" || phase === "closing") return Promise.resolve()
      if (phase !== "ready") {
        setPhase("closed")
        return Promise.resolve()
      }
      setPhase("closing")
      const id = `teardown-${nextId++}`
      return new Promise<void>((resolve) => {
        const done = () => {
          pending.delete(id)
          setPhase("closed")
          resolve()
        }
        const timer = setTimeout(done, timeout)
        pending.set(id, () => {
          clearTimeout(timer)
          done()
        })
        options.post({
          jsonrpc: "2.0",
          id,
          method: "ui/resource-teardown",
          params: { reason },
        })
      })
    },
  }
}

type McpAppBridge = ReturnType<typeof createMcpAppBridge>

export {
  createMcpAppBridge,
  getMcpAppAllow,
  getMcpAppCsp,
  getMcpAppResourceUri,
  getMcpAppStyleVariables,
  getMcpModelTools,
  getMcpToolTitle,
  getMcpToolVisibility,
  MCP_APP_MIME_TYPE,
  MCP_APP_PROTOCOL_VERSION,
  MCP_APP_STYLE_VARIABLES,
  MCP_APP_THEME_TOKENS,
  toMcpAppResource,
  withMcpAppCsp,
  type McpAppBridge,
  type McpAppBridgeOptions,
  type McpAppCallToolResult,
  type McpAppCsp,
  type McpAppDisplayMode,
  type McpAppHostContext,
  type McpAppMessage,
  type McpAppPermissions,
  type McpAppPhase,
  type McpAppResource,
  type McpAppResourceMeta,
  type McpAppStyleVariable,
  type McpAppTool,
  type McpAppVisibility,
}
