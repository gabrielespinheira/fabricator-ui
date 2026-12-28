"use client"

import * as React from "react"

import { Blueprint } from "@/styles/base-fabricator/ui/blueprint"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"

const STATS = [
  { label: "Tasks", value: "128" },
  { label: "Done", value: "86" },
  { label: "Due", value: "Dec 12" },
]

export function BlueprintLoading() {
  const [run, setRun] = React.useState(0)
  const [isLoading, setIsLoading] = React.useState(true)

  // Stands in for a request that takes a few seconds.
  React.useEffect(() => {
    const timeout = setTimeout(() => setIsLoading(false), 3000)
    return () => clearTimeout(timeout)
  }, [run])

  return (
    <div className="flex w-full flex-col items-center gap-(--density-gap-32) py-8">
      <Blueprint key={run} loading={isLoading} className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle>Q4 launch</CardTitle>
            <CardDescription>Website, docs and the new CLI.</CardDescription>
          </CardHeader>
          {/* The stats wait in a box of their own height. */}
          <CardContent className="h-16">
            {isLoading ? (
              <Skeleton className="size-full" />
            ) : (
              <div className="grid h-full grid-cols-3 gap-(--density-gap-12)">
                {STATS.map(({ label, value }) => (
                  <div
                    key={label}
                    className="flex flex-col justify-center gap-(--density-gap-4) rounded-lg bg-muted px-3"
                  >
                    <span className="type-xs text-muted-foreground">
                      {label}
                    </span>
                    <span className="type-sm font-medium text-foreground">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </Blueprint>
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
