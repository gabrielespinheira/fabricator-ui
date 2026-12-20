import { useAtom } from "jotai"
import { atomWithStorage } from "jotai/utils"

import { useHydrated } from "@/hooks/use-hydrated"

type Config = {
  packageManager: "npm" | "yarn" | "pnpm" | "bun"
  installationType: "cli" | "manual"
  /** How the reader installs components: the package, or copy-in source. */
  distribution?: "package" | "source"
}

const defaultConfig: Config = {
  packageManager: "bun",
  installationType: "cli",
}

const configAtom = atomWithStorage("config", defaultConfig)

export function useConfig() {
  const [config, setConfig] = useAtom(configAtom)
  // Another part of the site may load storage before a streamed panel hydrates.
  const isHydrated = useHydrated()
  return [isHydrated ? config : defaultConfig, setConfig] as const
}
