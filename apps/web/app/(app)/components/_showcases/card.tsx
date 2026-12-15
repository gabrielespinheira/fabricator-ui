import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/styles/base-fabricator/ui/card"
import { Delta } from "@/styles/base-fabricator/ui/delta"

const METRICS = [
  { label: "Revenue", value: "$981K", previous: "from $879.5K", change: 11.5 },
  {
    label: "Spend",
    value: "$1.02M",
    previous: "from $1M",
    change: 2.1,
    isGoodWhenUp: false,
  },
  {
    label: "Churn",
    value: "2.4%",
    previous: "from 2.8%",
    change: -0.4,
    isGoodWhenUp: false,
    unit: "pt" as const,
  },
  { label: "Seats", value: "1,284", previous: "from 1,190", change: 7.9 },
]

// Four KPI cards, two by two (one column on a phone): the title and its delta on one line, the value
// the largest text, the previous value under it.
export function CardShowcase() {
  return (
    <div className="grid w-full max-w-md grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
      {METRICS.map((metric) => (
        <Card key={metric.label}>
          <CardHeader>
            <CardTitle>{metric.label}</CardTitle>
            <CardAction>
              <Delta
                change={metric.change}
                isGoodWhenUp={metric.isGoodWhenUp}
                unit={metric.unit}
              />
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <CardValue>{metric.value}</CardValue>
            <CardValueCaption>{metric.previous}</CardValueCaption>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
