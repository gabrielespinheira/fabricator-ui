import * as React from "react"

import { useSaasQuery } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { type SaasApp } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasAnalytics } from "@/registry/native/blocks/saas-01/components/saas-analytics"
import { SaasAssets } from "@/registry/native/blocks/saas-01/components/saas-assets"
import { SaasAutomations } from "@/registry/native/blocks/saas-01/components/saas-automations"
import { SaasBoard } from "@/registry/native/blocks/saas-01/components/saas-board"
import { SaasCalendar } from "@/registry/native/blocks/saas-01/components/saas-calendar"
import { SaasCustomers } from "@/registry/native/blocks/saas-01/components/saas-customers"
import { SaasDocs } from "@/registry/native/blocks/saas-01/components/saas-docs"
import { SaasFiles } from "@/registry/native/blocks/saas-01/components/saas-files"
import { SaasLoadError } from "@/registry/native/blocks/saas-01/components/saas-loading"
import { SaasMailApp } from "@/registry/native/blocks/saas-01/components/saas-mail"
import { SaasMessages } from "@/registry/native/blocks/saas-01/components/saas-messages"
import { SaasHeader } from "@/registry/native/blocks/saas-01/components/saas-parts"
import { SaasRooms } from "@/registry/native/blocks/saas-01/components/saas-rooms"
import { SaasSupport } from "@/registry/native/blocks/saas-01/components/saas-support"
import { SaasVideos } from "@/registry/native/blocks/saas-01/components/saas-videos"
import { AppShellContent } from "@/registry/native/ui/app-shell"

// The app's code is already on the device, so nothing here loads: the website
// brings each app in the first time it opens.
const APPS: Record<Exclude<SaasApp, "home">, React.ComponentType> = {
  board: SaasBoard,
  docs: SaasDocs,
  files: SaasFiles,
  assets: SaasAssets,
  calendar: SaasCalendar,
  rooms: SaasRooms,
  messages: SaasMessages,
  mail: SaasMailApp,
  support: SaasSupport,
  customers: SaasCustomers,
  videos: SaasVideos,
  automations: SaasAutomations,
  analytics: SaasAnalytics,
}

/** One app at a time, or why its records didn't come. */
export function SaasAppView({ app }: { app: Exclude<SaasApp, "home"> }) {
  const { hasFailed, retry } = useSaasQuery(app)
  const App = APPS[app]
  if (!hasFailed) return <App />
  return (
    <>
      <SaasHeader title={APP_LABELS[app]} />
      <AppShellContent size="md">
        <SaasLoadError label={APP_LABELS[app]} onRetry={retry} />
      </AppShellContent>
    </>
  )
}
