import * as React from "react"

import type { FilterCommands } from "@/registry/bases/base/hooks/use-filter-builder"
import { FILTER_BUILDER_LABELS } from "@/registry/bases/base/lib/filter-builder-labels"
import { LocaleProvider, translate } from "@/registry/bases/base/lib/locale"
import type {
  PropertyFilterGroup,
  PropertySort,
} from "@/registry/bases/base/lib/property-model"
import type { PropertyDefinition } from "@/registry/bases/base/lib/property-types"
import {
  FilterBuilder,
  FilterBuilderActions,
  FilterBuilderAdd,
  FilterBuilderCondition,
  FilterBuilderGroup,
  FilterBuilderMenu,
  FilterBuilderPopover,
  FilterBuilderProperty,
  FilterBuilderRoot,
  FilterBuilderRows,
  FilterBuilderValue,
  useFilterCondition,
} from "@/registry/bases/base/ui/filter-builder"
import { SortBuilder } from "@/registry/bases/base/ui/sort-builder"

import { mountFixture } from "./perf/mount"

declare global {
  interface Window {
    __filter: PropertyFilterGroup | undefined
    __sort: PropertySort[]
    __changes: number
  }
}

window.__changes = 0

const properties: PropertyDefinition[] = [
  { id: "title", name: "Title", type: "text" },
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "todo", label: "To do", group: "todo", color: "gray" },
      { value: "doing", label: "Doing", group: "inProgress", color: "blue" },
      { value: "review", label: "Review", group: "inProgress", color: "teal" },
      { value: "done", label: "Done", group: "complete", color: "green" },
    ],
  },
  { id: "due", name: "Due date", type: "date" },
  { id: "points", name: "Points", type: "number" },
  { id: "estimate", name: "Estimate", type: "duration" },
  {
    id: "assignee",
    name: "Assignee",
    type: "person",
    options: [
      { value: "maya", label: "Maya Chen" },
      { value: "daniel", label: "Daniel Okafor" },
    ],
  },
  { id: "urgent", name: "Urgent", type: "checkbox" },
  { id: "files", name: "Files", type: "files" },
]

const full: PropertyFilterGroup = {
  match: "all",
  filters: [
    { propertyId: "status", operator: "anyOf", value: ["doing", "review"] },
    { propertyId: "due", operator: "within", preset: "nextWeek" },
    {
      match: "any",
      filters: [
        { propertyId: "assignee", operator: "anyOf", value: ["maya"] },
        { propertyId: "points", operator: "gt", value: 5 },
      ],
    },
    { propertyId: "gone", operator: "contains", value: "x" },
  ],
}

function useFilter(first?: PropertyFilterGroup) {
  const [value, setValue] = React.useState(first)
  React.useLayoutEffect(() => {
    window.__filter = value
  }, [value])
  return {
    properties,
    value,
    onValueChange: (next: PropertyFilterGroup) => {
      window.__changes += 1
      setValue(next)
    },
  }
}

const Frame = ({ children }: { children: React.ReactNode }) => (
  <main className="mx-auto max-w-2xl p-4">{children}</main>
)

function Empty() {
  return (
    <Frame>
      <FilterBuilder {...useFilter()} />
    </Frame>
  )
}

function Full() {
  return (
    <Frame>
      <FilterBuilder {...useFilter(full)} />
    </Frame>
  )
}

/** An app that answers later, as one that keeps its filter in the address. */
function Slow() {
  const { onValueChange, ...filter } = useFilter({
    match: "all",
    filters: [{ propertyId: "title", operator: "contains" }],
  })
  return (
    <Frame>
      <FilterBuilder
        {...filter}
        onValueChange={(next) => setTimeout(() => onValueChange(next), 120)}
      />
    </Frame>
  )
}

const commands: FilterCommands = {
  wrap: false,
  duplicate: { label: "Clone" },
  "copy-link": {
    label: "Copy link",
    surfaces: ["filter-menu"],
    group: "edit",
    run: ({ item }) => {
      document.title = item && "propertyId" in item ? item.propertyId : "group"
    },
  },
}

function PlainValue() {
  const { filter, change } = useFilterCondition()
  return (
    <input
      aria-label="Own field"
      value={String(filter.value ?? "")}
      onChange={(event) => change({ ...filter, value: event.target.value })}
    />
  )
}

/** Rules, words and parts of an app's own. */
function Parts() {
  return (
    <LocaleProvider
      locale="pt-BR"
      labels={[
        translate(FILTER_BUILDER_LABELS, {
          addCondition: "Adicionar condição",
          operator: (id, name) => (id === "is" ? "é" : name),
        }),
      ]}
    >
      <Frame>
        <FilterBuilderRoot
          {...useFilter({
            match: "all",
            filters: [
              { propertyId: "title", operator: "is", value: "Plan" },
              { propertyId: "due", operator: "on", day: "2026-12-29" },
            ],
          })}
          maxDepth={0}
          commands={commands}
          operators={{ text: ["is", "isNot"], date: ["on"] }}
          renderValue={({ kind }) =>
            kind === "text" ? <PlainValue /> : undefined
          }
        >
          <FilterBuilderGroup>
            <FilterBuilderActions>
              <FilterBuilderAdd />
            </FilterBuilderActions>
            <FilterBuilderRows>
              {({ item }) =>
                "propertyId" in item && item.propertyId === "due" ? (
                  <FilterBuilderCondition>
                    <FilterBuilderProperty />
                    <FilterBuilderValue />
                    <FilterBuilderMenu />
                  </FilterBuilderCondition>
                ) : undefined
              }
            </FilterBuilderRows>
          </FilterBuilderGroup>
        </FilterBuilderRoot>
      </Frame>
    </LocaleProvider>
  )
}

function InPopover() {
  return (
    <Frame>
      <FilterBuilderPopover {...useFilter(full)} />
    </Frame>
  )
}

function Sorted() {
  const [value, setValue] = React.useState<PropertySort[]>([
    { propertyId: "status", direction: "asc" },
    { propertyId: "due", direction: "desc" },
    { propertyId: "points", direction: "desc" },
  ])
  React.useLayoutEffect(() => {
    window.__sort = value
  }, [value])
  return (
    <Frame>
      <SortBuilder
        properties={properties}
        value={value}
        onValueChange={setValue}
      />
    </Frame>
  )
}

mountFixture({
  empty: Empty,
  full: Full,
  slow: Slow,
  parts: Parts,
  popover: InPopover,
  sort: Sorted,
})
