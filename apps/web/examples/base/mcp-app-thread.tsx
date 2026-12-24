"use client"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type {
  McpAppCallToolResult,
  McpAppTool,
} from "@/styles/base-fabricator/lib/mcp-app-model"
import { mcpAppComponent } from "@/styles/base-fabricator/ui/mcp-app"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
} from "@/styles/base-fabricator/ui/thread"

// The deploys server, as the app's MCP client lists it.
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

// Each check finds the rollout a step further on.
let checks = 0
function status(): McpAppCallToolResult {
  const tick = checks++
  const regions: Region[] = [
    { name: "us-east", state: "live", latency: 42 + (tick % 3) },
    {
      name: "eu-west",
      state: tick > 0 ? "live" : "slow",
      latency: tick > 0 ? 58 : 212,
    },
    { name: "ap-south", state: tick > 1 ? "live" : "rolling", latency: 96 },
  ]
  const live = regions.filter((region) => region.state === "live").length
  return {
    content: [{ type: "text", text: `web v2.14.0: ${live} of 3 regions live` }],
    structuredContent: { service: "web", version: "v2.14.0", regions },
  }
}

// The server's page: the rollout by region. It can refresh itself, raise a
// question in the composer and open the dashboard.
const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body { margin: 0; }
  body { background: var(--color-background-primary, #fff); color: var(--color-text-primary, #171717); font: var(--font-text-sm-size, 13px)/var(--font-text-sm-line-height, 1.45) var(--font-sans, system-ui, sans-serif); padding: 14px 16px 12px; -webkit-font-smoothing: antialiased; }
  header { display: flex; align-items: center; gap: 8px; }
  h1 { margin: 0; font-size: var(--font-text-md-size, 15px); font-weight: var(--font-weight-semibold, 600); }
  .muted { color: var(--color-text-secondary, #666); }
  .version { font-variant-numeric: tabular-nums; }
  .pill { margin-inline-start: auto; display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: var(--border-radius-full, 9999px); font-size: var(--font-text-xs-size, 12px); font-weight: var(--font-weight-medium, 500); background: var(--color-background-info, #eef4ff); color: var(--color-text-info, #1d4ed8); }
  .pill[data-state=live] { background: var(--color-background-success, #edfaf1); color: var(--color-text-success, #16723b); }
  .meter { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; margin: 12px 0 6px; }
  .meter i { height: 4px; border-radius: 9999px; background: var(--color-background-tertiary, #ebebeb); transition: background-color .3s; }
  [data-state=live] > .dot, .meter i[data-state=live] { background: var(--color-ring-success, #16a34a); }
  [data-state=rolling] > .dot, .meter i[data-state=rolling] { background: var(--color-ring-info, #2563eb); }
  [data-state=slow] > .dot, .meter i[data-state=slow] { background: var(--color-ring-warning, #d97706); }
  .caption { font-size: var(--font-text-xs-size, 12px); line-height: var(--font-text-xs-line-height, 1.4); }
  ul { list-style: none; margin: 10px 0 0; padding: 0; }
  li { display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: 10px; min-height: 36px; border-top: 1px solid var(--color-border-secondary, #e5e5e5); }
  .dot { width: 7px; height: 7px; border-radius: 9999px; }
  .name { font-weight: var(--font-weight-medium, 500); }
  .state { font-size: var(--font-text-xs-size, 12px); }
  [data-state=live] > .state { color: var(--color-text-success, #16723b); }
  [data-state=rolling] > .state { color: var(--color-text-info, #1d4ed8); }
  [data-state=slow] > .state { color: var(--color-text-warning, #8a5a00); }
  .latency { min-width: 48px; text-align: end; font-size: var(--font-text-xs-size, 12px); font-variant-numeric: tabular-nums; color: var(--color-text-secondary, #666); }
  .skeleton { height: 108px; margin-top: 10px; border-radius: var(--border-radius-sm, 8px); background: var(--color-background-secondary, #f5f5f5); }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 12px; }
  .spacer { flex: 1; }
  button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; font: inherit; font-weight: var(--font-weight-medium, 500); color: inherit; cursor: pointer; border: 1px solid var(--color-border-primary, #e5e5e5); background: var(--color-background-primary, #fff); border-radius: var(--border-radius-sm, 8px); transition: background-color .15s, opacity .15s; }
  button:hover { background: var(--color-background-secondary, #f5f5f5); }
  button:focus-visible { outline: 2px solid var(--color-ring-primary, #a3a3a3); outline-offset: 2px; }
  button:disabled { cursor: default; opacity: .6; }
  .primary { border-color: transparent; background: var(--color-background-inverse, #171717); color: var(--color-text-inverse, #fff); }
  .primary:hover { background: var(--color-background-inverse, #171717); opacity: .88; }
  .ghost { border-color: transparent; background: transparent; color: var(--color-text-secondary, #666); }
  .icon { width: 28px; padding: 0; justify-content: center; }
  svg { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  [aria-busy=true] svg { animation: spin .8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { [aria-busy=true] svg { animation: none; } }
</style>
</head>
<body>
<header><h1 id="service">Deploys</h1><span class="muted version" id="summary">Waiting for the call…</span><span class="pill" id="pill" hidden></span></header>
<div id="list"><div class="skeleton"></div></div>
<div class="actions">
  <button id="refresh" class="primary"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>Refresh</button>
  <button id="ask"><svg viewBox="0 0 24 24"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>Ask why eu-west was slow</button>
  <span class="spacer"></span>
  <button id="dash" class="ghost">Dashboard<svg viewBox="0 0 24 24"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button>
  <button id="full" class="ghost icon" aria-label="Full screen"><svg viewBox="0 0 24 24"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/></svg></button>
</div>
<script>
  var id = 0, pending = new Map(), mode = "inline";
  var words = { live: "Live", rolling: "Rolling out", slow: "Slow" };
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
    if (context.displayMode) { mode = context.displayMode; full.setAttribute("aria-label", mode === "fullscreen" ? "Exit full screen" : "Full screen"); }
  }
  function render(result) {
    var data = result && result.structuredContent;
    if (!data) return;
    var live = data.regions.filter(function (r) { return r.state === "live"; }).length;
    var done = live === data.regions.length;
    service.textContent = data.service;
    summary.textContent = data.version;
    pill.hidden = false;
    pill.dataset.state = done ? "live" : "rolling";
    pill.textContent = done ? "Live everywhere" : "Rolling out";
    list.innerHTML =
      '<div class="meter">' + data.regions.map(function (r) { return '<i data-state="' + r.state + '"></i>'; }).join("") + "</div>" +
      '<div class="caption muted">' + live + " of " + data.regions.length + " regions live</div>" +
      "<ul>" + data.regions.map(function (r) {
        return '<li data-state="' + r.state + '"><span class="dot"></span><span class="name">' + r.name + '</span><span class="state">' + words[r.state] + '</span><span class="latency">' + r.latency + " ms</span></li>";
      }).join("") + "</ul>";
    ask.hidden = !data.regions.some(function (r) { return r.state === "slow"; });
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
  refresh.onclick = function () {
    refresh.disabled = true; refresh.setAttribute("aria-busy", "true");
    request("tools/call", { name: "refresh_status", arguments: {} }).then(render).finally(function () { refresh.disabled = false; refresh.removeAttribute("aria-busy"); });
  };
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
</html>`

// One component for every tool of the server that has a page.
const deploys = mcpAppComponent({
  tools,
  server: "deploys",
  resolve: async (uri) =>
    uri === "ui://deploys/status" ? { uri, html } : undefined,
  callTool: async () => status(),
})

type Update = (fn: (run: ChainRun, now: number) => ChainRun) => void

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

const emit = (update: Update, event: ChainEvent) =>
  update((run, now) => applyChainEvent(run, event, now))

async function say(
  update: Update,
  signal: AbortSignal,
  id: string,
  text: string
) {
  emit(update, { type: "step-start", step: { id, type: "message", text: "" } })
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(30, signal)
    emit(update, { type: "step-delta", id, text: word })
  }
  emit(update, { type: "step-end", id })
}

export default function McpAppThread() {
  const thread = useLocalThread({
    async run({ reply, update, signal }) {
      const call = `${reply.id}-status`
      await wait(300, signal)
      emit(update, {
        type: "step-start",
        step: {
          id: call,
          type: "tool",
          name: "mcp__deploys__deploy_status",
          kind: "mcp",
          status: "pending",
          input: {},
        },
      })
      await wait(300, signal)
      emit(update, {
        type: "step-update",
        id: call,
        patch: { input: { service: "web" }, status: "running" },
      })
      await wait(900, signal)
      emit(update, {
        type: "step-update",
        id: call,
        patch: { output: status() },
      })
      emit(update, { type: "step-end", id: call })
      await say(
        update,
        signal,
        `${reply.id}-answer`,
        "The rollout is still going. Refresh the card, or ask about what's left."
      )
    },
  })

  return (
    <div className="h-[36rem] w-full max-w-3xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} components={[deploys]}>
        <ThreadViewport>
          <ThreadEmpty>
            <p className="font-heading text-(length:--type-h4-size) font-semibold">
              Ask about a deploy
            </p>
            <ThreadSuggestions suggestions={["How's the web rollout going?"]} />
          </ThreadEmpty>
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer />
      </Thread>
    </div>
  )
}
