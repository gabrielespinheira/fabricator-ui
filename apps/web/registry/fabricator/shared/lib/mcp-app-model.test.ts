import { describe, expect, it, vi } from "vitest"

import {
  createMcpAppBridge,
  getMcpAppAllow,
  getMcpAppCsp,
  getMcpAppResourceUri,
  getMcpAppStyleVariables,
  getMcpModelTools,
  getMcpToolTitle,
  MCP_APP_STYLE_VARIABLES,
  MCP_APP_THEME_TOKENS,
  type McpAppBridgeOptions,
  type McpAppMessage,
  type McpAppTool,
  toMcpAppResource,
  withMcpAppCsp,
} from "./mcp-app-model"

const showRoute: McpAppTool = {
  name: "show_route",
  _meta: { ui: { resourceUri: "ui://maps/route" } },
}
const refresh: McpAppTool = {
  name: "refresh_route",
  _meta: { ui: { resourceUri: "ui://maps/route", visibility: ["app"] } },
}
const plan: McpAppTool = {
  name: "plan_trip",
  _meta: { ui: { visibility: ["model"] } },
}

/** A host bridge wired to a fake View that records what it got. */
function setup(patch: Partial<McpAppBridgeOptions> = {}) {
  const posted: McpAppMessage[] = []
  const bridge = createMcpAppBridge({
    post: (message) => posted.push(message),
    resource: { uri: "ui://maps/route", html: "<p>Route</p>" },
    tool: showRoute,
    tools: [showRoute, refresh, plan],
    context: () => ({
      theme: "light",
      displayMode: "inline",
      availableDisplayModes: ["inline", "fullscreen"],
    }),
    ...patch,
  })
  let id = 0
  const view = {
    request(method: string, params: unknown = {}) {
      const requestId = ++id
      bridge.receive({ jsonrpc: "2.0", id: requestId, method, params })
      return requestId
    },
    notify(method: string, params: unknown = {}) {
      bridge.receive({ jsonrpc: "2.0", method, params })
    },
    async connect(modes = ["inline", "fullscreen"]) {
      view.request("ui/initialize", {
        appCapabilities: { availableDisplayModes: modes },
      })
      view.notify("ui/notifications/initialized")
      await Promise.resolve()
    },
  }
  const methods = () =>
    posted.map((message) => message.method ?? `reply:${message.id}`)
  const replyTo = async (requestId: number) => {
    await vi.waitFor(() =>
      expect(posted.some((m) => m.id === requestId && !m.method)).toBe(true)
    )
    return posted.find((m) => m.id === requestId && !m.method)!
  }
  return { bridge, posted, view, methods, replyTo }
}

describe("tools and resources", () => {
  it("reads the page from either _meta form, only for ui:// pages", () => {
    expect(getMcpAppResourceUri(showRoute)).toBe("ui://maps/route")
    expect(
      getMcpAppResourceUri({
        name: "x",
        _meta: { "ui/resourceUri": "ui://old/page" },
      })
    ).toBe("ui://old/page")
    expect(
      getMcpAppResourceUri({
        name: "x",
        _meta: { ui: { resourceUri: "https://evil" } },
      })
    ).toBeUndefined()
    expect(getMcpAppResourceUri(plan)).toBeUndefined()
  })

  it("names a tool for people by its title, or its name in words", () => {
    expect(getMcpToolTitle(showRoute)).toBe("Show route")
    expect(getMcpToolTitle({ name: "getForecast" })).toBe("Get forecast")
    expect(getMcpToolTitle({ name: "x", title: "Trip planner" })).toBe(
      "Trip planner"
    )
  })

  it("keeps app-only tools from the agent", () => {
    expect(
      getMcpModelTools([showRoute, refresh, plan]).map((tool) => tool.name)
    ).toEqual(["show_route", "plan_trip"])
  })

  it("takes the page from resources/read as text or base64", () => {
    const meta = { ui: { prefersBorder: true } }
    expect(
      toMcpAppResource({
        contents: [
          {
            uri: "ui://a",
            mimeType: "text/html;profile=mcp-app",
            text: "<p>Hi</p>",
            _meta: meta,
          },
        ],
      })
    ).toEqual({ uri: "ui://a", html: "<p>Hi</p>", meta: meta.ui })
    expect(
      toMcpAppResource({
        contents: [
          {
            uri: "ui://a",
            mimeType: "text/html;profile=mcp-app",
            blob: btoa("<p>Olá</p>".replace("á", "Ã¡")),
          },
        ],
      })?.html
    ).toBe("<p>Olá</p>")
    expect(
      toMcpAppResource({
        contents: [{ uri: "ui://a", mimeType: "text/html", text: "x" }],
      })
    ).toBeUndefined()
  })
})

