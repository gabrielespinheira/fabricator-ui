import { describe, expect, it } from "vitest"

import {
  getMcpAppAllow,
  getMcpAppCsp,
  withMcpAppCsp,
  type McpAppCsp,
} from "./mcp-app-model"
import { getMcpAppSandboxPage, SANDBOX_SCRIPT } from "./mcp-app-sandbox"

const helpers = new Function(
  `${SANDBOX_SCRIPT}; return { buildCsp, allowOf, withCsp }`
)() as {
  buildCsp: (csp?: McpAppCsp) => string
  allowOf: (permissions?: object) => string
  withCsp: (html: string, csp: string) => string
}

/** Runs the proxy page's script in a fake window, with a fake parent and frame. */
function runProxy(
  options: Parameters<typeof getMcpAppSandboxPage>[0] = {},
  search = ""
) {
  const page = getMcpAppSandboxPage(options)
  const script = /<script>([\s\S]*)<\/script>/.exec(page)![1]!
  const listeners: ((event: {
    data: unknown
    source: unknown
    origin: string
  }) => void)[] = []
  const toParent: { data: unknown; target: string }[] = []
  const toFrame: unknown[] = []
  const frames: {
    attributes: Record<string, string>
    srcdoc?: string
    contentWindow: object
  }[] = []
  const parent = {
    postMessage: (data: unknown, target: string) =>
      toParent.push({ data, target }),
  }
  const window = {
    parent,
    addEventListener: (_: string, listener: (typeof listeners)[number]) =>
      listeners.push(listener),
  }
  const document = {
    createElement: () => {
      const frame = {
        attributes: {} as Record<string, string>,
        srcdoc: undefined as string | undefined,
        contentWindow: { postMessage: (data: unknown) => toFrame.push(data) },
        setAttribute(name: string, value: string) {
          frame.attributes[name] = value
        },
      }
      frames.push(frame)
      return frame
    },
    body: { appendChild: () => {} },
    documentElement: { style: {} as Record<string, string> },
  }
  new Function("window", "document", "location", "URLSearchParams", script)(
    window,
    document,
    { search },
    URLSearchParams
  )
  const dispatch = (
    data: unknown,
    source: unknown,
    origin = "https://app.dev"
  ) => listeners.forEach((listener) => listener({ data, source, origin }))
  const scheme = () => document.documentElement.style.colorScheme
  return { toParent, toFrame, frames, parent, dispatch, scheme }
}

describe("the proxy's own CSP code", () => {
  it("builds the same policy as getMcpAppCsp", () => {
    const cases: (McpAppCsp | undefined)[] = [
      undefined,
      {},
      { connectDomains: ["https://api.dev", "wss://live.dev"] },
      {
        resourceDomains: [
          "https://*.cdn.dev",
          "'unsafe-eval'",
          "https://x.dev; script-src *",
        ],
      },
      {
        frameDomains: ["https://www.youtube.com"],
        baseUriDomains: ["https://cdn.dev"],
      },
    ]
    for (const csp of cases)
      expect(helpers.buildCsp(csp)).toBe(getMcpAppCsp(csp))
  })

  it("allows and injects the same way as the host's helpers", () => {
    const permissions = { camera: {}, geolocation: {}, clipboardWrite: {} }
    expect(helpers.allowOf(permissions)).toBe(getMcpAppAllow(permissions))
    for (const html of [
      "<!doctype html><p>A</p>",
      "<p>B</p>",
      '  <!DOCTYPE html>\n<html lang="en">',
    ]) {
      expect(helpers.withCsp(html, `default-src 'none'; x "y"`)).toBe(
        withMcpAppCsp(html, `default-src 'none'; x "y"`)
      )
    }
  })
})

