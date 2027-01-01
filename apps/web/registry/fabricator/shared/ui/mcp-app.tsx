"use client"

// MCP Apps host: an MCP server's own UI (a `ui://` page) in a sandboxed
// frame, themed with the app's tokens. McpApp is the frame; mcpAppComponent
// makes it a chat component that renders any call whose tool has a page.
//
// The frame never moves in the DOM, since a moved iframe reloads: full
// screen lifts it into the top layer in place.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/bases/__base__/lib/agent-status-model"
import {
  type ChatStep,
  defineChatComponent,
} from "@/registry/bases/__base__/lib/chat-component-model"
import {
  createMcpAppBridge,
  getMcpAppAllow,
  getMcpAppResourceUri,
  getMcpAppStyleVariables,
  getMcpToolTitle,
  MCP_APP_THEME_TOKENS,
  type McpAppBridge,
  type McpAppBridgeOptions,
  type McpAppCallToolResult,
  type McpAppDisplayMode,
  type McpAppHostContext,
  type McpAppPhase,
  type McpAppResource,
  type McpAppTool,
} from "@/registry/bases/__base__/lib/mcp-app-model"
import { getMcpAppSandboxPage } from "@/registry/bases/__base__/lib/mcp-app-sandbox"
import { isInDark } from "@/registry/bases/__base__/lib/portal-scope"
import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "@/registry/bases/__base__/ui/artifact"
import { Button } from "@/registry/bases/__base__/ui/button"
import type {
  ChatComponentItem,
  ChatComponentProps,
} from "@/registry/bases/__base__/ui/chat-component"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** The most an inline page grows before it scrolls inside. */
const INLINE_MAX_HEIGHT = 720
const INITIAL_HEIGHT = 160
const HOST_DISPLAYS: readonly McpAppDisplayMode[] = ["inline", "fullscreen"]

type McpAppProps = Omit<
  React.ComponentProps<"div">,
  "onError" | "results" | "resource" | "title"
> & {
  /** The page, from `resources/read` (see toMcpAppResource). */
  resource: McpAppResource | undefined
  /** The tool the call used, for the page's `toolInfo`. */
  tool?: McpAppTool
  /** The server's tools: the page may call those visible to the app. */
  tools?: readonly McpAppTool[]
  /** The arguments while the agent writes them. */
  partialInput?: Record<string, unknown>
  /** The complete arguments. */
  input?: Record<string, unknown>
  /** The call's result, as MCP returns it. */
  result?: McpAppCallToolResult
  status?: AgentStatus
  /** Why the call failed, when it did. */
  error?: string
  /**
   * The sandbox proxy page on a second origin (getMcpAppSandboxPage). Without
   * it the page runs in an opaque origin: no cookies or storage for it.
   */
  sandbox?: string
  /** The frame's accessible name. */
  title?: string
  /** How tall the page is, when you know it, so it loads at that height; 160 until it says. */
  initialHeight?: number
  onCallTool?: McpAppBridgeOptions["onCallTool"]
  onReadResource?: McpAppBridgeOptions["onReadResource"]
  /** What the page wants to say in the chat. Thread drafts it. */
  onMessage?: McpAppBridgeOptions["onMessage"]
  /** Opens a link the person confirmed. Default: a new tab. */
  onOpenLink?: (url: string) => void
  onModelContext?: McpAppBridgeOptions["onModelContext"]
  onDisplayChange?: (display: McpAppDisplayMode) => void
}

/** Reads the tokens in one style pass, through custom properties on a probe. */
function readTheme(
  root: HTMLElement
): Pick<McpAppHostContext, "theme" | "styles"> {
  const probe = document.createElement("div")
  probe.hidden = true
  MCP_APP_THEME_TOKENS.forEach((token, index) => {
    probe.style.setProperty(`--mcp-app-probe-${index}`, `var(${token})`)
  })
  root.appendChild(probe)
  const computed = getComputedStyle(probe)
  const values = new Map<string, string>(
    MCP_APP_THEME_TOKENS.map((token, index) => [
      token,
      computed.getPropertyValue(`--mcp-app-probe-${index}`),
    ])
  )
  const scheme = getComputedStyle(root).colorScheme
  probe.remove()
  const isDark = isInDark(root) || /^dark\b/.test(scheme)
  return {
    theme: isDark ? "dark" : "light",
    styles: {
      variables: getMcpAppStyleVariables((token) => values.get(token)),
    },
  }
}

const subscribeNever = () => () => {}

function useLatest<Value>(value: Value) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