describe("sandbox", () => {
  it("applies the spec's restrictive default without ui.csp", () => {
    const csp = getMcpAppCsp(undefined)
    expect(csp).toContain("default-src 'none'")
    expect(csp).toContain("script-src 'self' 'unsafe-inline'")
    expect(csp).toContain("img-src 'self' data:")
    expect(csp).toContain("connect-src 'none'")
    expect(csp).toContain("frame-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).toContain("object-src 'none'")
  })

  it("adds only the origins a page declares, dropping anything that isn't one", () => {
    const csp = getMcpAppCsp({
      connectDomains: ["https://api.maps.dev", "wss://live.maps.dev"],
      resourceDomains: [
        "https://*.cdn.dev",
        "'unsafe-eval'",
        "https://x.dev; script-src *",
      ],
      frameDomains: ["https://www.youtube.com"],
    })
    expect(csp).toContain(
      "connect-src https://api.maps.dev wss://live.maps.dev"
    )
    expect(csp).toContain(
      "script-src 'self' 'unsafe-inline' https://*.cdn.dev;"
    )
    expect(csp).toContain("frame-src https://www.youtube.com")
    expect(csp).not.toContain("unsafe-eval")
    expect(csp).not.toContain("script-src *")
  })

  it("puts the policy first in the page, after its doctype", () => {
    expect(
      withMcpAppCsp("<!DOCTYPE html><html></html>", "default-src 'none'")
    ).toBe(
      `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none'"><html></html>`
    )
    expect(withMcpAppCsp("<p>Hi</p>", "a")).toMatch(/^<meta [^>]+><p>Hi<\/p>$/)
  })

  it("allows only the permissions a page asks for", () => {
    expect(getMcpAppAllow({ camera: {}, clipboardWrite: {} })).toBe(
      "camera; clipboard-write"
    )
    expect(getMcpAppAllow(undefined)).toBe("")
  })
})

// McpUiStyleVariableKey, copied from the spec (2026-01-26).
const SPEC_VARIABLES = [
  "--color-background-primary",
  "--color-background-secondary",
  "--color-background-tertiary",
  "--color-background-inverse",
  "--color-background-ghost",
  "--color-background-info",
  "--color-background-danger",
  "--color-background-success",
  "--color-background-warning",
  "--color-background-disabled",
  "--color-text-primary",
  "--color-text-secondary",
  "--color-text-tertiary",
  "--color-text-inverse",
  "--color-text-info",
  "--color-text-danger",
  "--color-text-success",
  "--color-text-warning",
  "--color-text-disabled",
  "--color-text-ghost",
  "--color-border-primary",
  "--color-border-secondary",
  "--color-border-tertiary",
  "--color-border-inverse",
  "--color-border-ghost",
  "--color-border-info",
  "--color-border-danger",
  "--color-border-success",
  "--color-border-warning",
  "--color-border-disabled",
  "--color-ring-primary",
  "--color-ring-secondary",
  "--color-ring-inverse",
  "--color-ring-info",
  "--color-ring-danger",
  "--color-ring-success",
  "--color-ring-warning",
  "--font-sans",
  "--font-mono",
  "--font-weight-normal",
  "--font-weight-medium",
  "--font-weight-semibold",
  "--font-weight-bold",
  "--font-text-xs-size",
  "--font-text-sm-size",
  "--font-text-md-size",
  "--font-text-lg-size",
  "--font-heading-xs-size",
  "--font-heading-sm-size",
  "--font-heading-md-size",
  "--font-heading-lg-size",
  "--font-heading-xl-size",
  "--font-heading-2xl-size",
  "--font-heading-3xl-size",
  "--font-text-xs-line-height",
  "--font-text-sm-line-height",
  "--font-text-md-line-height",
  "--font-text-lg-line-height",
  "--font-heading-xs-line-height",
  "--font-heading-sm-line-height",
  "--font-heading-md-line-height",
  "--font-heading-lg-line-height",
  "--font-heading-xl-line-height",
  "--font-heading-2xl-line-height",
  "--font-heading-3xl-line-height",
  "--border-radius-xs",
  "--border-radius-sm",
  "--border-radius-md",
  "--border-radius-lg",
  "--border-radius-xl",
  "--border-radius-full",
  "--border-width-regular",
  "--shadow-hairline",
  "--shadow-sm",
  "--shadow-md",
  "--shadow-lg",
]

describe("theme", () => {
  it("gives every variable the spec lists a value, in light and dark", () => {
    const light: Record<string, string> = {
      "--background": "#fff",
      "--foreground": "#111",
    }
    const dark: Record<string, string> = {
      "--background": "#111",
      "--foreground": "#fff",
    }
    for (const tokens of [light, dark]) {
      const variables = getMcpAppStyleVariables((token) => tokens[token])
      expect(Object.keys(variables)).toEqual(MCP_APP_STYLE_VARIABLES)
      for (const value of Object.values(variables)) expect(value).not.toBe("")
    }
    expect(
      getMcpAppStyleVariables((token) => dark[token])[
        "--color-background-primary"
      ]
    ).toBe("#111")
    expect([...MCP_APP_STYLE_VARIABLES].sort()).toEqual(
      [...SPEC_VARIABLES].sort()
    )
  })

  it("reads native numbers as pixels, and weights and line heights bare", () => {
    const variables = getMcpAppStyleVariables((token) =>
      token === "--radius-card"
        ? 14
        : token === "--type-base-leading"
          ? 1.5
          : undefined
    )
    expect(variables["--border-radius-lg"]).toBe("14px")
    expect(variables["--font-text-md-line-height"]).toBe("1.5")
    expect(variables["--font-sans"]).toBe("system-ui, sans-serif")
    const named = getMcpAppStyleVariables((token) =>
      token === "--font-sans" ? '"Inter", "Inter Fallback"' : undefined
    )
    expect(named["--font-sans"]).toBe(
      '"Inter", "Inter Fallback", system-ui, sans-serif'
    )
    expect(named["--font-mono"]).toBe("ui-monospace, monospace")
    expect(MCP_APP_THEME_TOKENS).toContain("--background")
    expect(MCP_APP_THEME_TOKENS).not.toContain(undefined)
  })
})

describe("the bridge", () => {
  it("sends the page through the sandbox once the proxy is ready", () => {
    const { view, posted } = setup({
      resource: {
        uri: "ui://a",
        html: "<p>A</p>",
        meta: { csp: { connectDomains: ["https://a.dev"] } },
      },
    })
    view.notify("ui/notifications/sandbox-proxy-ready")
    expect(posted).toEqual([
      {
        jsonrpc: "2.0",
        method: "ui/notifications/sandbox-resource-ready",
        params: {
          html: "<p>A</p>",
          csp: { connectDomains: ["https://a.dev"] },
          permissions: undefined,
        },
      },
    ])
  })

  it("answers ui/initialize with the host's context, theme and the call", async () => {
    const { view, replyTo } = setup()
    const id = view.request("ui/initialize", { appCapabilities: {} })
    const reply = await replyTo(id)
    expect(reply.result).toMatchObject({
      protocolVersion: "2026-01-26",
      hostContext: {
        theme: "light",
        displayMode: "inline",
        toolInfo: { tool: showRoute },
      },
      hostCapabilities: { logging: {} },
    })
  })

  it("holds the call until initialized, then sends what's still true in order", async () => {
    const { bridge, view, methods } = setup()
    bridge.partialInput({ from: "Par" })
    bridge.partialInput({ from: "Paris" })
    bridge.input({ from: "Paris", to: "Lyon" })
    bridge.partialInput({ from: "ignored" })
    bridge.result({ content: [{ type: "text", text: "4h" }] })
    view.request("ui/initialize", {})
    await Promise.resolve()
    expect(methods()).toEqual(["reply:1"])
    view.notify("ui/notifications/initialized")
    expect(methods()).toEqual([
      "reply:1",
      "ui/notifications/tool-input",
      "ui/notifications/tool-result",
    ])
  })

  it("streams partial input once ready, and stops after the full input", async () => {
    const { bridge, view, posted } = setup()
    await view.connect()
    bridge.partialInput({ from: "Pa" })
    bridge.input({ from: "Paris" })
    bridge.partialInput({ from: "late" })
    expect(
      posted.filter((m) => m.method).map((m) => [m.method, m.params])
    ).toEqual([
      ["ui/notifications/tool-input-partial", { arguments: { from: "Pa" } }],
      ["ui/notifications/tool-input", { arguments: { from: "Paris" } }],
    ])
  })

  it("tells the page when the call is cancelled, even before its input", async () => {
    const { bridge, view, methods } = setup()
    await view.connect()
    bridge.cancel("Stopped by the person")
    bridge.result({ content: [] })
    expect(methods().filter((m) => m.startsWith("ui/"))).toEqual([
      "ui/notifications/tool-cancelled",
    ])
  })

  it("lets the page call only tools visible to the app", async () => {
    const onCallTool = vi.fn(async () => ({
      content: [{ type: "text", text: "ok" }],
    }))
    const { view, replyTo } = setup({ onCallTool })
    await view.connect()
    const allowed = await replyTo(
      view.request("tools/call", {
        name: "refresh_route",
        arguments: { x: 1 },
      })
    )
    expect(allowed.result).toEqual({ content: [{ type: "text", text: "ok" }] })
    expect(onCallTool).toHaveBeenCalledWith({
      name: "refresh_route",
      arguments: { x: 1 },
    })

    const modelOnly = await replyTo(
      view.request("tools/call", { name: "plan_trip" })
    )
    expect(modelOnly.error?.message).toMatch(/can't be called from the app/)
    const unknown = await replyTo(
      view.request("tools/call", { name: "delete_everything" })
    )
    expect(unknown.error).toBeDefined()
    expect(onCallTool).toHaveBeenCalledTimes(1)
  })

  it("grants only displays both sides support, and says which one it got", async () => {
    const onDisplayMode = vi.fn((mode) => mode)
    const { view, replyTo } = setup({ onDisplayMode })
    await view.connect(["inline", "fullscreen", "pip"])
    expect(
      (
        await replyTo(
          view.request("ui/request-display-mode", { mode: "fullscreen" })
        )
      ).result
    ).toEqual({
      mode: "fullscreen",
    })
    // The host has no pip: the page keeps its current display.
    expect(
      (await replyTo(view.request("ui/request-display-mode", { mode: "pip" })))
        .result
    ).toEqual({
      mode: "inline",
    })
    expect(onDisplayMode).toHaveBeenCalledTimes(1)
  })

  it("refuses a display the page didn't declare", async () => {
    const onDisplayMode = vi.fn((mode) => mode)
    const { view, replyTo } = setup({ onDisplayMode })
    await view.connect(["inline"])
    expect(
      (
        await replyTo(
          view.request("ui/request-display-mode", { mode: "fullscreen" })
        )
      ).result
    ).toEqual({
      mode: "inline",
    })
    expect(onDisplayMode).not.toHaveBeenCalled()
  })

  it("asks before opening a link, and refuses what isn't http", async () => {
    let allow = false
    const { view, replyTo } = setup({
      onOpenLink: async () => {
        if (!allow) throw new Error("Link opening denied by user")
      },
    })
    await view.connect()
    expect(
      (await replyTo(view.request("ui/open-link", { url: "https://maps.dev" })))
        .error?.message
    ).toBe("Link opening denied by user")
    allow = true
    expect(
      (await replyTo(view.request("ui/open-link", { url: "https://maps.dev" })))
        .result
    ).toEqual({})
    expect(
      (
        await replyTo(
          view.request("ui/open-link", { url: "javascript:alert(1)" })
        )
      ).error?.message
    ).toBe("Invalid URL")
  })

  it("turns a message into the app's callback and stores model context", async () => {
    const onMessage = vi.fn()
    const onModelContext = vi.fn()
    const { view, replyTo } = setup({ onMessage, onModelContext })
    await view.connect()
    await replyTo(
      view.request("ui/message", {
        role: "user",
        content: { type: "text", text: "Avoid tolls" },
      })
    )
    expect(onMessage).toHaveBeenCalledWith({
      role: "user",
      text: "Avoid tolls",
    })
    await replyTo(
      view.request("ui/update-model-context", {
        structuredContent: { stop: "Dijon" },
      })
    )
    expect(onModelContext).toHaveBeenCalledWith({
      content: undefined,
      structuredContent: { stop: "Dijon" },
    })
  })

  it("reports size changes as whole pixels, ignoring junk", () => {
    const onSizeChange = vi.fn()
    const { view } = setup({ onSizeChange })
    view.notify("ui/notifications/size-changed", {
      width: 320.4,
      height: "tall",
    })
    expect(onSizeChange).toHaveBeenCalledWith({ width: 321, height: undefined })
  })

  it("sends only what changed in the host's context, and nothing before ready", async () => {
    const { bridge, view, posted } = setup()
    bridge.setContext({ theme: "dark" })
    expect(posted).toEqual([])
    await view.connect()
    bridge.setContext({ theme: "light", displayMode: "inline" })
    bridge.setContext({ theme: "dark", displayMode: "inline" })
    const changes = posted.filter(
      (m) => m.method === "ui/notifications/host-context-changed"
    )
    expect(changes.map((m) => m.params)).toEqual([{ theme: "dark" }])
  })

  it("answers unknown requests with method-not-found and ping with nothing", async () => {
    const { view, replyTo } = setup()
    expect(
      (await replyTo(view.request("sampling/createMessage"))).error?.code
    ).toBe(-32601)
    expect((await replyTo(view.request("ping"))).result).toEqual({})
  })

  it("asks a ready page to save before teardown, and waits for its answer", async () => {
    const { bridge, view, posted } = setup()
    await view.connect()
    const closing = bridge.teardown("Closed by the person", 5000)
    expect(bridge.phase).toBe("closing")
    const request = posted.find((m) => m.method === "ui/resource-teardown")!
    expect(request.params).toEqual({ reason: "Closed by the person" })
    bridge.receive({ jsonrpc: "2.0", id: request.id, result: {} })
    await closing
    expect(bridge.phase).toBe("closed")
    // A closed bridge ignores the page.
    view.request("ping")
    expect(
      posted.filter(
        (m) => m.id !== undefined && !m.method && m.id !== request.id
      )
    ).toHaveLength(1)
  })

  it("closes a page that never got ready without asking it", async () => {
    const { bridge, posted } = setup()
    await bridge.teardown()
    expect(posted).toEqual([])
    expect(bridge.phase).toBe("closed")
  })

  it("gives up waiting on a page that never answers teardown", async () => {
    vi.useFakeTimers()
    const { bridge, view } = setup()
    await view.connect()
    const closing = bridge.teardown("closed", 1000)
    vi.advanceTimersByTime(1000)
    await closing
    expect(bridge.phase).toBe("closed")
    vi.useRealTimers()
  })
})