describe("the proxy page", () => {
  it("says it's ready to the host's origin only", () => {
    const { toParent } = runProxy({}, "?host=https%3A%2F%2Fapp.dev")
    expect(toParent).toEqual([
      {
        data: {
          jsonrpc: "2.0",
          method: "ui/notifications/sandbox-proxy-ready",
          params: {},
        },
        target: "https://app.dev",
      },
    ])
  })

  it("refuses to run without the host's origin", () => {
    expect(() => runProxy()).toThrow(/needs the host's origin/)
  })

  it("loads the page once, under its CSP, with its permissions", () => {
    const { dispatch, frames, parent } = runProxy({
      hostOrigin: "https://app.dev",
    })
    const ready = {
      jsonrpc: "2.0",
      method: "ui/notifications/sandbox-resource-ready",
      params: {
        html: "<p>Route</p>",
        csp: { connectDomains: ["https://api.dev"] },
        permissions: { camera: {} },
      },
    }
    dispatch(ready, parent)
    dispatch(ready, parent)
    expect(frames).toHaveLength(1)
    expect(frames[0]!.attributes).toMatchObject({
      sandbox: "allow-scripts allow-same-origin allow-forms",
      allow: "camera",
    })
    expect(frames[0]!.srcdoc).toBe(
      withMcpAppCsp(
        "<p>Route</p>",
        getMcpAppCsp({ connectDomains: ["https://api.dev"] })
      )
    )
  })

  it("ignores a host message from another origin", () => {
    const { dispatch, frames, parent } = runProxy({
      hostOrigin: "https://app.dev",
    })
    dispatch(
      {
        jsonrpc: "2.0",
        method: "ui/notifications/sandbox-resource-ready",
        params: { html: "<p>x</p>" },
      },
      parent,
      "https://evil.dev"
    )
    expect(frames).toHaveLength(0)
  })

  it("passes messages both ways, except the sandbox's own", () => {
    const { dispatch, frames, parent, toFrame, toParent } = runProxy({
      hostOrigin: "https://app.dev",
    })
    dispatch(
      {
        jsonrpc: "2.0",
        method: "ui/notifications/sandbox-resource-ready",
        params: { html: "<p>x</p>" },
      },
      parent
    )
    const view = frames[0]!.contentWindow
    const init = { jsonrpc: "2.0", id: 1, method: "ui/initialize", params: {} }
    dispatch(init, view, "null")
    dispatch(
      { jsonrpc: "2.0", method: "ui/notifications/sandbox-proxy-ready" },
      view,
      "null"
    )
    dispatch({ hello: "not json-rpc" }, view, "null")
    expect(toParent.map((m) => m.data)).toEqual([
      {
        jsonrpc: "2.0",
        method: "ui/notifications/sandbox-proxy-ready",
        params: {},
      },
      init,
    ])
    const reply = { jsonrpc: "2.0", id: 1, result: {} }
    dispatch(reply, parent)
    dispatch(
      {
        jsonrpc: "2.0",
        method: "ui/notifications/sandbox-resource-ready",
        params: {},
      },
      parent
    )
    expect(toFrame).toEqual([reply])
    // A stranger (another frame) reaches neither side.
    dispatch({ jsonrpc: "2.0", method: "ui/message" }, {}, "null")
    expect(toParent).toHaveLength(2)
  })

  it("takes the theme it passes on, so the frames' schemes match", () => {
    const run = runProxy({ hostOrigin: "https://app.dev" })
    run.dispatch(
      {
        jsonrpc: "2.0",
        method: "ui/notifications/sandbox-resource-ready",
        params: { html: "<p/>" },
      },
      run.parent
    )
    run.dispatch(
      { jsonrpc: "2.0", id: 1, result: { hostContext: { theme: "dark" } } },
      run.parent
    )
    expect(run.scheme()).toBe("dark")
    run.dispatch(
      {
        jsonrpc: "2.0",
        method: "ui/notifications/host-context-changed",
        params: { theme: "light" },
      },
      run.parent
    )
    expect(run.scheme()).toBe("light")
  })

  it("keeps a page from closing the proxy's script early", () => {
    expect(getMcpAppSandboxPage().match(/<\/script>/gi)).toHaveLength(1)
  })
})
