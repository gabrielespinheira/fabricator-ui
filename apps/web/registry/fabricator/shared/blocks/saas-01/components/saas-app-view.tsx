"use client"

import * as React from "react"

import { SaasHeader } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { type SaasApp } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/bases/__base__/ui/alert"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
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

/** Apps that list their records beside the open one. */
const WITH_LIST: LazyApp[] = ["docs", "messages", "mail", "support"]

function SaasAppSkeleton({ app }: { app: LazyApp }) {
  return (
    <>
      <SaasHeader title={APP_LABELS[app]} />
      <AppShellContent
        aria-busy="true"
        aria-label={`Loading ${APP_LABELS[app]}`}
        className="flex overflow-hidden"
      >
        {WITH_LIST.includes(app) ? (
          <>
            <div className="flex w-full flex-col gap-(--density-gap-8) p-(--density-8) md:w-72">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} className="h-(--density-48) w-full" />
              ))}
            </div>
            <div className="hidden flex-1 flex-col gap-(--density-gap-16) p-(--density-gap-24) md:flex">
              <Skeleton className="h-(--density-32) w-72" />
              <Skeleton className="w-full flex-1" />
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col gap-(--density-gap-16) p-(--density-gap-16)">
            <Skeleton className="h-(--density-48) w-full" />
            <Skeleton className="w-full flex-1" />
          </div>
        )}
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
    const label = APP_LABELS[this.props.app]
    return (
      <>
        <SaasHeader title={label} />
        <AppShellContent size="md">
          <Alert variant="error">
            <AlertTitle>{label} didn’t load</AlertTitle>
            <AlertDescription>
              Check your connection. The other apps still work, and nothing you
              wrote was lost.
            </AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={this.retry}>
                Try again
              </Button>
            </AlertAction>
          </Alert>
        </AppShellContent>
      </>
    )
  }
}

/** One app at a time, with its own loading and error screens. */
export function SaasAppView({ app }: { app: LazyApp }) {
  // Keyed by app: one that failed says nothing about the next.
  return (
    <SaasAppBoundary key={app} app={app}>
      <React.Suspense fallback={<SaasAppSkeleton app={app} />}>
        <LoadedApp app={app} />
      </React.Suspense>
    </SaasAppBoundary>
  )
}

function LoadedApp({ app }: { app: LazyApp }) {
  return React.createElement(getApp(app))
}
