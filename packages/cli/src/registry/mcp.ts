import { createInterface } from "node:readline"
import { z } from "zod"

import pkg from "../../package.json" with { type: "json" }
import type { ComponentsJson } from "../utils/config"
import {
  checkRequests,
  handoff,
  quoteArg,
  readItem,
  searchItems,
} from "./catalog"

const registryQuery = {
  registries: z.array(z.string()).optional(),
  limit: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional(),
}
const items = z.object({ items: z.array(z.string()).min(1) })
const tools = {
  get_project_registries: z.object({}),
  list_items_in_registries: z.object(registryQuery),
  search_items_in_registries: z.object({ ...registryQuery, query: z.string() }),
  view_items_in_registries: items,
  get_item_examples_from_registries: z.object({
    ...registryQuery,
    query: z.string(),
  }),
  get_add_command_for_items: items,
  get_audit_checklist: z.object({}),
}
export async function callTool(
  name: string,
  input: unknown,
  config: ComponentsJson
) {
  if (!Object.hasOwn(tools, name)) throw new Error("Unknown tool.")
  const schema = tools[name as keyof typeof tools]
  const result = schema.safeParse(input)
  if (!result.success) throw new Error("Invalid tool arguments.")
  if (name === "get_project_registries") return ["@fabricator"]
  if (name === "get_audit_checklist")
    return "Run fabcli doctor and your type checks. Verify theme tokens, keyboard focus, light and dark modes, and reduced motion."
  if ("items" in result.data) {
    const { items } = result.data
    const command = name === "get_add_command_for_items" ? "add" : "view"
    checkRequests(items, [command, ...items])
    if (command === "add")
      return ["npx", "fabcli@latest", "add", ...items].map(quoteArg).join(" ")
    return Promise.all(items.map((item) => readItem(item, config)))
  }
  const { query, registries, limit, offset } = z
    .object({ ...registryQuery, query: z.string().optional() })
    .parse(input)
  if (registries?.some((r) => r !== "@fabricator"))
    handoff(["search", ...registries, ...(query ? ["-q", query] : [])])
  const examples = name === "get_item_examples_from_registries"
  const matches = await searchItems(
    config,
    query,
    examples ? "example" : "",
    limit ?? (examples ? 3 : 100),
    offset
  )
  if (examples)
    return Promise.all(matches.items.map((i) => readItem(i.name, config)))
  return matches
}

export async function mcp(config: ComponentsJson) {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity })
  for await (const line of lines) {
    let id: string | number | null = null
    const send = (data: object) =>
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id, ...data }) + "\n"
      )
    try {
      const request = JSON.parse(line)
      if (request.id === undefined) continue
      id = request.id
      if (request.method === "initialize") {
        send({
          result: {
            protocolVersion: request.params?.protocolVersion ?? "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "fabricator", version: pkg.version },
          },
        })
      } else if (request.method === "ping") send({ result: {} })
      else if (request.method === "tools/list")
        send({
          result: {
            tools: Object.entries(tools).map(([name, schema]) => ({
              name,
              description: name.replaceAll("_", " "),
              inputSchema: z.toJSONSchema(schema),
            })),
          },
        })
      else if (request.method === "tools/call") {
        try {
          const value = await callTool(
            request.params.name,
            request.params.arguments ?? {},
            config
          )
          send({
            result: {
              content: [
                {
                  type: "text",
                  text:
                    typeof value === "string" ? value : JSON.stringify(value),
                },
              ],
            },
          })
        } catch (e) {
          send({
            result: {
              isError: true,
              content: [{ type: "text", text: (e as Error).message }],
            },
          })
        }
      } else send({ error: { code: -32601, message: "Method not found" } })
    } catch {
      send({ error: { code: -32700, message: "Invalid JSON-RPC message" } })
    }
  }
}
