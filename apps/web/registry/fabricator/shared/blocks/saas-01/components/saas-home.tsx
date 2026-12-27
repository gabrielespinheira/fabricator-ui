"use client"

import * as React from "react"

import { SaasNewTicket } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import {
  SaasHomeDecisions,
  SaasHomeNight,
  SaasHomeRecent,
  SaasHomeRenewal,
  SaasHomeTeam,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-home-cards"
import { SaasHomeDay } from "@/registry/bases/__base__/blocks/saas-01/components/saas-home-day"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasLoadError } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import { SaasHeader } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { useSaasQuery } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"

/** The day so far and what is left of it, across every app. */
export function SaasHome({ onSearch }: { onSearch: () => void }) {
  const [isCreating, setCreating] = React.useState(false)
  const day = useSaasQuery("day")
  const renewal = useSaasQuery("renewal")
  const activity = useSaasQuery("activity")

  return (
    <>
      <SaasHeader title="Home">
        <Button
          variant="outline"
          size="sm"
          className="hidden @3xl/app-shell:inline-flex"
          onClick={onSearch}
        >
          {saasIcons.search}
          Search
        </Button>
        <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
          {saasIcons.add}
          New ticket
        </Button>
      </SaasHeader>
      <AppShellContent>
        <div className="@container mx-auto w-full max-w-screen-xl px-(--density-16) pb-(--density-gap-32)">
          <div className="grid grid-cols-1 gap-(--density-gap-16) @2xl:grid-cols-12 [&>*]:min-w-0 @2xl:[&>*]:col-span-full">
            {day.hasFailed ? (
              <SaasLoadError label="Your day" onRetry={day.retry} />
            ) : (
              <SaasHomeDay isLoading={day.isLoading} />
            )}
            {renewal.hasFailed ? (
              <SaasLoadError
                label="What waits for you"
                onRetry={renewal.retry}
              />
            ) : (
              <>
                <SaasHomeDecisions
                  isLoading={renewal.isLoading}
                  className="@4xl:col-span-7!"
                />
                <SaasHomeRenewal
                  isLoading={renewal.isLoading}
                  className="@4xl:col-span-5!"
                />
              </>
            )}
            {activity.hasFailed ? (
              <SaasLoadError
                label="Recent work and the team"
                onRetry={activity.retry}
              />
            ) : (
              <>
                <div className="py-(--density-gap-8)">
                  <SaasHomeRecent isLoading={activity.isLoading} />
                </div>
                <SaasHomeNight
                  isLoading={activity.isLoading}
                  className="@4xl:col-span-7!"
                />
                <SaasHomeTeam
                  isLoading={activity.isLoading}
                  className="@4xl:col-span-5!"
                />
              </>
            )}
          </div>
        </div>
      </AppShellContent>
      <SaasNewTicket isOpen={isCreating} onOpenChange={setCreating} />
    </>
  )
}
