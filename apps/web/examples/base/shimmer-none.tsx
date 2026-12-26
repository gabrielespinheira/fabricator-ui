export function ShimmerNone() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-12) type-sm text-muted-foreground">
      <p className="shimmer md:shimmer-none">Generating response&hellip;</p>
      <p className="font-mono type-xs">shimmer md:shimmer-none</p>
    </div>
  )
}
