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

let checks = 0
function status(): McpAppCallToolResult {
  checks += 1
  const live = Math.min(3, checks + 1)
  return {
    content: [{ type: "text", text: `web v2.14.0: ${live} of 3 regions live` }],
    structuredContent: { version: "v2.14.0", live, total: 3 },
  }
}

// The server's page: a progress card that asks for a refresh and can raise
// a question in the composer.
const html = `<!DOCTYPE html><html><head><style>
  :root { color-scheme: light dark; }
  html, body { margin: 0; background: transparent; }
  body { font: var(--font-text-sm-size, 14px)/1.45 var(--font-sans, system-ui, sans-serif); color: var(--color-text-primary, #171717); padding: 12px; }
  .row { display: flex; align-items: baseline; gap: 8px; }
  b { font-weight: var(--font-weight-semibold, 600); }
  .muted { color: var(--color-text-secondary, #666); }
  .bar { height: 6px; margin: 10px 0; border-radius: 9999px; background: var(--color-background-secondary, #eee); overflow: hidden; }
  .bar > i { display: block; height: 100%; width: 0; background: var(--color-ring-success, #16a34a); transition: width .4s; }
  button { font: inherit; color: inherit; border: 1px solid var(--color-border-primary, #ddd); background: var(--color-background-primary, #fff); border-radius: var(--border-radius-sm, 8px); padding: 4px 10px; margin-right: 6px; }
</style></head><body>
<div class="row"><b>web</b><span class="muted" id="label">Starting the check…</span></div>
<div class="bar"><i id="fill"></i></div>
<button id="refresh">Refresh</button><button id="ask">Ask what's left</button>
<script>
  var id = 0, pending = new Map();
  function request(method, params) { var i = ++id; parent.postMessage({ jsonrpc: "2.0", id: i, method: method, params: params }, "*"); return new Promise(function (ok, no) { pending.set(i, { ok: ok, no: no }); }); }
  function render(r) { var d = r && r.structuredContent; if (!d) return; label.textContent = d.version + " · " + d.live + " of " + d.total + " regions live"; fill.style.width = (100 * d.live / d.total) + "%"; }
  addEventListener("message", function (e) {
    var m = e.data; if (!m || m.jsonrpc !== "2.0") return;
    if (m.id !== undefined && !m.method) { var p = pending.get(m.id); pending.delete(m.id); if (p) m.error ? p.no(m.error) : p.ok(m.result); return; }
    if (m.method === "ui/notifications/tool-input-partial" || m.method === "ui/notifications/tool-input") label.textContent = "Checking " + (m.params.arguments.service || "…");
    if (m.method === "ui/notifications/tool-result") render(m.params);
    if (m.method === "ui/notifications/host-context-changed" && m.params.styles) apply(m.params);
  });
  function apply(c) { var v = (c.styles && c.styles.variables) || {}; for (var k in v) document.documentElement.style.setProperty(k, v[k]); if (c.theme) document.documentElement.style.colorScheme = c.theme; }
  refresh.onclick = function () { request("tools/call", { name: "refresh_status", arguments: {} }).then(render); };
  ask.onclick = function () { request("ui/message", { role: "user", content: { type: "text", text: "Which regions are still rolling out?" } }).catch(function () {}); };
  new ResizeObserver(function () { parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/size-changed", params: { width: document.body.offsetWidth, height: document.body.offsetHeight } }, "*"); }).observe(document.body);
  request("ui/initialize", { protocolVersion: "2026-01-26", appCapabilities: {} }).then(function (r) { apply(r.hostContext); parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/initialized" }, "*"); });
</script></body></html>`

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
