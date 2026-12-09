import { z } from "zod"

const DEFAULT_REGISTRY = "https://registry.npmjs.org/"
const latestManifest = z.object({ version: z.string() })

/** The latest published version of each package, from the registry npm would use. */
export async function fetchLatestVersions(
  names: string[],
  env: NodeJS.ProcessEnv = process.env
): Promise<Record<string, string>> {
  const registry = env.npm_config_registry ?? DEFAULT_REGISTRY
  const base = registry.endsWith("/") ? registry : `${registry}/`
  const versions = await Promise.all(
    names.map(async (name) => {
      const url = new URL(`${name}/latest`, base)
      const response = await fetch(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      })
      if (!response.ok)
        throw new Error(
          `Couldn't read the latest ${name} from ${base} (${response.status}).`
        )
      return [
        name,
        latestManifest.parse(await response.json()).version,
      ] as const
    })
  )
  return Object.fromEntries(versions)
}
