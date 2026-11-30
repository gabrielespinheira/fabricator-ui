"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, XIcon } from "@fabricator-ui/icons"

import {
  LookColourFields,
  LookColourPlaceholder,
} from "@/components/fabricator/look/look-colour"
import { LookMotionFields } from "@/components/fabricator/look/look-motion"
import { LookShapeFields } from "@/components/fabricator/look/look-shape"
import { useHydrated } from "@/components/fabricator/site-settings"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

const TAB_PANEL = "flex flex-col gap-4 px-1 pt-3 pb-1 outline-none"

// One panel for the whole look, in three tabs that show every choice: the
// colours, the shape, and how it moves. Every setting is the site's, so the
// whole page follows, and the choice is kept in this browser.
export function LookPanel({
  handle,
  onClose,
}: {
  /** The header's drag handle, given by the window that moves the panel. */
  handle: React.ReactNode
  onClose: () => void
}) {
  // The settings live in localStorage: draw placeholders until hydrated.
  const isHydrated = useHydrated()

  return (
    <div className="flex flex-col gap-2 rounded-[22px] bg-surface-3 p-3 pb-2 shadow-surface-5">
      <div className="flex items-start gap-2">
        {handle}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">
          <span className="text-[14px] font-medium">Your look</span>
          <span className="text-[13px] text-muted-foreground">
            Every setting applies to the whole site.
          </span>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close the look settings"
                onClick={onClose}
              />
            }
          >
            <XIcon />
          </TooltipTrigger>
          <TooltipContent>Close</TooltipContent>
        </Tooltip>
      </div>
      <Tabs defaultValue="colour">
        <TabsList aria-label="Look settings" className="w-full">
          <TabsTrigger value="colour">Colour</TabsTrigger>
          <TabsTrigger value="shape">Shape</TabsTrigger>
          <TabsTrigger value="motion">Motion</TabsTrigger>
        </TabsList>
        <TabsContent value="colour" className={TAB_PANEL}>
          {isHydrated ? <LookColourFields /> : <LookColourPlaceholder />}
        </TabsContent>
        <TabsContent value="shape" className={TAB_PANEL}>
          <LookShapeFields />
        </TabsContent>
        <TabsContent value="motion" className={TAB_PANEL}>
          <LookMotionFields />
        </TabsContent>
      </Tabs>
      <Link
        href="/create"
        className="group/link flex items-center justify-between gap-1.5 rounded-lg px-2 py-2.5 text-[13px] font-medium outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        Start a project with this look
        <ArrowRightIcon
          aria-hidden="true"
          className="size-4 transition-transform duration-feedback ease-feedback group-hover/link:translate-x-0.5"
        />
      </Link>
    </div>
  )
}
