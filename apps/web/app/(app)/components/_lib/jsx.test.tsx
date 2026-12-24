import * as React from "react"
import { describe, expect, it } from "vitest"

import { indexExports, UnknownComponentError, withCode, writeJsx } from "./jsx"

function Tabs(props: { children?: React.ReactNode; defaultValue?: string }) {
  return <div>{props.children}</div>
}
function TabsList(props: { children?: React.ReactNode; variant?: string }) {
  return <div>{props.children}</div>
}
function TabsTrigger(props: { children?: React.ReactNode; value: string }) {
  return <button>{props.children}</button>
}
function Button(props: {
  children?: React.ReactNode
  disabled?: boolean
  onClick?: () => void
  render?: React.ReactElement
}) {
  return <button>{props.children}</button>
}
function AreaChart(_props: {
  data: readonly object[]
  index: string
  label: string
}) {
  return <svg />
}
function PlusIcon() {
  return <svg />
}

const NAMES = indexExports({
  "@fabricator-ui/icons": { PlusIcon },
  tabs: { Tabs, TabsList, TabsTrigger },
  button: { Button, buttonVariants: () => "" },
  "area-chart": { AreaChart },
})

describe("writeJsx", () => {
  it("writes the tree and the names it imports", () => {
    const { jsx, imports } = writeJsx(
      <Tabs defaultValue="overview">
        <TabsList variant={undefined}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>
      </Tabs>,
      NAMES
    )
    expect(jsx).toBe(
      [
        '<Tabs defaultValue="overview">',
        "  <TabsList>",
        '    <TabsTrigger value="overview">Overview</TabsTrigger>',
        '    <TabsTrigger value="reports">Reports</TabsTrigger>',
        "  </TabsList>",
        "</Tabs>",
      ].join("\n")
    )
    expect(imports).toEqual({ tabs: ["Tabs", "TabsList", "TabsTrigger"] })
  })

  it("writes booleans, numbers, elements and handlers with code", () => {
    const { jsx, imports } = writeJsx(
      <Button
        disabled
        render={<a href="/docs" />}
        onClick={withCode("() => save()", () => {})}
      >
        <PlusIcon />
        {null}
        Add
      </Button>,
      NAMES
    )
    expect(jsx).toBe(
      [
        '<Button disabled render={<a href="/docs" />} onClick={() => save()}>',
        "  <PlusIcon />",
        "  Add",
        "</Button>",
      ].join("\n")
    )
    expect(imports).toEqual({
      button: ["Button"],
      "@fabricator-ui/icons": ["PlusIcon"],
    })
  })

  it("leaves out handlers without code and writes literals", () => {
    const { jsx } = writeJsx(
      <Tabs
        defaultValue={["a", "b"] as unknown as string}
        {...{ onChange: () => {}, max: 5 }}
      />,
      NAMES
    )
    expect(jsx).toBe('<Tabs defaultValue={["a", "b"]} max={5} />')
  })

  it("puts long data one item per line and closes a long tag on its own line", () => {
    const data = [
      { month: "January", revenue: 36400 },
      { month: "February", revenue: 43000 },
    ]
    const { jsx } = writeJsx(
      <AreaChart data={data} index="month" label="Monthly revenue" />,
      NAMES
    )
    expect(jsx).toBe(
      [
        "<AreaChart",
        "  data={[",
        '    { month: "January", revenue: 36400 },',
        '    { month: "February", revenue: 43000 },',
        "  ]}",
        '  index="month"',
        '  label="Monthly revenue"',
        "/>",
      ].join("\n")
    )
  })

  it("writes a render function from its code", () => {
    const { jsx } = writeJsx(
      <TabsList>
        {withCode("(item) => <span>{item}</span>", () => null) as never}
      </TabsList>,
      NAMES
    )
    expect(jsx).toBe("<TabsList>{(item) => <span>{item}</span>}</TabsList>")
  })

  it("names a component no module exports", () => {
    function Local() {
      return null
    }
    expect(() => writeJsx(<Local />, NAMES)).toThrow(UnknownComponentError)
  })
})
