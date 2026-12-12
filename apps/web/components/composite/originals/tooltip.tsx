"use client"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/styles/base-fabricator/ui/tooltip"
export function OriginalTooltip() {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="outline" />}>
        Save
      </TooltipTrigger>
      <TooltipContent>Keep a local copy</TooltipContent>
    </Tooltip>
  )
}
