import { CircleFadingArrowUpIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

export default function ButtonIcon() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="outline" size="icon" aria-label="Upload" />}
      >
        <CircleFadingArrowUpIcon />
      </TooltipTrigger>
      <TooltipContent>Upload</TooltipContent>
    </Tooltip>
  )
}
