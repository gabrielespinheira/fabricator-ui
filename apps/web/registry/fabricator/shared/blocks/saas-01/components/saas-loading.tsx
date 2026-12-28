"use client"

import * as React from "react"
import { cn } from "cn"

import {
  useIsAppLoading,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/bases/__base__/ui/alert"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

/** Tells a screen reader which app is on its way. Stays mounted to be heard. */
export function SaasLoadingStatus() {
  const { state } = useSaas()
  const isLoading = useIsAppLoading()
  return (
    <p role="status" className="sr-only">
      {isLoading ? `Loading ${APP_LABELS[state.app]}` : ""}
    </p>
  )
}

/**
 * Holds the place of what is on its way, at the size it will have. It fades
 * in, so a quick answer replaces it before it draws the eye.
 */
export function SaasWaiting({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      aria-busy="true"
      className={cn(
        "animate-in duration-sheet ease-enter fade-in-0",
        className
      )}
      {...props}
    />
  )
}

/** One placeholder a row, as far apart as the rows of a SaasList. */
export function SaasWaitingRows({
  count = 6,
  rowClassName = "h-15.5",
  className,
}: {
  count?: number
  /** The height of the rows it stands for: a SaasRow with two lines, if unset. */
  rowClassName?: string
  className?: string
}) {
  return (
    <SaasWaiting className={cn("flex flex-col gap-px", className)}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cn("shrink-0 py-0.5", rowClassName)}>
          <Skeleton className="size-full" />
        </div>
      ))}
    </SaasWaiting>
  )
}

/** A figure on its way, as tall and as wide as the one it stands for. */
export function SaasWaitingText({ children }: { children: string }) {
  return (
    <div aria-hidden className="relative w-fit text-transparent select-none">
      {children}
      <Skeleton className="absolute inset-0" />
    </div>
  )
}

/** The open record beside a list: who it is with, then what it says. */
export function SaasWaitingRecord() {
  return (
    <SaasWaiting className="flex min-h-0 flex-1 flex-col gap-(--density-gap-24) px-(--density-16) pb-(--density-16)">
      <Skeleton className="h-(--density-48) w-64 max-w-full shrink-0" />
      <Skeleton className="h-56 w-full shrink-0" />
      <Skeleton className="mt-auto h-(--density-48) w-full shrink-0 rounded-(--radius-surface)" />
    </SaasWaiting>
  )
}

/** Records that never came, where they would have been. */
export function SaasLoadError({
  label,
  onRetry,
}: {
  label: string
  onRetry: () => void
}) {
  return (
    <Alert variant="error">
      <AlertTitle>{label} didn’t load</AlertTitle>
      <AlertDescription>
        Check your connection. Everything else still works, and nothing you
        wrote was lost.
      </AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </AlertAction>
    </Alert>
  )
}
