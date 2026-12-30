import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { createPropertyTypes } from "@/registry/bases/base/lib/property-types"
import {
  FilterBuilder,
  FilterBuilderActions,
  FilterBuilderAdd,
  FilterBuilderAddGroup,
  FilterBuilderClear,
  FilterBuilderCondition,
  type FilterBuilderController,
  FilterBuilderGroup,
  FilterBuilderMatch,
  FilterBuilderMenu,
  FilterBuilderOperator,
  FilterBuilderProperty,
  FilterBuilderRoot,
  FilterBuilderRows,
  FilterBuilderValue,
  getActiveFilters,
  type PropertyFilterGroup,
  useFilterBuilder,
  type UseFilterBuilderOptions,
} from "@/registry/bases/base/ui/filter-builder"
import type { PropertyDefinition } from "@/registry/bases/base/ui/properties"

const name: PropertyDefinition = { id: "name", name: "Name", type: "text" }
const properties: PropertyDefinition[] = [
  name,
  { id: "seats", name: "Seats", type: "number" },
]
const value: PropertyFilterGroup = {
  match: "all",
  filters: [
    { propertyId: "name", operator: "contains", value: "ada" },
    {
      match: "any",
      filters: [
        { propertyId: "seats", operator: "gt", value: 4 },
        { propertyId: "gone", operator: "is", value: "x" },
      ],
    },
  ],
}
const options: UseFilterBuilderOptions = {
  properties,
  value,
  onValueChange: () => {},
}

const draw = (element: React.ReactElement) =>
  renderToStaticMarkup(element).replace(/_R_\w*_|«\w+»|:[rR]\w*:/g, "id")

describe("our own builder", () => {
  // The docs print these as where to start: whatever they need, an app has.
  it("is the parts an app can place", () => {
    const line = draw(<FilterBuilder {...options} />)
    expect(line).toContain("Name")
    expect(
      draw(
        <FilterBuilderRoot {...options}>
          <FilterBuilderGroup>
            <FilterBuilderMatch />
            <FilterBuilderRows />
            <FilterBuilderActions>
              <FilterBuilderAdd />
              <FilterBuilderAddGroup />
              <FilterBuilderClear />
            </FilterBuilderActions>
          </FilterBuilderGroup>
        </FilterBuilderRoot>
      )
    ).toBe(line)
  })

  it("has a root that draws no piece by itself", () => {
    expect(draw(<FilterBuilderRoot {...options} />)).not.toContain("<button")
  })

  it("draws the fields an app has for a value, and keeps the rest", () => {
    const flat: PropertyFilterGroup = {
      match: "all",
      filters: [{ propertyId: "name", operator: "contains", value: "ada" }],
    }
    const html = draw(
      <FilterBuilderRoot {...options} value={flat}>
        <FilterBuilderRows>
          {() => (
            <FilterBuilderCondition>
              <FilterBuilderProperty />
              <FilterBuilderOperator />
              <FilterBuilderValue>
                <input aria-label="Team name" />
              </FilterBuilderValue>
              <FilterBuilderMenu />
            </FilterBuilderCondition>
          )}
        </FilterBuilderRows>
      </FilterBuilderRoot>
    )
    expect(html).toContain("Team name")
    expect(html).not.toContain('value="ada"')
  })
})

/** The builder, and every filter the app is given while `act` uses it. */
function changesOf(
  act: (builder: FilterBuilderController) => void,
  own: Partial<UseFilterBuilderOptions> = {}
) {
  const onValueChange = vi.fn<(next: PropertyFilterGroup) => void>()
  let builder: FilterBuilderController | undefined
  function Reader() {
    builder = useFilterBuilder({ ...options, ...own, onValueChange })
    return null
  }
  renderToStaticMarkup(<Reader />)
  if (builder) act(builder)
  return onValueChange.mock.calls.map(([next]) => next)
}

// One for each default the docs list; the popover and what is typed are in
// filter-builder.browser.mjs.
describe("every default can be changed", () => {
  it("a new condition starts with the first one its kind has, or the app's", () => {
    const first = (own?: Partial<UseFilterBuilderOptions>) =>
      changesOf(
        (builder) => builder.runCommand("add", { property: name }),
        own
      )[0]?.filters.at(-1)
    expect(first()).toMatchObject({ propertyId: "name" })
    expect(first({ operators: { text: ["empty", "contains"] } })).toMatchObject(
      { operator: "empty" }
    )
    expect(
      first({ operators: ({ type }) => (type === "text" ? ["is"] : undefined) })
    ).toMatchObject({ operator: "is" })
  })

  it("a new condition can be the app's own", () => {
    const next = { propertyId: "seats", operator: "is", value: 2 } as const
    expect(
      changesOf((builder) => builder.runCommand("add", { next }))[0]?.filters
    ).toEqual([...value.filters, next])
  })

  it("a group goes one deep, or as deep as the app says", () => {
    const canGroup = (maxDepth?: number) => {
      const found: boolean[] = []
      changesOf(
        (builder) => {
          found.push(
            builder.canRunCommand("add-group", { path: [] }),
            builder.canRunCommand("add-group", { path: [1] })
          )
        },
        { maxDepth }
      )
      return found
    }
    expect(canGroup()).toEqual([true, false])
    expect(canGroup(0)).toEqual([false, false])
    expect(canGroup(3)).toEqual([true, true])
  })

  it("a new group matches the other way, or as the app says", () => {
    const added = (next?: PropertyFilterGroup) =>
      changesOf((builder) =>
        builder.runCommand("add-group", { path: [], next })
      )[0]?.filters.at(-1)
    expect(added()).toEqual({ match: "any", filters: [] })
    expect(added({ match: "all", filters: [] })).toEqual({
      match: "all",
      filters: [],
    })
  })

  it("removing and clearing don't ask, unless the app does", () => {
    const asked = vi.fn()
    expect(
      changesOf((builder) => builder.runCommand("clear"))[0]?.filters
    ).toEqual([])
    expect(
      changesOf(
        (builder) => {
          builder.runCommand("clear")
          builder.runCommand("remove", { path: [0] })
        },
        { commands: { clear: { run: asked }, remove: { run: asked } } }
      )
    ).toEqual([])
    expect(asked).toHaveBeenCalledTimes(2)
  })

  it("a condition on a property that is gone stays until the app drops it", () => {
    expect(draw(<FilterBuilder {...options} />)).toContain("Deleted property")
    const known = new Map(properties.map((entry) => [entry.id, entry]))
    expect(
      JSON.stringify(getActiveFilters(value, known, createPropertyTypes()))
    ).not.toContain("gone")
  })
})
