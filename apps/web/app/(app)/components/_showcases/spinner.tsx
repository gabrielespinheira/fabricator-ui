import { SPINNERS } from "@/styles/base-fabricator/lib/spinner-model"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

// Eight of the patterns; the docs page shows all of them.
const SHOWN = SPINNERS.slice(0, 8)

export function SpinnerShowcase() {
  return (
    <div className="grid w-full max-w-sm grid-cols-4 gap-x-4 gap-y-7">
      {SHOWN.map(({ value, label }) => (
        <div key={value} className="flex flex-col items-center gap-3">
          <Spinner
            variant={value}
            className="size-8"
            aria-label={`${label} loading`}
          />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  )
}
