"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  type ChartConfig,
  ChartLayer,
  ChartPlot,
  ChartReferenceLine,
} from "@/styles/base-fabricator/ui/chart-kit"

// Support tickets: when each was opened, the minutes to its first reply and
// how many messages it took.
const tickets = [
  { opened: "2026-11-02T09:12", reply: 14, messages: 3 },
  { opened: "2026-11-02T10:40", reply: 32, messages: 5 },
  { opened: "2026-11-02T13:05", reply: 21, messages: 2 },
  { opened: "2026-11-02T16:48", reply: 58, messages: 9 },
  { opened: "2026-11-03T08:31", reply: 11, messages: 2 },
  { opened: "2026-11-03T09:54", reply: 27, messages: 4 },
  { opened: "2026-11-03T11:20", reply: 74, messages: 14 },
  { opened: "2026-11-03T11:47", reply: 66, messages: 6 },
  { opened: "2026-11-03T14:26", reply: 39, messages: 3 },
  { opened: "2026-11-03T17:02", reply: 47, messages: 7 },
  { opened: "2026-11-04T09:08", reply: 18, messages: 3 },
  { opened: "2026-11-04T10:15", reply: 24, messages: 2 },
  { opened: "2026-11-04T13:39", reply: 35, messages: 11 },
  { opened: "2026-11-04T15:51", reply: 29, messages: 4 },
  { opened: "2026-11-05T08:47", reply: 9, messages: 1 },
  { opened: "2026-11-05T10:33", reply: 42, messages: 5 },
  { opened: "2026-11-05T12:18", reply: 88, messages: 16 },
  { opened: "2026-11-05T14:55", reply: 31, messages: 3 },
  { opened: "2026-11-05T16:20", reply: 53, messages: 8 },
  { opened: "2026-11-06T09:26", reply: 16, messages: 2 },
  { opened: "2026-11-06T11:11", reply: 22, messages: 6 },
  { opened: "2026-11-06T13:44", reply: 37, messages: 4 },
  { opened: "2026-11-06T15:30", reply: 45, messages: 12 },
]

const config = {
  reply: { label: "First reply" },
} satisfies ChartConfig

/** A dot's area grows with its ticket's messages. */
const getRadius = (messages: number) => 2 + Math.sqrt(messages) * 2

export function LineChartScatter() {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Time to first reply</CardTitle>
        <CardDescription>
          A dot for each ticket, larger with more messages
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartPlot
          data={tickets}
          index="opened"
          scale="time"
          config={config}
          label="Time to first reply by ticket"
          domain={[0, 100]}
          formatValue={(value) => `${value} min`}
        >
          <ChartReferenceLine y={60} label="Promised" dashed />
          <ChartLayer<(typeof tickets)[number]>>
            {({ data, positions, toY, series, activeIndex }) =>
              data.map((ticket, position) => (
                <circle
                  key={ticket.opened}
                  cx={positions[position]}
                  cy={toY(ticket.reply)}
                  r={getRadius(ticket.messages)}
                  fill={series[0]?.color}
                  fillOpacity={position === activeIndex ? 0.8 : 0.3}
                  stroke={series[0]?.color}
                />
              ))
            }
          </ChartLayer>
        </ChartPlot>
      </CardContent>
    </Card>
  )
}
