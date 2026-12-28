"use client"

import * as React from "react"
import { ChevronDownIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Collapsible,
  CollapsibleTrigger,
} from "@/styles/base-fabricator/ui/collapsible"
import {
  MessageBubble,
  MessageBubbleContent,
} from "@/styles/base-fabricator/ui/message"

const text = `The accessibility review found two focus states that were visually too subtle in dark mode.

I checked the dialog, menu, and drawer paths because each one renders focusable controls inside a layered surface.

The dialog and drawer are fine. The menu needs the hover and focus tokens split so keyboard focus stays visible when the pointer is not involved.

I also recommend keeping the change in the style file instead of the primitive so the other themes can choose their own focus treatment later.`

const previewLength = 180

export function MessageBubbleCollapsible() {
  const [open, setOpen] = React.useState(false)
  const isLong = text.length > previewLength
  const preview = `${text.slice(0, previewLength)}...`

  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
      <MessageBubble variant="muted">
        <MessageBubbleContent>How can I help you today?</MessageBubbleContent>
      </MessageBubble>

      <MessageBubble variant="muted" align="end">
        <MessageBubbleContent className="whitespace-pre-line">
          <Collapsible open={open} onOpenChange={setOpen}>
            <div>{open || !isLong ? text : preview}</div>
            {isLong ? (
              <CollapsibleTrigger
                render={
                  <Button
                    variant="link"
                    className="gap-(--density-gap-4) p-0 text-muted-foreground"
                  />
                }
              >
                {open ? "Show less" : "Show more"}
                <ChevronDownIcon
                  data-icon="inline-end"
                  className="group-data-panel-open/button:rotate-180"
                />
              </CollapsibleTrigger>
            ) : null}
          </Collapsible>
        </MessageBubbleContent>
      </MessageBubble>
    </div>
  )
}
