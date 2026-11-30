import { Rating } from "@/styles/base-fabricator/ui/rating"

export function RatingShowcase() {
  return (
    <div className="flex flex-col items-center gap-5">
      <Rating defaultValue={4} size="lg" aria-label="Your rating" />
      <Rating
        defaultValue={3.5}
        step={0.5}
        variant="warning"
        aria-label="Half stars"
      />
      <Rating value={4.6} readOnly size="sm" aria-label="Rated 4.6 of 5" />
    </div>
  )
}
