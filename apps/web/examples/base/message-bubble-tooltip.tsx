import { CheckIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  MessageBubble,
  MessageBubbleContent,
  MessageReactions,
} from "@/styles/base-fabricator/ui/message"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

export function MessageBubbleTooltipDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-16) py-12">
      <MessageBubble variant="secondary">
        <MessageBubbleContent>
          Did you remove the stale route?
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubble align="end">
        <MessageBubbleContent>
          Yes, removed it from the registry.
        </MessageBubbleContent>
        <MessageReactions>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button variant="ghost" size="icon-xs" aria-label="Read" />
              }
            >
              <CheckIcon />
            </TooltipTrigger>
            <TooltipContent>Read on Jan 5, 2026 at 4:32 PM</TooltipContent>
          </Tooltip>
        </MessageReactions>
      </MessageBubble>
    </div>
  )
}
