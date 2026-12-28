import * as React from "react"

import { Alert, AlertDescription } from "@/registry/bases/__base__/ui/alert"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** A refusal that belongs to no field. */
export function AuthAlert({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <Alert variant="error" className={className}>
      <IconPlaceholder
        lucide="CircleAlertIcon"
        tabler="IconAlertCircle"
        hugeicons="AlertCircleIcon"
        phosphor="WarningCircleIcon"
        remixicon="RiErrorWarningLine"
      />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}
