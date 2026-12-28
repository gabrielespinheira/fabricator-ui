import { InfoIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  MessageBubble,
  MessageBubbleContent,
  MessageReactions,
} from "@/styles/base-fabricator/ui/message"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

export function MessageBubblePopoverDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-16) py-12">
      <MessageBubble align="end">
        <MessageBubbleContent>Run the build script.</MessageBubbleContent>
      </MessageBubble>
      <MessageBubble variant="destructive">
        <MessageBubbleContent>Failed to run the command.</MessageBubbleContent>
        <MessageReactions>
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Show error details"
                  className="aria-expanded:text-destructive-mark"
                />
              }
            >
              <InfoIcon />
            </PopoverTrigger>
            <PopoverContent>
              <PopoverHeader>
                <PopoverTitle className="type-sm">
                  Command failed with exit code 1
                </PopoverTitle>
                <PopoverDescription className="type-sm">
                  ENOENT: no such file or directory, open pnpm-lock.yaml
                </PopoverDescription>
              </PopoverHeader>
            </PopoverContent>
          </Popover>
        </MessageReactions>
      </MessageBubble>
    </div>
  )
}
