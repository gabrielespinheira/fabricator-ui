export function ShimmerDuration() {
  return (
    <div className="mx-auto grid w-full max-w-lg gap-(--density-gap-24) text-center type-sm text-muted-foreground sm:grid-cols-2">
      <div className="flex flex-col gap-(--density-gap-12)">
        <p className="shimmer">Generating response&hellip;</p>
        <p className="font-mono type-xs">shimmer</p>
      </div>
      <div className="flex flex-col gap-(--density-gap-12)">
        <p className="shimmer shimmer-duration-1000">
          Generating response&hellip;
        </p>
        <p className="font-mono type-xs">shimmer-duration-1000</p>
      </div>
    </div>
  )
}
