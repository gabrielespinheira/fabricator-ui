"use client"

import * as React from "react"
import { cn } from "cn"

import { DirectionProvider } from "@/registry/bases/base/ui/direction"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"

export function ComponentPreviewTabs({
  className,
  previewClassName,
  align = "center",
  hideCode = false,
  chromeLessOnMobile = false,
  component,
  source,
  // Kept for callers; the code view shows the full source instead.
  sourcePreview: _sourcePreview,
  ...props
}: React.ComponentProps<"div"> & {
  previewClassName?: string
  align?: "center" | "start" | "end"
  hideCode?: boolean
  chromeLessOnMobile?: boolean
  component: React.ReactNode
  source: React.ReactNode
  sourcePreview?: React.ReactNode
}) {
  const preview = (
    <LtrProviders>
      <div data-slot="preview" dir="ltr">
        <div
          data-align={align}
          data-chromeless={chromeLessOnMobile}
          className={cn(
            "preview relative flex h-72 w-full justify-center p-10 data-[align=center]:items-center data-[align=end]:items-start data-[align=start]:items-start data-[chromeless=true]:h-auto data-[chromeless=true]:p-0 sm:data-[align=end]:items-end",
            previewClassName
          )}
        >
          {component}
        </div>
      </div>
    </LtrProviders>
  )

  return (
    <div
      data-slot="component-preview"
      data-not-typeset
      className={cn(
        "group relative mt-4 mb-12 flex flex-col overflow-hidden rounded-xl border text-foreground",
        className
      )}
      {...props}
    >
      {hideCode ? (
        preview
      ) : (
        <Tabs defaultValue="preview" className="gap-0">
          <div className="flex h-14 shrink-0 items-center border-b px-3">
            <TabsList aria-label="View">
              <TabsTrigger value="preview">Preview</TabsTrigger>
              <TabsTrigger value="code">Code</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="preview">{preview}</TabsContent>
          <TabsContent value="code">
            <div
              data-slot="code"
              className="relative overflow-hidden **:data-[slot=copy-button]:right-4 [&_[data-rehype-pretty-code-figure]]:m-0! [&_[data-rehype-pretty-code-figure]]:rounded-none [&_[data-rehype-pretty-code-figure]]:border-0 [&_pre]:max-h-[26rem]"
            >
              {source}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

/** The preview's direction provider, fixed to left-to-right. */
function LtrProviders({ children }: { children: React.ReactNode }) {
  return <DirectionProvider direction="ltr">{children}</DirectionProvider>
}
