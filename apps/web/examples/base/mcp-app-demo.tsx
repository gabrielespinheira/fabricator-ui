"use client"

import * as React from "react"

import type {
  McpAppCallToolResult,
  McpAppResource,
  McpAppTool,
} from "@/styles/base-fabricator/lib/mcp-app-model"
import { McpApp } from "@/styles/base-fabricator/ui/mcp-app"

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

type Region = {
  name: string
  state: "live" | "rolling" | "slow"
  latency: number
}

function status(tick: number): McpAppCallToolResult {
  const regions: Region[] = [
    { name: "us-east", state: "live", latency: 42 + (tick % 3) },
    {
      name: "eu-west",
      state: tick > 0 ? "live" : "slow",
      latency: tick > 0 ? 58 : 212,
    },
    { name: "ap-south", state: tick > 1 ? "live" : "rolling", latency: 96 },
  ]
  return {
    content: [
      {
        type: "text",
        text: `web v2.14.0: ${regions.filter((r) => r.state === "live").length} of 3 regions live`,
      },
    ],
    structuredContent: { service: "web", version: "v2.14.0", regions },
  }
}

// The server's page, as `resources/read` returns it. It speaks the MCP Apps
// protocol by hand and themes itself from the host's variables.
const page: McpAppResource = {
  uri: "ui://deploys/status",
  meta: { prefersBorder: false },
  html: `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  :root { color-scheme: light dark; }
  html, body { margin: 0; background: transparent; }
  body { font: var(--font-text-sm-size, 14px)/var(--font-text-sm-line-height, 1.45) var(--font-sans, system-ui, sans-serif); color: var(--color-text-primary, #171717); padding: 12px; }
  header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 10px; }
  h1 { font-size: var(--font-text-md-size, 16px); font-weight: var(--font-weight-semibold, 600); margin: 0; }
  .muted { color: var(--color-text-secondary, #666); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: var(--border-radius-md, 10px); background: var(--color-background-secondary, #f5f5f5); }
  .dot { width: 8px; height: 8px; border-radius: 9999px; background: var(--color-ring-success, #16a34a); }
  [data-state=rolling] .dot { background: var(--color-ring-info, #2563eb); }
  [data-state=slow] .dot { background: var(--color-ring-warning, #d97706); }
  .name { flex: 1; font-weight: var(--font-weight-medium, 500); }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  button { font: inherit; color: inherit; cursor: pointer; border: var(--border-width-regular, 1px) solid var(--color-border-primary, #e5e5e5); background: var(--color-background-primary, #fff); border-radius: var(--border-radius-sm, 8px); padding: 4px 10px; }
  button:focus-visible { outline: 2px solid var(--color-ring-primary, #a3a3a3); outline-offset: 2px; }
  .skeleton { height: 108px; border-radius: var(--border-radius-md, 10px); background: var(--color-background-secondary, #f5f5f5); }
</style>
</head>
<body>
<header><h1>Deploys</h1><span class="muted" id="summary">Waiting for the call…</span></header>
<div id="list"><div class="skeleton"></div></div>
<div class="actions">
  <button id="refresh">Refresh</button>
  <button id="ask">Ask why eu-west was slow</button>
  <button id="full">Full screen</button>
  <button id="dash">Open dashboard</button>
</div>
<script>
  var id = 0, pending = new Map(), mode = "inline";
  function request(method, params) {
    var i = ++id;
    parent.postMessage({ jsonrpc: "2.0", id: i, method: method, params: params || {} }, "*");
    return new Promise(function (resolve, reject) { pending.set(i, { resolve: resolve, reject: reject }); });
  }
  function notify(method, params) { parent.postMessage({ jsonrpc: "2.0", method: method, params: params || {} }, "*"); }
  function apply(context) {
    if (!context) return;
    var vars = (context.styles && context.styles.variables) || {};
    for (var key in vars) document.documentElement.style.setProperty(key, vars[key]);
    if (context.theme) document.documentElement.style.colorScheme = context.theme;
    if (context.displayMode) { mode = context.displayMode; full.textContent = mode === "fullscreen" ? "Exit full screen" : "Full screen"; }
  }
  function render(result) {
    var data = result && result.structuredContent;
    if (!data) return;
    summary.textContent = data.service + " " + data.version;
    list.innerHTML = "<ul>" + data.regions.map(function (r) {
      return '<li data-state="' + r.state + '"><span class="dot"></span><span class="name">' + r.name + '</span><span class="muted">' + r.state + " · " + r.latency + " ms</span></li>";
    }).join("") + "</ul>";
  }
  addEventListener("message", function (event) {
    var m = event.data;
    if (!m || m.jsonrpc !== "2.0") return;
    if (m.id !== undefined && !m.method) {
      var p = pending.get(m.id); pending.delete(m.id);
      if (p) m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      return;
    }
    if (m.method === "ui/notifications/tool-input") summary.textContent = "Checking " + m.params.arguments.service + "…";
    if (m.method === "ui/notifications/tool-result") render(m.params);
    if (m.method === "ui/notifications/host-context-changed") apply(m.params);
    if (m.method === "ui/resource-teardown") parent.postMessage({ jsonrpc: "2.0", id: m.id, result: {} }, "*");
  });
  refresh.onclick = function () { request("tools/call", { name: "refresh_status", arguments: {} }).then(render); };
  ask.onclick = function () { request("ui/message", { role: "user", content: { type: "text", text: "Why was eu-west slow during the v2.14.0 rollout?" } }).catch(function () {}); };
  full.onclick = function () { request("ui/request-display-mode", { mode: mode === "fullscreen" ? "inline" : "fullscreen" }).then(function (r) { apply({ displayMode: r.mode }); }); };
  dash.onclick = function () { request("ui/open-link", { url: "https://example.com/deploys/web" }).catch(function () {}); };
  new ResizeObserver(function () {
    notify("ui/notifications/size-changed", { width: document.body.offsetWidth, height: document.body.offsetHeight });
  }).observe(document.body);
  request("ui/initialize", { protocolVersion: "2026-01-26", appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] }, clientInfo: { name: "deploys", version: "1.0.0" } })
    .then(function (result) { apply(result.hostContext); notify("ui/notifications/initialized"); });
</script>
</body>
</html>`,
}

export default function McpAppDemo() {
  const [tick, setTick] = React.useState(0)
  const [result] = React.useState(() => status(0))
  const [said, setSaid] = React.useState<string>()
  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <div className="overflow-hidden rounded-xl ring-1 ring-border">
        <McpApp
          title="Deploys"
          resource={page}
          tool={tools[0]}
          tools={tools}
          input={{ service: "web" }}
          result={result}
          status="success"
          onCallTool={async () => {
            const next = tick + 1
            setTick(next)
            return status(next)
          }}
          onMessage={({ text }) => setSaid(text)}
        />
      </div>
      <p className="type-sm text-muted-foreground" aria-live="polite">
        {said
          ? `The page asked to say: "${said}"`
          : "The page's buttons call the host: refresh, ask, full screen and a link."}
      </p>
    </div>
  )
}
