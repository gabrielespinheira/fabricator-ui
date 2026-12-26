import { BadgeCheck, BookmarkIcon } from "lucide-react"

import { Badge } from "@/styles/base-fabricator/ui/badge"

export function BadgeWithIconLeft() {
  return (
    <div className="flex flex-wrap gap-(--density-gap-8)">
      <Badge variant="secondary">
        <BadgeCheck data-icon="inline-start" />
        Verified
      </Badge>
      <Badge variant="outline">
        Bookmark
        <BookmarkIcon data-icon="inline-end" />
      </Badge>
    </div>
  )
}
