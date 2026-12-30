"use client"

import * as React from "react"

import {
  FilterBuilderPopover,
  type PropertyFilterGroup,
  type PropertySort,
  queryRecords,
  SortBuilderPopover,
} from "@/styles/base-fabricator/ui/filter-builder"
import {
  type PropertyDefinition,
  PropertyValue,
} from "@/styles/base-fabricator/ui/properties"

const properties: PropertyDefinition[] = [
  { id: "name", name: "Name", type: "text" },
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "planned", label: "Planned", group: "todo", color: "gray" },
      { value: "doing", label: "Doing", group: "inProgress", color: "blue" },
      {
        value: "review",
        label: "In review",
        group: "inProgress",
        color: "teal",
      },
      { value: "done", label: "Done", group: "complete", color: "green" },
    ],
  },
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: [
      { value: "maya", label: "Maya Chen", image: "/avatars/01.png" },
      { value: "daniel", label: "Daniel Okafor", image: "/avatars/02.png" },
      { value: "nora", label: "Nora Ahmed" },
    ],
  },
  { id: "due", name: "Due date", type: "date" },
  { id: "points", name: "Points", type: "number" },
]

const issues = [
  {
    id: "1",
    values: {
      name: "Rename the invoice columns",
      status: "doing",
      owner: "maya",
      due: "2026-12-30",
      points: 3,
    },
  },
  {
    id: "2",
    values: {
      name: "Retry a failed import",
      status: "review",
      owner: "daniel",
      due: "2027-01-04",
      points: 8,
    },
  },
  {
    id: "3",
    values: {
      name: "Empty state for reports",
      status: "planned",
      owner: "nora",
      points: 2,
    },
  },
  {
    id: "4",
    values: {
      name: "Export as CSV",
      status: "done",
      owner: "maya",
      due: "2026-12-18",
      points: 5,
    },
  },
  {
    id: "5",
    values: {
      name: "Warn before a duplicate",
      status: "doing",
      owner: "daniel",
      due: "2027-01-12",
      points: 5,
    },
  },
]

type Issue = { id: string; values: Record<string, unknown> }

const getValue = (issue: Issue, propertyId: string) => issue.values[propertyId]

export function FilterBuilderExample() {
  const [filter, setFilter] = React.useState<PropertyFilterGroup>({
    match: "all",
    filters: [
      { propertyId: "status", operator: "anyOf", value: ["doing", "review"] },
    ],
  })
  const [sort, setSort] = React.useState<PropertySort[]>([
    { propertyId: "points", direction: "desc" },
  ])
  const found = queryRecords<Issue>(issues, {
    properties,
    getValue,
    filter,
    sort,
  })

  return (
    <div className="flex min-h-80 w-full max-w-2xl flex-col gap-(--density-gap-12)">
      <div className="flex items-center gap-(--density-gap-4)">
        <FilterBuilderPopover
          properties={properties}
          value={filter}
          onValueChange={setFilter}
        />
        <SortBuilderPopover
          properties={properties}
          value={sort}
          onValueChange={setSort}
        />
        <span className="ms-auto type-sm text-muted-foreground tabular-nums">
          {found.length} of {issues.length}
        </span>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border">
        {found.map((issue) => (
          <li
            key={issue.id}
            className="flex flex-wrap items-center gap-x-(--density-gap-16) gap-y-(--density-gap-4) px-3 py-2 type-sm"
          >
            <span className="min-w-40 flex-1 truncate font-medium">
              {String(issue.values.name)}
            </span>
            {properties.slice(1).map((property) => (
              <PropertyValue
                key={property.id}
                property={property}
                value={issue.values[property.id]}
                variant="card"
              />
            ))}
          </li>
        ))}
        {found.length === 0 && (
          <li className="px-3 py-6 text-center type-sm text-muted-foreground">
            Nothing matches this filter.
          </li>
        )}
      </ul>
    </div>
  )
}
