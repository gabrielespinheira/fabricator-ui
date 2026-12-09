import { CircleFadingArrowUpIcon } from "lucide-react"

import { Button } from "@/styles/aria-nova/ui/button"
import { Tooltip, TooltipTrigger } from "@/styles/aria-nova/ui/tooltip"

export default function ButtonIcon() {
  return (
    <TooltipTrigger>
      <Button variant="outline" size="icon" aria-label="Upload">
        <CircleFadingArrowUpIcon />
      </Button>
      <Tooltip>Upload</Tooltip>
    </TooltipTrigger>
  )
}
