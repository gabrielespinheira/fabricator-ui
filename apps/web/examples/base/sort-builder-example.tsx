"use client"

import * as React from "react"

import {
  type PropertySort,
  SortBuilder,
} from "@/styles/base-fabricator/ui/filter-builder"
import type { PropertyDefinition } from "@/styles/base-fabricator/ui/properties"

const properties: PropertyDefinition[] = [
  { id: "company", name: "Company", type: "text" },
  { id: "plan", name: "Plan", type: "select", options: [] },
  { id: "renewal", name: "Renewal", type: "date" },
  { id: "seats", name: "Seats", type: "number" },
]

export function SortBuilderExample() {
  const [sort, setSort] = React.useState<PropertySort[]>([
    { propertyId: "renewal", direction: "asc" },
    { propertyId: "seats", direction: "desc" },
  ])

  return (
    <SortBuilder
      className="w-full max-w-lg"
      properties={properties}
      value={sort}
      onValueChange={setSort}
    />
  )
}
