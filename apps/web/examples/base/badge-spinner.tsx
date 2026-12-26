import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

export function BadgeWithSpinner() {
  return (
    <div className="flex flex-wrap gap-(--density-gap-8)">
      <Badge variant="destructive">
        <Spinner data-icon="inline-start" />
        Deleting
      </Badge>
      <Badge variant="secondary">
        Generating
        <Spinner data-icon="inline-end" />
      </Badge>
    </div>
  )
}
