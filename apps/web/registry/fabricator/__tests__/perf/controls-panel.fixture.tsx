import * as React from "react"

import {
  ControlColor,
  ControlGroup,
  ControlNumber,
  Controls,
  ControlSegmented,
  ControlSelect,
  ControlsEmpty,
  ControlsReset,
  ControlsSearch,
  ControlSwitch,
  createControlsStore,
} from "@/registry/bases/__base__/ui/controls"

import { Counted, mountFixture } from "./mount"

const GROUPS = 10
const ROWS = 20

const kinds = ["number", "slider", "color", "segments", "switch"] as const

const rows = Array.from({ length: GROUPS * ROWS }, (_, index) => ({
  name: `value${index}`,
  label: `Setting ${index}`,
  kind: index % 40 === 39 ? ("select" as const) : kinds[index % kinds.length],
}))

const initialValues = {
  number: 40,
  slider: 40,
  color: "#2563eb",
  segments: "One",
  switch: true,
  select: "Two",
}

const defaults: Record<string, unknown> = Object.fromEntries(
  rows.map(({ name, kind }) => [name, initialValues[kind ?? "number"]])
)

const options = ["One", "Two", "Three"]

function Row({ name, label, kind }: (typeof rows)[number]) {
  switch (kind) {
    case "slider":
      return (
        <ControlNumber name={name} label={label} min={0} max={100} slider />
      )
    case "color":
      return <ControlColor name={name} label={label} />
    case "segments":
      return <ControlSegmented name={name} label={label} options={options} />
    case "switch":
      return <ControlSwitch name={name} label={label} />
    case "select":
      return <ControlSelect name={name} label={label} options={options} />
    default:
      return <ControlNumber name={name} label={label} min={0} max={1000} />
  }
}

const groups = Array.from({ length: GROUPS }, (_, index) =>
  rows.slice(index * ROWS, (index + 1) * ROWS)
)

function Rows() {
  return (
    <>
      <ControlsSearch />
      <ControlsReset />
      {groups.map((group, index) => (
        <ControlGroup key={index} title={`Group ${index}`}>
          {group.map((row) => (
            <Counted key={row.name}>
              <Row {...row} />
            </Counted>
          ))}
        </ControlGroup>
      ))}
      <ControlsEmpty />
    </>
  )
}

const store = createControlsStore(defaults)

function Panel() {
  window.__perf.set = (name: string, value: unknown) => store.set(name, value)
  return (
    <Controls store={store} style={{ width: 300 }}>
      <Rows />
    </Controls>
  )
}

/** The parent holds the values, so it renders with every change. */
function ControlledPanel() {
  const [values, setValues] = React.useState(defaults)
  return (
    <Controls
      values={values}
      defaultValues={defaults}
      onValuesChange={setValues}
      style={{ width: 300 }}
    >
      <Rows />
    </Controls>
  )
}

function OneRow() {
  return (
    <Controls defaultValues={defaults} style={{ width: 300 }}>
      <ControlNumber name="value0" label="Setting 0" />
    </Controls>
  )
}

mountFixture({
  warm: OneRow,
  panel: Panel,
  controlled: ControlledPanel,
})