function McpApp({
  resource,
  tool,
  tools,
  partialInput,
  input,
  result,
  status,
  error,
  sandbox,
  title = "App",
  initialHeight = INITIAL_HEIGHT,
  onCallTool,
  onReadResource,
  onMessage,
  onOpenLink,
  onModelContext,
  onDisplayChange,
  className,
  ...props
}: McpAppProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const frameRef = React.useRef<HTMLIFrameElement>(null)
  const exitRef = React.useRef<HTMLButtonElement>(null)
  const bridgeRef = React.useRef<McpAppBridge | null>(null)
  const [phase, setPhase] = React.useState<McpAppPhase>("loading")
  const [height, setHeight] = React.useState(initialHeight)
  const [display, setDisplay] = React.useState<McpAppDisplayMode>("inline")
  const [link, setLink] = React.useState<{
    url: string
    settle: (open: boolean) => void
  }>()
  const callbacks = useLatest({
    onCallTool,
    onReadResource,
    onMessage,
    onOpenLink,
    onModelContext,
    onDisplayChange,
  })
  const displayRef = useLatest(display)

  // The host's origin exists only in the browser; the frame waits for it.
  const hostOrigin = React.useSyncExternalStore(
    subscribeNever,
    () => window.location.origin,
    () => undefined
  )
  const sandboxOrigin = React.useMemo(
    () =>
      sandbox && hostOrigin ? new URL(sandbox, hostOrigin).origin : undefined,
    [sandbox, hostOrigin]
  )
  const src = React.useMemo(() => {
    if (!sandbox || !hostOrigin) return undefined
    const url = new URL(sandbox, hostOrigin)
    url.searchParams.set("host", hostOrigin)
    return url.toString()
  }, [sandbox, hostOrigin])
  const srcDoc = React.useMemo(
    () =>
      !sandbox && hostOrigin
        ? getMcpAppSandboxPage({
            hostOrigin,
            innerSandbox: "allow-scripts allow-forms",
          })
        : undefined,
    [sandbox, hostOrigin]
  )
  const [bridgeVersion, setBridgeVersion] = React.useState(0)

  const getContext = React.useCallback((): McpAppHostContext => {
    const root = rootRef.current
    const fullscreen = displayRef.current === "fullscreen"
    const width = root?.clientWidth ?? 0
    return {
      ...(root ? readTheme(root) : {}),
      displayMode: displayRef.current,
      availableDisplayModes: HOST_DISPLAYS,
      containerDimensions: fullscreen
        ? {
            width: window.innerWidth,
            height: frameRef.current?.clientHeight ?? window.innerHeight,
          }
        : { width, maxHeight: INLINE_MAX_HEIGHT },
      locale: navigator.language,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      platform: "web",
      deviceCapabilities: {
        touch: window.matchMedia("(pointer: coarse)").matches,
        hover: window.matchMedia("(hover: hover)").matches,
      },
    }
  }, [displayRef])

  const changeDisplay = React.useCallback(
    (next: McpAppDisplayMode) => {
      const granted = HOST_DISPLAYS.includes(next) ? next : "inline"
      setDisplay(granted)
      callbacks.current.onDisplayChange?.(granted)
      return granted
    },
    [callbacks]
  )

  // One bridge per page. Callbacks are read when called, so they can change.
  React.useEffect(() => {
    const frame = frameRef.current
    if (!resource || !frame) return
    const target = sandboxOrigin ?? "*"
    const bridge = createMcpAppBridge({
      post: (message) => frame.contentWindow?.postMessage(message, target),
      resource,
      tool,
      tools,
      context: getContext,
      onPhase: setPhase,
      onSizeChange: ({ height: next }) => {
        if (next !== undefined) setHeight(next)
      },
      onDisplayMode: changeDisplay,
      onCallTool: (call) => {
        const handler = callbacks.current.onCallTool
        if (!handler) throw new Error("This app can't call tools")
        return handler(call)
      },
      onReadResource: (read) => {
        const handler = callbacks.current.onReadResource
        if (!handler) throw new Error("This app can't read resources")
        return handler(read)
      },
      onMessage: (message) => {
        const handler = callbacks.current.onMessage
        if (!handler) throw new Error("Message sending denied")
        return handler(message)
      },
      onModelContext: (context) => callbacks.current.onModelContext?.(context),
      // Every link waits for the person.
      onOpenLink: (url) =>
        new Promise<void>((resolve, reject) => {
          setLink({
            url,
            settle: (open) => {
              setLink(undefined)
              if (!open) return reject(new Error("Link opening denied by user"))
              const handler = callbacks.current.onOpenLink
              if (handler) handler(url)
              else window.open(url, "_blank", "noopener,noreferrer")
              resolve()
            },
          })
        }),
    })
    bridgeRef.current = bridge
    setBridgeVersion((version) => version + 1)
    const onMessageEvent = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return
      if (sandboxOrigin && event.origin !== sandboxOrigin) return
      bridge.receive(event.data)
    }
    window.addEventListener("message", onMessageEvent)
    setPhase("loading")
    return () => {
      window.removeEventListener("message", onMessageEvent)
      void bridge.teardown("The app closed", 0)
      bridgeRef.current = null
    }
    // The page is the bridge's identity; tool lists rarely change mid-call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource?.uri, resource?.html, sandboxOrigin, src, srcDoc])

  // The call, as it goes. The bridge holds all of it until the page is ready.
  React.useEffect(() => {
    const bridge = bridgeRef.current
    if (!bridge) return
    if (partialInput && !input) bridge.partialInput(partialInput)
    if (input) bridge.input(input)
    if (result) bridge.result(result)
    else if (status === "error")
      bridge.result({
        isError: true,
        content: [{ type: "text", text: error ?? "The tool failed" }],
      })
    else if (status && isAgentStatusSettled(status) && status !== "success")
      bridge.cancel(status === "skipped" ? "Skipped" : "Cancelled")
  }, [partialInput, input, result, status, error, bridgeVersion])

  // The theme follows the page's: classes and data attributes on the root.
  React.useEffect(() => {
    if (phase !== "ready") return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() =>
        bridgeRef.current?.setContext(getContext())
      )
    }
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true })
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    media.addEventListener("change", update)
    const resize = new ResizeObserver(update)
    if (rootRef.current) resize.observe(rootRef.current)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resize.disconnect()
      media.removeEventListener("change", update)
    }
  }, [phase, getContext])

  // Full screen in place: the top layer, so the frame never reloads.
  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || display !== "fullscreen") return
    const returnTo =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    root.showPopover?.()
    exitRef.current?.focus()
    bridgeRef.current?.setContext(getContext())
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") changeDisplay("inline")
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      if (root.matches(":popover-open")) root.hidePopover()
      returnTo?.focus()
      bridgeRef.current?.setContext(getContext())
    }
  }, [display, getContext, changeDisplay])

  const isFullscreen = display === "fullscreen"
  const ready = phase === "ready" || phase === "closing"

  return (
    <div
      ref={rootRef}
      data-slot="mcp-app"
      data-display={display}
      data-phase={phase}
      data-border={resource?.meta?.prefersBorder === false ? "none" : undefined}
      popover={isFullscreen ? "manual" : undefined}
      aria-label={isFullscreen ? title : undefined}
      className={cn("cn-mcp-app group/mcp-app", className)}
      {...props}
    >
      {isFullscreen ? (
        <div data-slot="mcp-app-bar" className="cn-mcp-app-bar">
          <span className="cn-mcp-app-bar-title">{title}</span>
          <Button
            ref={exitRef}
            variant="ghost"
            size="sm"
            className="cn-mcp-app-exit"
            onClick={() => changeDisplay("inline")}
          >
            <IconPlaceholder
              lucide="MinimizeIcon"
              tabler="IconMinimize"
              hugeicons="ArrowShrink02Icon"
              phosphor="ArrowsInIcon"
              remixicon="RiContractLeftRightLine"
            />
            Exit full screen
          </Button>
        </div>
      ) : null}
      <div
        data-slot="mcp-app-viewport"
        className="cn-mcp-app-viewport"
        style={
          isFullscreen
            ? undefined
            : { height: Math.min(height, INLINE_MAX_HEIGHT) }
        }
      >
        {resource && hostOrigin ? (
          <iframe
            ref={frameRef}
            data-slot="mcp-app-frame"
            className="cn-mcp-app-frame"
            title={title}
            src={src}
            srcDoc={srcDoc}
            sandbox={
              sandbox
                ? "allow-scripts allow-same-origin allow-forms"
                : "allow-scripts"
            }
            allow={getMcpAppAllow(resource.meta?.permissions) || undefined}
            referrerPolicy="no-referrer"
          />
        ) : null}
        {!ready ? (
          <div
            data-slot="mcp-app-loading"
            aria-hidden
            className="cn-mcp-app-loading"
          />
        ) : null}
      </div>
      {link ? (
        <div
          role="alertdialog"
          aria-labelledby={`${title}-link`}
          data-slot="mcp-app-link"
          className="cn-mcp-app-link"
        >
          <p id={`${title}-link`} className="cn-mcp-app-link-text">
            Open{" "}
            <span className="cn-mcp-app-link-url">
              {new URL(link.url).host}
            </span>{" "}
            in a new tab?
          </p>
          <Button variant="ghost" size="sm" onClick={() => link.settle(false)}>
            Cancel
          </Button>
          <Button size="sm" autoFocus onClick={() => link.settle(true)}>
            Open link
          </Button>
        </div>
      ) : null}
    </div>
  )
}

