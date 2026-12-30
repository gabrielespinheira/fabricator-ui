import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  FilterBuilder,
  FilterBuilderAdd,
  FilterBuilderGroup,
  FilterBuilderPopover,
  FilterBuilderRoot,
  FilterBuilderRows,
  type FilterCommands,
  type PropertyFilterGroup,
  type PropertySort,
  queryRecords,
  SortBuilder,
  SortBuilderPopover,
} from "@/registry/native/ui/filter-builder"
import {
  type PropertyDefinition,
  PropertyValue,
} from "@/registry/native/ui/properties"
import { Text } from "@/registry/native/ui/text"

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
      { value: "maya", label: "Maya Chen" },
      { value: "daniel", label: "Daniel Okafor" },
      { value: "nora", label: "Nora Ahmed" },
    ],
  },
  { id: "due", name: "Due date", type: "date" },
  { id: "points", name: "Points", type: "number" },
]

type Issue = { id: string; values: Record<string, unknown> }

const issues: Issue[] = [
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

const shownProperties = properties.filter(({ id }) =>
  ["status", "points"].includes(id)
)

function FilterBuilderExample() {
  const [filter, setFilter] = React.useState<PropertyFilterGroup>({
    match: "all",
    filters: [
      { propertyId: "status", operator: "anyOf", value: ["doing", "review"] },
    ],
  })
  const [sort, setSort] = React.useState<PropertySort[]>([
    { propertyId: "points", direction: "desc" },
  ])
  const found = queryRecords(issues, {
    properties,
    getValue: (issue, propertyId) => issue.values[propertyId],
    filter,
    sort,
  })
  return (
    <ExampleWrapper>
      <Example title="Filter and sort">
        <View className="flex-row items-center gap-1 self-stretch">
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
          <Text className="ms-auto text-muted-foreground">
            {found.length} of {issues.length}
          </Text>
        </View>
        <View className="mt-2 self-stretch">
          {found.map((issue) => (
            <View key={issue.id} className="flex-row items-center gap-3 py-2">
              <Text numberOfLines={1} className="flex-1">
                {String(issue.values.name)}
              </Text>
              {shownProperties.map((property) => (
                <PropertyValue
                  key={property.id}
                  property={property}
                  value={issue.values[property.id]}
                  variant="card"
                />
              ))}
            </View>
          ))}
          {found.length === 0 && (
            <Text className="py-6 text-center text-muted-foreground">
              Nothing matches this filter.
            </Text>
          )}
        </View>
      </Example>
      <Example title="In the page">
        <InlineExample />
      </Example>
      <Example title="Sort">
        <SortBuilder
          properties={properties}
          value={sort}
          onValueChange={setSort}
        />
      </Example>
      <Example title="Only the pieces you want">
        <ComposedExample />
      </Example>
    </ExampleWrapper>
  )
}

function InlineExample() {
  const [filter, setFilter] = React.useState<PropertyFilterGroup>({
    match: "all",
    filters: [
      { propertyId: "due", operator: "within", preset: "nextWeek" },
      {
        match: "any",
        filters: [
          { propertyId: "owner", operator: "anyOf", value: ["maya"] },
          { propertyId: "points", operator: "gte", value: 5 },
        ],
      },
    ],
  })
  return (
    <FilterBuilder
      properties={properties}
      value={filter}
      onValueChange={setFilter}
    />
  )
}

// One rule for all of them, so there is nothing to wrap in a group.
const commands: FilterCommands = {
  add: { label: "Narrow it down" },
  wrap: false,
}

function ComposedExample() {
  const [filter, setFilter] = React.useState<PropertyFilterGroup>({
    match: "all",
    filters: [{ propertyId: "name", operator: "contains", value: "import" }],
  })
  return (
    <FilterBuilderRoot
      properties={properties}
      value={filter}
      onValueChange={setFilter}
      maxDepth={0}
      commands={commands}
    >
      <FilterBuilderGroup>
        <FilterBuilderRows />
        <FilterBuilderAdd />
      </FilterBuilderGroup>
    </FilterBuilderRoot>
  )
}

export { FilterBuilderExample }
