"use client"

import { useConfig } from "@/hooks/use-config"
import type { PackageManager } from "@/app/(app)/(create)/lib/setup"

export function usePackageManager() {
  const [config, setConfig] = useConfig()
  return {
    packageManager: config.packageManager,
    setPackageManager: (packageManager: PackageManager) =>
      setConfig({ ...config, packageManager }),
  }
}
