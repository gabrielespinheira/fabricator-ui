import { Example, ExampleWrapper } from "@/examples/native/example"

import { InstrumentDial } from "@/registry/native/ui/instrument-dial"

const health = [
  { name: "Uptime", value: 99.2, min: 90, max: 100 },
  { name: "Latency", value: 182, min: 0, max: 400 },
  { name: "Requests", value: 7_420, min: 0, max: 10_000 },
]

const units: Record<string, (value: number) => string> = {
  Uptime: (value) => `${value.toFixed(1)}%`,
  Latency: (value) => `${Math.round(value)} ms`,
  Requests: (value) => `${(value / 1000).toFixed(1)}K/s`,
}

const percent = (value: number) => `${Math.round(value)}%`

export function InstrumentDialExample() {
  return (
    <ExampleWrapper>
      <Example title="Arc" className="items-stretch">
        <InstrumentDial
          data={health}
          minKey="min"
          maxKey="max"
          label="Service health"
          formatValue={(value, name) => units[name]?.(value) ?? `${value}`}
        />
      </Example>
      <Example title="Full circle" className="items-stretch">
        <InstrumentDial
          data={[{ name: "CPU", value: 64 }]}
          label="CPU load"
          shape="full"
          formatValue={percent}
        />
      </Example>
      <Example title="Half circle with numerals" className="items-stretch">
        <InstrumentDial
          data={[
            { name: "Build queue", value: 34 },
            { name: "Runners busy", value: 18 },
          ]}
          max={50}
          ticks={26}
          majorEvery={5}
          label="Build capacity"
          shape="half"
          numerals
        />
      </Example>
      <Example title="Live" className="items-stretch">
        <InstrumentDial
          data={[
            { name: "Throughput", value: 72 },
            { name: "Error budget", value: 41 },
          ]}
          label="Live traffic"
          shape="half"
          trail={0.8}
          live
          formatValue={percent}
        />
      </Example>
    </ExampleWrapper>
  )
}
