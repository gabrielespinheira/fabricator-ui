import { readFileSync } from "node:fs"
import { mkdtemp } from "node:fs/promises"
import { request } from "node:http"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

import type { AgentPreset } from "./agent-presets"
import { createAgentRuntime, startAgentRuntime } from "./agent-runtime"

const missing: AgentPreset = {
  id: "missing",
  name: "Missing Agent",
  command: "fabricator-no-such-agent-cli",
  signIn: "missing login",
  createHarness: () => {
    throw new Error("never started")
  },
}

async function setup(
  options: { origins?: string[]; basePath?: string; hosts?: string[] } = {}
) {
  const dataDirectory = await mkdtemp(path.join(tmpdir(), "agent-runtime-"))
  return createAgentRuntime({
    workspace: dataDirectory,
    dataDirectory,
    agents: [missing],
    ...options,
  })
}

const at = (route: string, init?: RequestInit) =>
  new Request(`http://127.0.0.1:4111${route}`, init)

describe("createAgentRuntime", () => {
  it("lists agents and the modes a chat can start in", async () => {
    const runtime = await setup()
    const response = await runtime.handle(at("/agents"))
    expect(await response.json()).toMatchObject({
      agents: [{ id: "missing", installed: false, signIn: "missing login" }],
      modes: [{ id: "ask" }, { id: "edit" }, { id: "full" }],
      defaultMode: "ask",
    })
  })

  it("refuses another site before anything runs, and answers loopback origins", async () => {
    const runtime = await setup()
    const refused = await runtime.handle(
      at("/chat", {
        method: "POST",
        headers: {
          origin: "https://example.com",
          "content-type": "text/plain",
        },
        body: JSON.stringify({ id: "c1", messages: [] }),
      })
    )
    expect(refused.status).toBe(403)
    const preflight = await runtime.handle(
      at("/chat", {
        method: "OPTIONS",
        headers: { origin: "http://localhost:4000" },
      })
    )
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:4000"
    )
  })

  it("takes only the origins it is given", async () => {
    const runtime = await setup({ origins: ["app://desktop"] })
    expect(
      (
        await runtime.handle(
          at("/agents", { headers: { origin: "http://localhost:4000" } })
        )
      ).status
    ).toBe(403)
    expect(
      (
        await runtime.handle(
          at("/agents", { headers: { origin: "app://desktop" } })
        )
      ).status
    ).toBe(200)
  })

  it("answers only to this machine's names, or the hosts it is given", async () => {
    const runtime = await setup()
    const rebound = await runtime.handle(
      new Request("http://attacker.example:4111/chats")
    )
    expect(rebound.status).toBe(403)
    expect(
      (await runtime.handle(new Request("http://localhost:4111/chats"))).status
    ).toBe(200)
    const named = await setup({ hosts: ["agents.internal"] })
    expect(
      (await named.handle(new Request("http://agents.internal/agents"))).status
    ).toBe(200)
  })

  it("serves its routes under a base path", async () => {
    const runtime = await setup({ basePath: "/api/agent/" })
    expect((await runtime.handle(at("/api/agent/agents"))).status).toBe(200)
    expect((await runtime.handle(at("/agents"))).status).toBe(404)
    expect((await runtime.handle(at("/api/agentx/agents"))).status).toBe(404)
  })

  it("checks a turn's request, and explains an agent that isn't installed", async () => {
    const runtime = await setup()
    const bad = await runtime.handle(
      at("/chat", {
        method: "POST",
        body: JSON.stringify({ id: "../x", messages: [] }),
      })
    )
    expect(bad.status).toBe(400)
    const response = await runtime.handle(
      at("/chat", {
        method: "POST",
        body: JSON.stringify({
          id: "c1",
          agent: "missing",
          messages: [
            { id: "u1", role: "user", parts: [{ type: "text", text: "Hi" }] },
          ],
        }),
      })
    )
    const body = await response.text()
    expect(body).toContain('"code":"not-installed"')
    expect(body).toContain("Missing Agent isn't installed on this machine.")
  })

  it("has nothing to resume or load before a turn", async () => {
    const runtime = await setup()
    expect((await runtime.handle(at("/chat/c1/stream"))).status).toBe(204)
    expect((await runtime.handle(at("/chat/c1"))).status).toBe(404)
    expect((await runtime.handle(at("/chats"))).status).toBe(200)
    expect(
      (await runtime.handle(at("/chat/c1/stop", { method: "POST" }))).status
    ).toBe(204)
    expect((await runtime.handle(at("/nowhere"))).status).toBe(404)
  })
})

/** The status `GET /agents` answers with when the request names `host`. */
function statusFor(url: string, host: string) {
  return new Promise<number | undefined>((resolve, reject) => {
    const outgoing = request(
      `${url}/agents`,
      { headers: { host } },
      (reply) => {
        reply.resume()
        resolve(reply.statusCode)
      }
    )
    outgoing.on("error", reject)
    outgoing.end()
  })
}

describe("startAgentRuntime", () => {
  it("listens on a free loopback port and turns other hosts away", async () => {
    const dataDirectory = await mkdtemp(path.join(tmpdir(), "agent-runtime-"))
    const { url, close } = await startAgentRuntime({
      workspace: dataDirectory,
      dataDirectory,
      agents: [missing],
      hosts: ["agents.internal"],
      port: 0,
    })
    try {
      expect(url).toMatch(/^http:\/\/127\.0\.0\.1:[1-9]\d*$/)
      expect(await statusFor(url, "127.0.0.1")).toBe(200)
      expect(await statusFor(url, "agents.internal")).toBe(200)
      expect(await statusFor(url, "attacker.example")).toBe(403)
    } finally {
      await close()
    }
  })
})

describe("agent presets", () => {
  it("never hand an agent credentials", () => {
    const source = readFileSync(
      path.join(__dirname, "agent-presets.ts"),
      "utf8"
    )
    for (const setting of [
      "credentialEnv",
      "credentialBrokering",
      "credentialForwarding",
      "authenticationFiles",
      "forwardEnv",
      "providerAuthentication",
      "API_KEY",
      "TOKEN",
    ]) {
      expect(source).not.toContain(setting)
    }
  })
})
