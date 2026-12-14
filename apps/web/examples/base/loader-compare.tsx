"use client"

import * as React from "react"

import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Blueprint } from "@/styles/base-fabricator/ui/blueprint"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"

const STATS = [
  { label: "Build", value: "42s" },
  { label: "Size", value: "184 kB" },
  { label: "Region", value: "iad1" },
]

// What is known stays real while the card loads: its title, description,
// badge and buttons. Only the content area waits, as one placeholder in a
// box that already has the content's height, so nothing moves when it lands.
function DeploymentCard({ isLoading }: { isLoading: boolean }) {
  return (
    <Card className="w-full">
      <CardHeader className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Latest deployment</CardTitle>
          <CardDescription>fabricator-ui · main</CardDescription>
        </div>
        <Badge variant="secondary">Production</Badge>
      </CardHeader>
      <CardContent
        aria-busy={isLoading || undefined}
        inert={isLoading || undefined}
        className="h-16"
      >
        {isLoading ? (
          <>
            <p role="status" className="sr-only">
              Loading the deployment
            </p>
            <Skeleton className="size-full" />
          </>
        ) : (
          <div className="grid h-full grid-cols-3 gap-3">
            {STATS.map(({ label, value }) => (
              <div
                key={label}
                className="flex min-w-0 flex-col justify-center gap-0.5 rounded-lg bg-muted px-3"
              >
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="truncate text-sm font-medium text-foreground">
                  {value}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <CardFooter className="justify-end">
        <Button variant="outline" size="sm" disabled={isLoading}>
          Logs
        </Button>
        <Button size="sm" disabled={isLoading}>
          Visit
        </Button>
      </CardFooter>
    </Card>
  )
}

export function LoaderCompare() {
  const [run, setRun] = React.useState(0)
  const [isLoading, setIsLoading] = React.useState(true)

  // Stands in for a request that takes a couple of seconds.
  React.useEffect(() => {
    const timeout = setTimeout(() => setIsLoading(false), 2400)
    return () => clearTimeout(timeout)
  }, [run])

  return (
    <div className="flex w-full flex-col items-center gap-8 py-6">
      <div className="grid w-full max-w-3xl gap-x-8 gap-y-10 sm:grid-cols-2">
        <section data-loader="skeleton" className="flex flex-col gap-3">
          <p className="text-sm font-medium text-foreground">Skeleton</p>
          <DeploymentCard key={run} isLoading={isLoading} />
        </section>
        <section data-loader="blueprint" className="flex flex-col gap-3">
          <p className="text-sm font-medium text-foreground">Blueprint</p>
          <Blueprint key={run} loading={isLoading} className="w-full">
            <DeploymentCard isLoading={isLoading} />
          </Blueprint>
        </section>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setIsLoading(true)
          setRun(run + 1)
        }}
      >
        Load again
      </Button>
    </div>
  )
}
