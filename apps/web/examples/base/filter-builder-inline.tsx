"use client"

import * as React from "react"

import {
  FilterBuilder,
  type PropertyFilterGroup,
} from "@/styles/base-fabricator/ui/filter-builder"
import type { PropertyDefinition } from "@/styles/base-fabricator/ui/properties"

const properties: PropertyDefinition[] = [
  { id: "company", name: "Company", type: "text" },
  {
    id: "plan",
    name: "Plan",
    type: "select",
    options: [
      { value: "free", label: "Free", color: "gray" },
      { value: "team", label: "Team", color: "blue" },
      { value: "business", label: "Business", color: "purple" },
    ],
  },
  { id: "renewal", name: "Renewal", type: "date" },
  { id: "seats", name: "Seats", type: "number" },
  { id: "spend", name: "Spend", type: "money", settings: { currency: "USD" } },
  { id: "trial", name: "On trial", type: "checkbox" },
]

export function FilterBuilderInline() {
  const [filter, setFilter] = React.useState<PropertyFilterGroup>({
    match: "all",
    filters: [
      { propertyId: "plan", operator: "anyOf", value: ["team", "business"] },
      { propertyId: "renewal", operator: "within", preset: "nextMonth" },
      {
        match: "any",
        filters: [
          { propertyId: "seats", operator: "gte", value: 25 },
          { propertyId: "spend", operator: "gt", value: 4000 },
        ],
      },
    ],
  })

  return (
    <FilterBuilder
      className="w-full max-w-2xl"
      properties={properties}
      value={filter}
      onValueChange={setFilter}
    />
  )
}
