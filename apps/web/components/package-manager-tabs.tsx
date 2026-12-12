"use client"

import * as React from "react"
import { PACKAGE_MANAGERS } from "@fabricator-ui/setup"
import { cn } from "cn"

import { usePackageManager } from "@/hooks/use-package-manager"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"

/** The active panel contains the command for the site's saved package manager. */
export function PackageManagerTabs({
  heading,
  children,
  className,
}: {
  heading?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  const { packageManager, setPackageManager } = usePackageManager()

  return (
    <Tabs
      className={cn("min-w-0", className)}
      value={packageManager}
      onValueChange={(value) => {
        const next = PACKAGE_MANAGERS.find((name) => name === value)
        if (next) setPackageManager(next)
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {heading}
        <TabsList aria-label="Package manager">
          {PACKAGE_MANAGERS.map((name) => (
            <TabsTrigger
              key={name}
              value={name}
              className="px-2.5 font-mono text-xs"
            >
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {PACKAGE_MANAGERS.map((name) => (
        <TabsContent
          key={name}
          value={name}
          keepMounted
          hidden={name !== packageManager}
        >
          {name === packageManager && children}
        </TabsContent>
      ))}
    </Tabs>
  )
}
