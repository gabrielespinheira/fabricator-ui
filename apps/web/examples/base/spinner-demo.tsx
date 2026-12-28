import { Spinner } from "@/styles/base-fabricator/ui/spinner"

const patterns = [
  "orbit",
  "ring",
  "wave",
  "equalizer",
  "bloom",
  "braid",
  "quad-swap",
  "bounce",
] as const

const states = [
  ["Thinking", "bloom"],
  ["Reasoning", "braid"],
  ["Working", "quad-swap"],
  ["Writing", "bounce"],
] as const

export function SpinnerDemo() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-32)">
      <div className="grid grid-cols-4 gap-y-7">
        {patterns.map((variant) => (
          <div
            key={variant}
            className="flex flex-col items-center gap-(--density-gap-12)"
          >
            <Spinner variant={variant} className="size-8" aria-hidden="true" />
            <span className="text-center type-sm whitespace-nowrap text-muted-foreground capitalize max-[375px]:type-xs">
              {variant.replace("-", " ")}
            </span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-y-(--density-gap-16) border-t pt-6 sm:grid-cols-4">
        {states.map(([label, variant]) => (
          <span
            key={label}
            className="inline-flex items-center justify-center gap-(--density-gap-8) type-sm"
          >
            <Spinner variant={variant} className="size-4" aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}
