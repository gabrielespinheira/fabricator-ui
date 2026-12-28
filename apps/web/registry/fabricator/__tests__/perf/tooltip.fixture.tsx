import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

import { mountFixture } from "./mount"

const ACTIONS = ["Bold", "Insert a link", "Undo", "Align to the end", "Quote"]

function Trigger({ name, className }: { name: string; className: string }) {
  return (
    <Tooltip>
      <TooltipTrigger className={className} data-name={name}>
        {name[0]}
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}

mountFixture({
  toolbar: () => (
    <TooltipProvider>
      <div className="flex gap-1 p-40">
        {[...ACTIONS, ...ACTIONS].map((name, index) => (
          <Trigger key={index} name={name} className="size-9" />
        ))}
      </div>
    </TooltipProvider>
  ),
  list: () => (
    <TooltipProvider>
      <div data-scroller className="mt-40 h-96 w-80 overflow-auto">
        <div className="sticky top-0 z-10 bg-background">
          <Trigger name="Sticky" className="h-10 w-full" />
        </div>
        {Array.from({ length: 60 }, (_, index) => (
          <Trigger key={index} name={`Row ${index}`} className="h-9 w-full" />
        ))}
      </div>
    </TooltipProvider>
  ),
})
