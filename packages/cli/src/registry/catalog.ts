import {
  type RegistryItem,
  registryItemSchema,
  registrySchema,
} from "@fabricator-ui/setup/schema"

import {
  type ComponentsJson,
  getCatalogStyle,
  getRegistryUrl,
} from "../utils/config"
import { NAMESPACE } from "../utils/names"
import {
  DEFAULT_BASE_URL,
  fabricatorRegistryTemplate,
  getBaseUrl,
} from "../utils/urls"

const namePattern = /^[a-z0-9][a-z0-9._-]*$/i
export function quoteArg(value: string) {
  return /^[a-zA-Z0-9_./:@=,+-]+$/.test(value)
    ? value
    : "'" + value.replaceAll("'", "'\\''") + "'"
}
function redact(value: string) {
  if (!URL.canParse(value)) return value
  const url = new URL(value)
  if (url.password || url.username || url.search || url.hash)
    return url.origin + url.pathname
  return value
}
export function handoff(args: string[]): never {
  throw new Error(
    "External registries are handled separately. Nothing was installed. Run this command yourself (restore any private URL parameters first):\n  " +
      ["npx", "shadcn@latest", ...args.map(redact)].map(quoteArg).join(" ")
  )
}
function isLocal(value: string) {
  if (!URL.canParse(value)) return false
  const url = new URL(value)
  return (
    !url.password &&
    !url.username &&
    [getBaseUrl(), DEFAULT_BASE_URL].some((base) => {
      const allowed = new URL(base)
      const route = url.pathname.slice(
        allowed.pathname.replace(/\/$/, "").length
      )
      return (
        url.origin === allowed.origin &&
        url.pathname.startsWith(allowed.pathname) &&
        /^\/(?:init(?:\/app-shell)?|r\/(?:fabricator\/)?[\w-]+\/[\w.-]+\.json)$/.test(
          route
        )
      )
    })
  )
}
export function checkRequests(
  items: string[],
  args: string[],
  upstream = false
) {
  if (upstream) handoff(args)
  const external = items.filter(
    (item) =>
      !isLocal(item) &&
      (!namePattern.test(item.replace(/^@fabricator\//, "")) ||
        item.endsWith(".json"))
  )
  if (!external.length) return
  // A bare name in a mixed command belongs to Fabricator. Sending it through
  // to the external command would silently install a different component.
  if (external.length !== items.length) {
    const local = items
      .filter((i) => !external.includes(i))
      .map(redact)
      .map(quoteArg)
    throw new Error(
      "Split the request before installing. Nothing was installed.\n  npx fabcli@latest " +
        args[0] +
        " " +
        local.join(" ") +
        "\n  npx shadcn@latest " +
        args[0] +
        " " +
        external.map(redact).map(quoteArg).join(" ")
    )
  }
  handoff(args)
}
export function address(input: string, config: ComponentsJson) {
  if (isLocal(input)) return input
  const name = input.replace(/^@fabricator\//, "")
  if (!namePattern.test(name) || name.endsWith(".json")) handoff(["add", input])
  const template =
    getRegistryUrl(config) ?? fabricatorRegistryTemplate(getBaseUrl())
  const url = new URL(
    template.replace("{style}", getCatalogStyle(config)).replace("{name}", name)
  )
  const entry = config.registries?.[NAMESPACE]
  if (entry && typeof entry === "object") {
    const params = Reflect.get(entry, "params")
    if (params)
      for (const [key, value] of Object.entries(params))
        if (typeof value === "string") url.searchParams.set(key, value)
  }
  if (!isLocal(url.href)) handoff(["add", input])
  return url.href
}
export async function fetchJson(url: string) {
  const label = new URL(url).pathname
  let response: Response
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    })
  } catch {
    throw new Error(
      `Could not reach the Fabricator registry for ${label}. Check your connection and retry.`
    )
  }
  if (!response.ok)
    throw new Error(
      `Could not load ${label} (HTTP ${response.status}). Check the item name and registry version.`
    )
  try {
    return await response.json()
  } catch {
    throw new Error(`Invalid registry JSON for ${label}.`)
  }
}
export async function readItem(
  input: string,
  config: ComponentsJson
): Promise<RegistryItem> {
  const url = address(input, config)
  const result = registryItemSchema.safeParse(await fetchJson(url))
  if (!result.success)
    throw new Error("Invalid registry item at " + new URL(url).pathname)
  return result.data
}
export async function catalog(config: ComponentsJson) {
  const url = address("registry", config)
  const result = registrySchema.safeParse(await fetchJson(url))
  if (!result.success) throw new Error("Invalid Fabricator catalog.")
  return result.data.items
}
export async function searchItems(
  config: ComponentsJson,
  query = "",
  type = "",
  limit = 100,
  offset = 0
) {
  if (
    !Number.isSafeInteger(limit) ||
    !Number.isSafeInteger(offset) ||
    limit < 1 ||
    offset < 0
  )
    throw new Error("Expected a positive limit and nonnegative offset.")
  const types = type.split(",").map((t) => t.replace(/^registry:/, ""))
  const matches = (await catalog(config)).filter(
    (item) =>
      (!type || types.includes(item.type.slice(9))) &&
      [item.name, item.title, item.description]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase())
  )
  const items = matches
    .slice(offset, offset + limit)
    .map(({ name, type, description }) => ({
      name,
      type,
      description,
      registry: NAMESPACE,
      addCommandArgument: `${NAMESPACE}/${name}`,
    }))
  return {
    pagination: {
      total: matches.length,
      offset,
      limit,
      hasMore: offset + items.length < matches.length,
    },
    items,
  }
}

// Plan in dependency order, coalescing shared dependencies. Loading a preset
// config first lets its icon parameters flow through the entire tree.
export async function resolveItems(inputs: string[], config: ComponentsJson) {
  const items: RegistryItem[] = []
  const done = new Set<string>()
  const active = new Set<string>()
  const cache = new Map<string, Promise<RegistryItem>>()
  function load(input: string) {
    const url = address(input, config)
    if (!cache.has(url)) cache.set(url, readItem(url, config))
    return cache.get(url)!
  }
  async function visit(input: string) {
    const url = address(input, config)
    if (done.has(url)) return
    if (active.has(url))
      throw new Error(
        `Cycle in registry dependencies at ${new URL(url).pathname}.`
      )
    active.add(url)
    const item = await load(input)
    if (
      [...(item.dependencies ?? []), ...(item.devDependencies ?? [])].some(
        (dep) => /^(?:shadcn(?:@|$)|@shadcn\/)/.test(dep)
      ) ||
      Object.keys(item.css ?? {}).some((rule) =>
        rule.includes("shadcn/tailwind.css")
      ) ||
      item.files?.some((file) => /from ["']@?shadcn\//.test(file.content ?? ""))
    ) {
      throw new Error(
        `The registry serves an older version of ${item.name}. Refresh the cached registry or use a matching Fabricator registry and CLI. No files written.`
      )
    }
    for (const dep of item.registryDependencies ?? []) await visit(dep)
    active.delete(url)
    items.push(item)
    done.add(url)
  }
  checkRequests(inputs, ["add", ...inputs])
  for (let i = 0; i < inputs.length; i += 12) {
    const batch = inputs.slice(i, i + 12)
    await Promise.all(batch.map(load))
    for (const input of batch) await visit(input)
  }
  return items
}
