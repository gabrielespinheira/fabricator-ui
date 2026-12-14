import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons"

import { Badge } from "@/styles/base-fabricator/ui/badge"

// The neutral variants, then the statuses with their icons, each set on its own row.
export function BadgeShowcase() {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Badge>Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="outline">Outline</Badge>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Badge variant="info">
          <InfoIcon />
          Info
        </Badge>
        <Badge variant="success">
          <CircleCheckIcon />
          Success
        </Badge>
        <Badge variant="warning">
          <TriangleAlertIcon />
          Warning
        </Badge>
        <Badge variant="error">
          <CircleAlertIcon />
          Error
        </Badge>
      </div>
    </div>
  )
}
