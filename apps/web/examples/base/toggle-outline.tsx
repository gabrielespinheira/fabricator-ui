import { BoldIcon, ItalicIcon } from "lucide-react"

import { Toggle } from "@/styles/base-fabricator/ui/toggle"

export function ToggleOutline() {
  return (
    <div className="flex flex-wrap items-center gap-(--density-gap-8)">
      <Toggle variant="outline" aria-label="Toggle italic">
        <ItalicIcon />
        Italic
      </Toggle>
      <Toggle variant="outline" aria-label="Toggle bold" defaultPressed>
        <BoldIcon />
        Bold
      </Toggle>
    </div>
  )
}
