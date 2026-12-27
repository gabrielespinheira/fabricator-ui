import { BookmarkIcon } from "lucide-react"

import { Toggle } from "@/styles/base-fabricator/ui/toggle"

export function ToggleDemo() {
  return (
    <Toggle aria-label="Toggle bookmark" size="sm" variant="outline">
      <BookmarkIcon
        data-icon-style="outline"
        className="group-aria-pressed/toggle:fill-foreground"
      />
      Bookmark
    </Toggle>
  )
}
