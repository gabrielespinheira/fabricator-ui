import { Marker, MarkerContent } from "@/styles/base-fabricator/ui/marker"

export function MarkerShimmerDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
      <Marker role="status">
        <MarkerContent className="motion-shimmer">Thinking...</MarkerContent>
      </Marker>
      <Marker variant="separator" role="status">
        <MarkerContent className="motion-shimmer">
          Reading 4 files
        </MarkerContent>
      </Marker>
    </div>
  )
}
