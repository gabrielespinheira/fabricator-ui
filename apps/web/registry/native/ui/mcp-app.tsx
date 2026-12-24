// MCP Apps host: an MCP server's own UI (a `ui://` page) in a WebView,
// themed with the app's tokens. McpApp is the frame; mcpAppComponent makes
// it a chat component that renders any call whose tool has a page.
//
// The same bridge as the website. The spec's proxy page is for web hosts:
// here the WebView is the sandbox, the page's policy is first in its
// document, and navigation away from it is refused. The page stays inline:
// a WebView moved into a sheet would reload.
import * as React from "react"
import { AppWindowIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Alert, Linking, View } from "react-native"
import Animated from "react-native-reanimated"
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview"
import { useCSSVariable, useUniwind } from "uniwind"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import {
  type ChatStep,
  defineChatComponent,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import {
  createMcpAppBridge,
  getMcpAppCsp,
  getMcpAppResourceUri,
  getMcpAppStyleVariables,
  getMcpToolTitle,
  MCP_APP_THEME_TOKENS,
  type McpAppBridge,
  type McpAppBridgeOptions,
  type McpAppCallToolResult,
  type McpAppHostContext,
  type McpAppMessage,
  type McpAppPhase,
  type McpAppResource,
  type McpAppTool,
  withMcpAppCsp,
} from "@/registry/fabricator/shared/lib/mcp-app-model"
import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "@/registry/native/ui/artifact"
import type {
  ChatComponentItem,
  ChatComponentProps,
} from "@/registry/native/ui/chat-component"
import { usePulse } from "@/registry/native/ui/skeleton"

type FrameHandle = { injectJavaScript: (script: string) => void }

// react-native-webview 14 types its class as `WebViewProps & P` with
// `P = undefined`, which TypeScript reads as no props at all.
const Frame = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<FrameHandle> }
>

/** The most an inline page grows before it scrolls inside. */
const INLINE_MAX_HEIGHT = 720
const INITIAL_HEIGHT = 160

/**
 * Runs before the page: the page posts to `window.parent`, which is the page
 * itself in a WebView, so its JSON-RPC goes to the app instead.
 */
const BRIDGE_SCRIPT = `(function () {
  var post = window.postMessage.bind(window);
  window.postMessage = function (data, target) {
    if (data && data.jsonrpc === "2.0" && !data.__host) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
      return;
    }
    post(data, target);
  };
})(); true;`

type McpAppProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The page, from `resources/read` (see toMcpAppResource). */
  resource: McpAppResource | undefined
  /** The tool the call used, for the page's `toolInfo`. */
  tool?: McpAppTool
  /** The server's tools: the page may call those visible to the app. */
  tools?: readonly McpAppTool[]
  partialInput?: Record<string, unknown>
  input?: Record<string, unknown>
  /** The call's result, as MCP returns it. */
  result?: McpAppCallToolResult
  status?: AgentStatus
  error?: string
  /** The frame's accessible name. */
  title?: string
  /** How tall the page is, when you know it, so it loads at that height; 160 until it says. */
  initialHeight?: number
  onCallTool?: McpAppBridgeOptions["onCallTool"]
  onReadResource?: McpAppBridgeOptions["onReadResource"]
  /** What the page wants to say in the chat. Thread drafts it. */
  onMessage?: McpAppBridgeOptions["onMessage"]
  /** Opens a link the person confirmed. Default: the system browser. */
  onOpenLink?: (url: string) => void
  onModelContext?: McpAppBridgeOptions["onModelContext"]
}

function useLatest<Value>(value: Value) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

