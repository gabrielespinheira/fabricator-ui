import {
  RELEASE_BADGE_LABELS,
  type ReleaseBadge as Release,
} from "@/lib/release-badges"
import { Badge } from "@/registry/native/ui/badge"

/** The docs sidebar's New and Updated pills: info for New, neutral for Updated. */
export function ReleaseBadge({ release }: { release: Release }) {
  return (
    <Badge variant={release === "new" ? "info" : "secondary"}>
      {RELEASE_BADGE_LABELS[release]}
    </Badge>
  )
}
