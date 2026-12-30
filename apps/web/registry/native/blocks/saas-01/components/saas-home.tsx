import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

import { useSaasQuery } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { SaasNewTicket } from "@/registry/native/blocks/saas-01/components/saas-dialogs"
import {
  SaasHomeDecisions,
  SaasHomeNight,
  SaasHomeRecent,
  SaasHomeRenewal,
  SaasHomeTeam,
} from "@/registry/native/blocks/saas-01/components/saas-home-cards"
import { SaasHomeDay } from "@/registry/native/blocks/saas-01/components/saas-home-day"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasLoadError } from "@/registry/native/blocks/saas-01/components/saas-loading"
import { SaasHeader } from "@/registry/native/blocks/saas-01/components/saas-parts"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"

/** Two cards on the grid's seven and five columns, or one under the other. */
function Pair({
  isRow,
  children: [first, second],
}: {
  isRow: boolean
  children: [React.ReactNode, React.ReactNode]
}) {
  return (
    <View className={cn("gap-(--density-gap-16)", isRow && "flex-row")}>
      <View className={isRow ? "min-w-0 flex-7" : undefined}>{first}</View>
      <View className={isRow ? "min-w-0 flex-5" : undefined}>{second}</View>
    </View>
  )
}

/** The day so far and what is left of it, across every app. */
export function SaasHome({ onSearch }: { onSearch: () => void }) {
  const [isCreating, setCreating] = React.useState(false)
  const day = useSaasQuery("day")
  const renewal = useSaasQuery("renewal")
  const activity = useSaasQuery("activity")
  const { size } = useAppShell()
  // The website's `@container`: the cards' rows follow this width.
  const { width, onLayout } = useContentWidth()
  const isWide = reaches(width, "4xl")

  return (
    <>
      <SaasHeader title="Home">
        {size === "phone" ? null : (
          <Button variant="outline" size="sm" onPress={onSearch}>
            {saasIcons.search}
            Search
          </Button>
        )}
        <Button variant="outline" size="sm" onPress={() => setCreating(true)}>
          {saasIcons.add}
          New ticket
        </Button>
      </SaasHeader>
      <AppShellContent>
        <View className="w-full max-w-screen-xl self-center px-(--density-16) pb-(--density-gap-32)">
          {/* Laid out once the width is known, so a tablet never shows the
              phone's single column first. */}
          <View onLayout={onLayout} className="gap-(--density-gap-16)">
            {width > 0 ? (
              <>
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
                  <Pair isRow={isWide}>
                    <SaasHomeDecisions
                      isLoading={renewal.isLoading}
                      isFilling={isWide}
                    />
                    <SaasHomeRenewal
                      isLoading={renewal.isLoading}
                      isFilling={isWide}
                    />
                  </Pair>
                )}
                {activity.hasFailed ? (
                  <SaasLoadError
                    label="Recent work and the team"
                    onRetry={activity.retry}
                  />
                ) : (
                  <>
                    <View className="py-(--density-gap-8)">
                      <SaasHomeRecent
                        isLoading={activity.isLoading}
                        width={width}
                      />
                    </View>
                    <Pair isRow={isWide}>
                      <SaasHomeNight
                        isLoading={activity.isLoading}
                        isFilling={isWide}
                      />
                      <SaasHomeTeam
                        isLoading={activity.isLoading}
                        isFilling={isWide}
                      />
                    </Pair>
                  </>
                )}
              </>
            ) : null}
          </View>
        </View>
      </AppShellContent>
      <SaasNewTicket isOpen={isCreating} onOpenChange={setCreating} />
    </>
  )
}
