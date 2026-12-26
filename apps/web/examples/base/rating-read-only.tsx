import { Rating } from "@/styles/base-fabricator/ui/rating"

export function RatingReadOnly() {
  return (
    <div className="flex items-center gap-(--density-gap-8)">
      <span className="type-sm font-medium tabular-nums">4.3</span>
      <Rating value={4.3} readOnly size="sm" aria-label="Average rating" />
      <span className="type-sm text-muted-foreground">1,284 reviews</span>
    </div>
  )
}
