"use client"

import * as React from "react"

import {
  SaasLoadError,
  SaasWaiting,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import { SaasHeader } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { useSaasQuery } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { type SaasApp } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

// Home arrives with the page; every other app loads the first time someone
// opens it, so a visit pays only for the apps it uses.
type LazyApp = Exclude<SaasApp, "home">

const LOADERS: Record<
  LazyApp,
  () => Promise<{ default: React.ComponentType }>
> = {
  board: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-board"),
  docs: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-docs"),
  files: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-files"),
  assets: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-assets"),
  calendar: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-calendar"),
  rooms: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-rooms"),
  messages: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-messages"),
  mail: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-mail"),
  support: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-support"),
  customers: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-customers"),
  videos: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-videos"),
  automations: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-automations"),
  analytics: () =>
    import("@/registry/bases/__base__/blocks/saas-01/components/saas-analytics"),
}

const loaded = new Map<
  LazyApp,
  React.LazyExoticComponent<React.ComponentType>
>()

function getApp(app: LazyApp) {
  const known = loaded.get(app)
  if (known) return known
  const next = React.lazy(LOADERS[app])
  loaded.set(app, next)
  return next
}

/** While an app's code is on its way; its records have their own places. */
function SaasAppFallback({ app }: { app: LazyApp }) {
  return (
    <>
      <SaasHeader title={APP_LABELS[app]} />
      <AppShellContent className="flex overflow-hidden">
        <SaasWaiting className="flex flex-1 px-(--density-16) pb-(--density-16)">
          <Skeleton className="w-full flex-1" />
        </SaasWaiting>
      </AppShellContent>
    </>
  )
}

function SaasAppError({ app, onRetry }: { app: LazyApp; onRetry: () => void }) {
  return (
    <>
      <SaasHeader title={APP_LABELS[app]} />
      <AppShellContent size="md">
        <SaasLoadError label={APP_LABELS[app]} onRetry={onRetry} />
      </AppShellContent>
    </>
  )
}

class SaasAppBoundary extends React.Component<
  { app: LazyApp; children: React.ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  retry = () => {
    loaded.delete(this.props.app)
    this.setState({ hasFailed: false })
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return <SaasAppError app={this.props.app} onRetry={this.retry} />
  }
}

/** One app at a time, with its own loading and error screens. */
export function SaasAppView({ app }: { app: LazyApp }) {
  // Asked for here, so the records travel while the app's code does.
  const { hasFailed, retry } = useSaasQuery(app)
  if (hasFailed) return <SaasAppError app={app} onRetry={retry} />

  // Keyed by app: one that failed says nothing about the next.
  return (
    <SaasAppBoundary key={app} app={app}>
      <React.Suspense fallback={<SaasAppFallback app={app} />}>
        <LoadedApp app={app} />
      </React.Suspense>
    </SaasAppBoundary>
  )
}

function LoadedApp({ app }: { app: LazyApp }) {
  return React.createElement(getApp(app))
}
