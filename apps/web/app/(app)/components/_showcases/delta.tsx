import { Delta } from "@/styles/base-fabricator/ui/delta"

// Each change judged by what is good for its metric: more revenue is good,
// more churn is bad, rates move in points, and a missing comparison says so.
const ROWS = [
  { label: "Revenue", value: "$48.2K", change: 12.4 },
  { label: "Signups", value: "3,180", change: -3.1 },
  {
    label: "Churn rate",
    value: "2.4%",
    change: -0.4,
    isGoodWhenUp: false,
    unit: "pt" as const,
  },
  { label: "Support load", value: "412", change: 2.1, isGoodWhenUp: false },
  { label: "Refunds", value: "$0", change: 0 },
  { label: "New region", value: "$1.1K", change: null },
]

export function DeltaShowcase() {
  return (
    <ul className="flex w-full max-w-xs flex-col gap-3 text-sm">
      {ROWS.map((row) => (
        <li key={row.label} className="flex items-center gap-3">
          <span className="flex-1 text-muted-foreground">{row.label}</span>
          <span className="font-medium tabular-nums">{row.value}</span>
          <span className="flex w-24 justify-end whitespace-nowrap">
            <Delta
              change={row.change}
              isGoodWhenUp={row.isGoodWhenUp}
              unit={row.unit}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}