/** The spec's variables from the native theme, and its scheme. */
function useMcpAppTheme(): Pick<McpAppHostContext, "theme" | "styles"> {
  const { theme } = useUniwind()
  const values = useCSSVariable(MCP_APP_THEME_TOKENS)
  const key = values.map(String).join("|")
  return React.useMemo(() => {
    const read = new Map<string, unknown>(
      MCP_APP_THEME_TOKENS.map((token, index) => [token, values[index]])
    )
    return {
      theme: theme === "dark" ? "dark" : "light",
      styles: {
        variables: getMcpAppStyleVariables((token) => {
          const value = read.get(token)
          return typeof value === "number" || typeof value === "string"
            ? value
            : undefined
        }),
      },
    }
    // The joined values change only with the theme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, theme])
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
  title = "App",
  initialHeight = INITIAL_HEIGHT,
  onCallTool,
  onReadResource,
  onMessage,
  onOpenLink,
  onModelContext,
  className,
  ...props
}: McpAppProps) {
  const webViewRef = React.useRef<FrameHandle>(null)
  const bridgeRef = React.useRef<McpAppBridge | null>(null)
  const [phase, setPhase] = React.useState<McpAppPhase>("loading")
  const [height, setHeight] = React.useState(initialHeight)
  const [width, setWidth] = React.useState(0)
  const [bridgeVersion, setBridgeVersion] = React.useState(0)
  const callbacks = useLatest({
    onCallTool,
    onReadResource,
    onMessage,
    onOpenLink,
    onModelContext,
  })
  const theme = useMcpAppTheme()
  const contextRef = useLatest<McpAppHostContext>({
    ...theme,
    displayMode: "inline",
    availableDisplayModes: ["inline"],
    containerDimensions: { width, maxHeight: INLINE_MAX_HEIGHT },
    platform: "mobile",
    deviceCapabilities: { touch: true, hover: false },
  })
  const pulse = usePulse(phase !== "ready")

  const html = React.useMemo(
    () =>
      resource
        ? withMcpAppCsp(resource.html, getMcpAppCsp(resource.meta?.csp))
        : undefined,
    [resource]
  )

  React.useEffect(() => {
    if (!resource) return
    const bridge = createMcpAppBridge({
      // The page hears the host as a message from its parent: itself.
      post: (message: McpAppMessage) => {
        const data = JSON.stringify({ ...message, __host: true })
        webViewRef.current?.injectJavaScript(
          `window.dispatchEvent(new MessageEvent("message", { data: ${data}, source: window })); true;`
        )
      },
      resource,
      tool,
      tools,
      context: () => contextRef.current,
      onPhase: setPhase,
      onSizeChange: ({ height: next }) => {
        if (next !== undefined) setHeight(next)
      },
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
          Alert.alert("Open link?", new URL(url).host, [
            {
              text: "Cancel",
              style: "cancel",
              onPress: () => reject(new Error("Link opening denied by user")),
            },
            {
              text: "Open link",
              onPress: () => {
                const handler = callbacks.current.onOpenLink
                if (handler) handler(url)
                else void Linking.openURL(url)
                resolve()
              },
            },
          ])
        }),
    })
    bridgeRef.current = bridge
    setBridgeVersion((version) => version + 1)
    setPhase("loading")
    return () => {
      void bridge.teardown("The app closed", 0)
      bridgeRef.current = null
    }
    // The page is the bridge's identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource?.uri, resource?.html])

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

  // A theme or width change reaches a ready page.
  React.useEffect(() => {
    if (phase === "ready") bridgeRef.current?.setContext(contextRef.current)
  }, [phase, theme, width, contextRef])

  const onMessageEvent = React.useCallback((event: WebViewMessageEvent) => {
    try {
      bridgeRef.current?.receive(JSON.parse(event.nativeEvent.data))
    } catch {
      // Not JSON: not the protocol.
    }
  }, [])

  return (
    <View
      data-slot="mcp-app"
      data-phase={phase}
      className={cn("cn-mcp-app", className)}
      style={{ height: Math.min(height, INLINE_MAX_HEIGHT) }}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
      {...props}
    >
      {html ? (
        <Frame
          ref={webViewRef}
          accessibilityLabel={title}
          source={{ html }}
          originWhitelist={["about:*"]}
          injectedJavaScriptBeforeContentLoaded={BRIDGE_SCRIPT}
          onMessage={onMessageEvent}
          // The page never navigates away: links go through ui/open-link.
          onShouldStartLoadWithRequest={(request) =>
            request.url === "about:blank" ||
            request.url.startsWith("about:srcdoc")
          }
          javaScriptCanOpenWindowsAutomatically={false}
          setSupportMultipleWindows={false}
          scrollEnabled={height > INLINE_MAX_HEIGHT}
          // A transparent page shows the card behind it.
          style={{ flex: 1, backgroundColor: "transparent" }}
          containerStyle={{ flex: 1, backgroundColor: "transparent" }}
          // Native pages need no cookies of the app's.
          incognito
        />
      ) : null}
      {phase !== "ready" && phase !== "closing" ? (
        <Animated.View
          data-slot="mcp-app-loading"
          pointerEvents="none"
          className="cn-mcp-app-loading"
          style={pulse}
        />
      ) : null}
    </View>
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
  callTool?: McpAppProps["onCallTool"]
  readResource?: McpAppProps["onReadResource"]
  onModelContext?: McpAppProps["onModelContext"]
  /** How tall the server's pages are, when you know it, so they load at that height. */
  initialHeight?: number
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

function toCallToolResult(output: unknown): McpAppCallToolResult | undefined {
  if (output === undefined) return undefined
  const record = asRecord(output)
  if (
    record &&
    (Array.isArray(record.content) || "structuredContent" in record)
  ) {
    return record as McpAppCallToolResult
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
            <AppWindowIcon />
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
