import * as React from "react"
import { cn } from "cn"
import { AccessibilityInfo, View } from "react-native"
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated"

import {
  useIsAppLoading,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { useMotion } from "@/registry/native/lib/motion"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

/** Tells a screen reader which app is on its way. */
export function useAnnouncedLoading() {
  const { state } = useSaas()
  const isLoading = useIsAppLoading()
  React.useEffect(() => {
    if (!isLoading) return
    AccessibilityInfo.announceForAccessibility(
      `Loading ${APP_LABELS[state.app]}`
    )
  }, [isLoading, state.app])
}

/**
 * Holds the place of what is on its way, at the size it will have. It fades
 * in, so a quick answer replaces it before it draws the eye.
 */
export function SaasWaiting({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const motion = useMotion("sheet")
  return (
    <Animated.View
      aria-busy
      entering={FadeIn.duration(motion.enterMs).reduceMotion(
        ReduceMotion.Never
      )}
      className={className}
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
    <SaasWaiting className={cn("gap-px", className)}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className={cn("shrink-0 py-0.5", rowClassName)}>
          <Skeleton className="flex-1" />
        </View>
      ))}
    </SaasWaiting>
  )
}

/** A figure on its way, as tall and as wide as the one it stands for. */
export function SaasWaitingText({
  children,
  ...props
}: React.ComponentProps<typeof Text> & { children: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="relative self-start"
    >
      <Text numberOfLines={1} {...props} style={{ opacity: 0 }}>
        {children}
      </Text>
      <Skeleton className="absolute inset-0" />
    </View>
  )
}

/** The open record beside a list: who it is with, then what it says. */
export function SaasWaitingRecord() {
  return (
    <SaasWaiting className="pb-safe-or-4 min-h-0 flex-1 gap-(--density-gap-24) px-(--density-16)">
      <Skeleton className="h-(--density-48) w-64 shrink-0" />
      <Skeleton className="h-56 shrink-0" />
      <Skeleton className="mt-auto h-(--density-48) shrink-0 rounded-(--radius-surface)" />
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
        <Button variant="outline" size="sm" onPress={onRetry}>
          Try again
        </Button>
      </AlertAction>
    </Alert>
  )
}
