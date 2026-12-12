"use client"

import * as React from "react"
import { cn } from "cn"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Separator } from "@/styles/base-fabricator/ui/separator"

// Long code shows its first lines until expanded. A plain disclosure rather
// than Collapsible: a closed Collapsible panel is hidden, and this one has to
// stay rendered, clipped to its first lines.
export function CodeCollapsibleWrapper({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const [isOpened, setIsOpened] = React.useState(false)
  const contentId = React.useId()
  const label = isOpened ? "Collapse" : "Expand"
  const toggle = () => setIsOpened((value) => !value)

  return (
    <div
      data-slot="collapsible"
      data-state={isOpened ? "open" : "closed"}
      className={cn(
        "group/collapsible relative mt-4 rounded-xl bg-code shadow-surface-2",
        className
      )}
      {...props}
    >
      <div className="absolute top-1.5 right-9 z-10 flex items-center">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isOpened}
          aria-controls={contentId}
          onClick={toggle}
          className="h-7 rounded-md px-2 text-muted-foreground"
        >
          {label}
        </Button>
        <Separator orientation="vertical" className="mx-1.5 h-4!" />
      </div>
      <div
        id={contentId}
        className="relative overflow-hidden rounded-t-xl group-data-[state=closed]/collapsible:max-h-52 group-data-[state=closed]/collapsible:[content-visibility:auto] group-data-[state=open]/collapsible:rounded-b-xl [&>figure]:mx-0! [&>figure]:mt-0 [&>figure]:rounded-none! [&>figure]:shadow-none!"
      >
        {children}
      </div>
      <button
        type="button"
        aria-expanded={isOpened}
        aria-controls={contentId}
        onClick={toggle}
        className="flex h-10 w-full items-center justify-center rounded-b-xl border-t text-sm font-medium text-muted-foreground transition-colors group-data-[state=open]/collapsible:hidden hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        {label}
      </button>
    </div>
  )
}
