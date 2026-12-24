import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import type {
  McpAppCallToolResult,
  McpAppResource,
  McpAppTool,
} from "@/registry/fabricator/shared/lib/mcp-app-model"
import { McpApp } from "@/registry/native/ui/mcp-app"
import { Text } from "@/registry/native/ui/text"

// A deploys server's tools: the agent calls deploy_status, and its page may
// call refresh_status, which only the app sees.
const tools: McpAppTool[] = [
  {
    name: "deploy_status",
    _meta: { ui: { resourceUri: "ui://deploys/status" } },
  },
  {
    name: "refresh_status",
    _meta: { ui: { resourceUri: "ui://deploys/status", visibility: ["app"] } },
  },
]

function status(live: number): McpAppCallToolResult {
  return {
    content: [{ type: "text", text: `web v2.14.0: ${live} of 3 regions live` }],
    structuredContent: { version: "v2.14.0", live, total: 3 },
  }
}

// The server's page, as `resources/read` returns it.
const page: McpAppResource = {
  uri: "ui://deploys/status",
  html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
  :root { color-scheme: light dark; }
  html, body { margin: 0; background: transparent; }
  body { font: var(--font-text-md-size, 16px)/1.45 var(--font-sans, system-ui, sans-serif); color: var(--color-text-primary, #171717); padding: 12px; }
  b { font-weight: var(--font-weight-semibold, 600); }
  .muted { color: var(--color-text-secondary, #666); }
  .bar { height: 6px; margin: 10px 0 12px; border-radius: 9999px; background: var(--color-background-secondary, #eee); overflow: hidden; }
  .bar > i { display: block; height: 100%; width: 0; background: var(--color-ring-success, #16a34a); transition: width .4s; }
  button { font: inherit; color: inherit; border: 1px solid var(--color-border-primary, #ddd); background: var(--color-background-primary, #fff); border-radius: var(--border-radius-sm, 8px); padding: 6px 12px; margin: 0 6px 6px 0; }
</style></head><body>
<div><b>web</b> <span class="muted" id="label">Starting the check…</span></div>
<div class="bar"><i id="fill"></i></div>
<button id="refresh">Refresh</button><button id="ask">Ask what's left</button><button id="dash">Dashboard</button>
<script>
  var id = 0, pending = new Map();
  function request(method, params) { var i = ++id; parent.postMessage({ jsonrpc: "2.0", id: i, method: method, params: params }, "*"); return new Promise(function (ok, no) { pending.set(i, { ok: ok, no: no }); }); }
  function render(r) { var d = r && r.structuredContent; if (!d) return; label.textContent = d.version + " · " + d.live + " of " + d.total + " regions live"; fill.style.width = (100 * d.live / d.total) + "%"; }
  function apply(c) { var v = (c && c.styles && c.styles.variables) || {}; for (var k in v) document.documentElement.style.setProperty(k, v[k]); if (c && c.theme) document.documentElement.style.colorScheme = c.theme; }
  addEventListener("message", function (e) {
    var m = e.data; if (!m || m.jsonrpc !== "2.0") return;
    if (m.id !== undefined && !m.method) { var p = pending.get(m.id); pending.delete(m.id); if (p) m.error ? p.no(m.error) : p.ok(m.result); return; }
    if (m.method === "ui/notifications/tool-input") label.textContent = "Checking " + m.params.arguments.service + "…";
    if (m.method === "ui/notifications/tool-result") render(m.params);
    if (m.method === "ui/notifications/host-context-changed") apply(m.params);
  });
  refresh.onclick = function () { request("tools/call", { name: "refresh_status", arguments: {} }).then(render); };
  ask.onclick = function () { request("ui/message", { role: "user", content: { type: "text", text: "Which regions are still rolling out?" } }).catch(function () {}); };
  dash.onclick = function () { request("ui/open-link", { url: "https://example.com/deploys/web" }).catch(function () {}); };
  new ResizeObserver(function () { parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/size-changed", params: { width: document.body.offsetWidth, height: document.body.offsetHeight } }, "*"); }).observe(document.body);
  request("ui/initialize", { protocolVersion: "2026-01-26", appCapabilities: { availableDisplayModes: ["inline"] } }).then(function (r) { apply(r.hostContext); parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/initialized" }, "*"); });
</script></body></html>`,
}

function McpAppExample() {
  const live = React.useRef(1)
  const [said, setSaid] = React.useState<string>()
  const [result] = React.useState(() => status(1))
  return (
    <ExampleWrapper fit>
      <Example title="A server's page">
        <View className="gap-3 self-stretch">
          <View className="overflow-hidden rounded-xl border border-border">
            <McpApp
              title="Deploy status"
              resource={page}
              tool={tools[0]}
              tools={tools}
              input={{ service: "web" }}
              result={result}
              status="success"
              onCallTool={async () => {
                live.current = Math.min(3, live.current + 1)
                return status(live.current)
              }}
              onMessage={({ text }) => setSaid(text)}
            />
          </View>
          <Text className="text-muted-foreground">
            {said
              ? `The page asked to say: "${said}"`
              : "Refresh, ask or open the dashboard."}
          </Text>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { McpAppExample }
