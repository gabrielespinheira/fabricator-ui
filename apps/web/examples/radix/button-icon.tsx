import { CircleFadingArrowUpIcon } from "lucide-react"

import { Button } from "@/styles/radix-nova/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/radix-nova/ui/tooltip"

export default function ButtonIcon() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Upload">
          <CircleFadingArrowUpIcon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Upload</TooltipContent>
    </Tooltip>
  )
}
