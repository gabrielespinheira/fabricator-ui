export function ShimmerSpread() {
  return (
    <div className="mx-auto grid w-full max-w-lg gap-(--density-gap-24) text-center type-sm text-muted-foreground sm:grid-cols-2">
      <div className="flex flex-col gap-(--density-gap-12)">
        <p className="shimmer shimmer-spread-4">Generating response&hellip;</p>
        <p className="font-mono type-xs">shimmer-spread-4</p>
      </div>
      <div className="flex flex-col gap-(--density-gap-12)">
        <p className="shimmer shimmer-spread-24">Generating response&hellip;</p>
        <p className="font-mono type-xs">shimmer-spread-24</p>
      </div>
    </div>
  )
}
