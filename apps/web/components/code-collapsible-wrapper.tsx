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
      className={cn("group/collapsible relative md:-mx-1", className)}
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
        className="relative mt-6 overflow-hidden group-data-[state=closed]/collapsible:max-h-64 group-data-[state=closed]/collapsible:[content-visibility:auto] [&>figure]:mt-0 [&>figure]:md:mx-0!"
      >
        {children}
      </div>
      <button
        type="button"
        aria-expanded={isOpened}
        aria-controls={contentId}
        onClick={toggle}
        className="absolute inset-x-0 -bottom-2 flex h-20 items-center justify-center rounded-b-lg bg-gradient-to-b from-code/70 to-code text-sm text-muted-foreground group-data-[state=open]/collapsible:hidden"
      >
        {label}
      </button>
    </div>
  )
}
