"use client"

import * as React from "react"
import { BookmarkIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  FilterBuilderAdd,
  FilterBuilderClear,
  FilterBuilderGroup,
  FilterBuilderRoot,
  FilterBuilderRows,
  type FilterCommands,
  type PropertyFilterGroup,
  useFilterBuilderContext,
  useFilterCondition,
} from "@/styles/base-fabricator/ui/filter-builder"
import type { PropertyDefinition } from "@/styles/base-fabricator/ui/properties"
import { Slider } from "@/styles/base-fabricator/ui/slider"

const properties: PropertyDefinition[] = [
  { id: "address", name: "Address", type: "text" },
  { id: "rent", name: "Rent", type: "money", settings: { currency: "USD" } },
  { id: "available", name: "Available", type: "date" },
]

// Every condition counts, so there is nothing to wrap in a group.
const commands: FilterCommands = {
  add: { label: "Narrow it down" },
  wrap: false,
}

/** Rent is picked on a scale, not typed. */
function RentValue() {
  const { filter, change } = useFilterCondition()
  const rent = typeof filter.value === "number" ? filter.value : 2000
  return (
    <span className="flex h-9 items-center gap-(--density-gap-12)">
      <Slider
        aria-label="Rent"
        min={500}
        max={5000}
        step={100}
        value={[rent]}
        onValueChange={(value) =>
          change({
            ...filter,
            value: typeof value === "number" ? value : value[0],
          })
        }
      />
      <span className="w-14 text-end tabular-nums">
        ${rent.toLocaleString("en-US")}
      </span>
    </span>
  )
}

/** A button of our own, on the filter around it. */
function SaveView() {
  const { activeCount } = useFilterBuilderContext()
  return (
    <Button size="sm" disabled={activeCount === 0} className="ms-auto">
      <BookmarkIcon data-icon="inline-start" />
      Save view
    </Button>
  )
}

export function FilterBuilderComposed() {
  const [filter, setFilter] = React.useState<PropertyFilterGroup>({
    match: "all",
    filters: [
      { propertyId: "rent", operator: "lte", value: 2400 },
      { propertyId: "address", operator: "contains", value: "Harbor" },
    ],
  })

  return (
    <FilterBuilderRoot
      properties={properties}
      value={filter}
      onValueChange={setFilter}
      maxDepth={0}
      commands={commands}
      operators={{ number: ["lte", "gte"], text: ["contains"] }}
      renderValue={({ property }) =>
        property?.id === "rent" ? <RentValue /> : undefined
      }
    >
      <FilterBuilderGroup className="w-full max-w-2xl rounded-xl border p-4">
        <FilterBuilderRows />
        <div className="flex flex-wrap items-center gap-(--density-gap-4)">
          <FilterBuilderAdd />
          <FilterBuilderClear />
          <SaveView />
        </div>
      </FilterBuilderGroup>
    </FilterBuilderRoot>
  )
}