// ── In a chat ───────────────────────────────────────────────────────────────

type McpAppComponentOptions = {
  /** The server's tools, from `tools/list`, with their `_meta.ui`. */
  tools: readonly McpAppTool[]
  /** The server's name, when its tools arrive as `mcp__<server>__<tool>`. */
  server?: string
  /** Reads a `ui://` page: `resources/read` through toMcpAppResource. */
  resolve: (uri: string) => Promise<McpAppResource | undefined>
  /** The page's own `tools/call`, through the app's MCP client. */
  callTool?: McpAppProps["onCallTool"]
  readResource?: McpAppProps["onReadResource"]
  onModelContext?: McpAppProps["onModelContext"]
  /** How tall the server's pages are, when you know it, so they load at that height. */
  initialHeight?: number
  sandbox?: string
}

function toolOf(
  step: { name?: string; server?: string },
  options: McpAppComponentOptions
) {
  if (!step.name) return undefined
  const mcp = /^mcp__(.+?)__(.+)$/.exec(step.name)
  if (mcp && options.server !== undefined && mcp[1] !== options.server)
    return undefined
  if (
    !mcp &&
    step.server !== undefined &&
    options.server !== undefined &&
    step.server !== options.server
  ) {
    return undefined
  }
  const name = mcp ? mcp[2] : step.name
  const tool = options.tools.find((item) => item.name === name)
  return tool && getMcpAppResourceUri(tool) ? tool : undefined
}

