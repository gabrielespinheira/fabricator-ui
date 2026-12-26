import type * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"

import { Alert, AlertDescription } from "@/registry/native/ui/alert"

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
      <CircleAlertIcon />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}
