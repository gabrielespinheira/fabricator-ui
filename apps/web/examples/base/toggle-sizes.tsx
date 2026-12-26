import { BookmarkIcon } from "lucide-react"

import { Toggle } from "@/styles/base-fabricator/ui/toggle"

export function ToggleSizes() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      <div className="flex flex-wrap items-center gap-(--density-gap-8)">
        <Toggle variant="outline" aria-label="Toggle small" size="sm">
          Small
        </Toggle>
        <Toggle
          variant="outline"
          aria-label="Toggle default"
          size="default"
          defaultPressed
        >
          Default
        </Toggle>
        <Toggle variant="outline" aria-label="Toggle large" size="lg">
          Large
        </Toggle>
      </div>
      <div className="flex flex-wrap items-center gap-(--density-gap-8)">
        <Toggle variant="outline" aria-label="Bookmark, small" size="sm">
          <BookmarkIcon />
        </Toggle>
        <Toggle
          variant="outline"
          aria-label="Bookmark, default"
          size="default"
          defaultPressed
        >
          <BookmarkIcon />
        </Toggle>
        <Toggle variant="outline" aria-label="Bookmark, large" size="lg">
          <BookmarkIcon />
        </Toggle>
      </div>
    </div>
  )
}