function asRecord(value: unknown) {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

/** A result as MCP's CallToolResult, whatever shape the adapter kept. */
function toCallToolResult(output: unknown): McpAppCallToolResult | undefined {
  if (output === undefined) return undefined
  const record = asRecord(output)
  if (
    record &&
    (Array.isArray(record.content) || "structuredContent" in record)
  ) {
    return record
  }
  return typeof output === "string"
    ? { content: [{ type: "text", text: output }] }
    : { content: [], structuredContent: output }
}

/**
 * A chat component for every call whose tool has a `ui://` page: give it to
 * Thread's `components` and the server's own UI renders in the chain.
 */
function mcpAppComponent(options: McpAppComponentOptions): ChatComponentItem {
  const pages = new Map<string, Promise<McpAppResource | undefined>>()
  const read = (uri: string) => {
    let page = pages.get(uri)
    if (!page) {
      page = options.resolve(uri)
      pages.set(uri, page)
      page.catch(() => pages.delete(uri))
    }
    return page
  }

  function McpAppCard(props: ChatComponentProps) {
    const tool = toolOf(props, options)
    const uri = getMcpAppResourceUri(tool)
    const [resource, setResource] = React.useState<McpAppResource>()
    const [failed, setFailed] = React.useState<string>()
    React.useEffect(() => {
      if (!uri) return
      let current = true
      read(uri).then(
        (page) => {
          if (!current) return
          if (page) setResource(page)
          else setFailed("The app's page is missing")
        },
        (reason: unknown) => {
          if (current)
            setFailed(
              reason instanceof Error
                ? reason.message
                : "The app's page didn't load"
            )
        }
      )
      return () => {
        current = false
      }
    }, [uri])
    const input = asRecord(props.input)
    return (
      <Artifact {...props} title={props.text}>
        <ArtifactHeader>
          <ArtifactIcon>
            <IconPlaceholder
              lucide="AppWindowIcon"
              tabler="IconAppWindow"
              hugeicons="BrowserIcon"
              phosphor="AppWindowIcon"
              remixicon="RiWindowLine"
            />
          </ArtifactIcon>
          <ArtifactTitle>{props.text}</ArtifactTitle>
          <ArtifactDescription>{failed}</ArtifactDescription>
        </ArtifactHeader>
        {failed ? null : (
          <ArtifactContent className="cn-mcp-app-content">
            <McpApp
              resource={resource}
              tool={tool}
              tools={options.tools}
              title={props.text}
              partialInput={props.inputComplete ? undefined : input}
              input={props.inputComplete ? input : undefined}
              result={
                isAgentStatusSettled(props.status)
                  ? toCallToolResult(props.output)
                  : undefined
              }
              status={props.status}
              error={props.error?.message}
              sandbox={options.sandbox}
              onCallTool={options.callTool}
              onReadResource={options.readResource}
              onModelContext={options.onModelContext}
              initialHeight={options.initialHeight}
              onMessage={
                props.draft ? ({ text }) => props.draft?.(text) : undefined
              }
            />
          </ArtifactContent>
        )}
      </Artifact>
    )
  }

  const titleOf = (name: string | undefined) => {
    const tool = toolOf({ name }, options)
    return tool ? getMcpToolTitle(tool) : "App"
  }
  const definition = defineChatComponent({
    name: "mcp-app",
    title: "App",
    server: options.server,
    match: (step: ChatStep) =>
      step.type === "tool" && toolOf(step, options) !== undefined,
    text: ({ name }) => titleOf(name),
  })
  return definition.render(McpAppCard)
}

export {
  McpApp,
  mcpAppComponent,
  type McpAppComponentOptions,
  type McpAppProps,
}
