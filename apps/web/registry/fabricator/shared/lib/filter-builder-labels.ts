// Every word the filter builder and the sort builder show or say. Pass
// `labels` to change some, or `translate(FILTER_BUILDER_LABELS, {…})` to the
// root to change them everywhere.

import {
  type DataTableDatePreset,
  type DataTableFilterKind,
  type DataTableOperator,
} from "./data-table-model"
import { type PropertySort } from "./property-model"

type FilterBuilderLabels = {
  // Conditions
  filter: string
  /** The button with some on: "Filter, 2 conditions". */
  filterCount(count: number): string
  /** Around the choice of all or any, in the order your language needs. */
  match: string
  matchEnd: string
  all: string
  any: string
  /** Names that choice, and a group of conditions. */
  matchName: string
  group: string
  /** While there are none. */
  noConditions: string
  addCondition: string
  addGroup: string
  clearAll: string
  /** A row's menu: "More for Status". */
  moreFor(name: string): string
  duplicate: string
  makeGroup: string
  remove: string
  property: string
  condition: string
  value: string
  /** A picker by what it holds: "Condition: Is any of". */
  named(what: string, value: string): string
  /** A condition's name; `name` is ours. */
  operator(id: DataTableOperator, name: string): string
  /** A range's name, such as the past week; `name` is ours. */
  preset(id: DataTableDatePreset, name: string): string
  choose: string
  chooseDate: string
  from: string
  to: string
  and: string
  moreChosen(count: number): string
  searchProperties: string
  noProperties: string
  /** Where a condition's property was. */
  deletedProperty: string

  // Sorting
  sort: string
  sortCount(count: number): string
  noSorts: string
  addSort: string
  sortBy: string
  thenBy: string
  direction: string
  /** A direction's name, by what the property holds. */
  directionName(
    direction: PropertySort["direction"],
    kind: DataTableFilterKind
  ): string
  move: string
  moveUp: string
  moveDown: string
  /** Said after a move. */
  moved(name: string, place: number, count: number): string
}

const FILTER_BUILDER_LABELS: FilterBuilderLabels = {
  filter: "Filter",
  filterCount: (count) =>
    `Filter, ${count} ${count === 1 ? "condition" : "conditions"}`,
  match: "Match",
  matchEnd: "of these",
  all: "all",
  any: "any",
  matchName: "How conditions combine",
  group: "Group of conditions",
  noConditions: "No conditions yet.",
  addCondition: "Add condition",
  addGroup: "Add group",
  clearAll: "Clear all",
  moreFor: (name) => `More for ${name}`,
  duplicate: "Duplicate",
  makeGroup: "Make a group",
  remove: "Remove",
  property: "Property",
  condition: "Condition",
  value: "Value",
  named: (what, value) => `${what}: ${value}`,
  operator: (_, name) => name,
  preset: (_, name) => name,
  choose: "Choose…",
  chooseDate: "Choose a date",
  from: "From",
  to: "To",
  and: "and",
  moreChosen: (count) => `+${count}`,
  searchProperties: "Search properties…",
  noProperties: "No properties found.",
  deletedProperty: "Deleted property",

  sort: "Sort",
  sortCount: (count) =>
    `Sort, ${count} ${count === 1 ? "property" : "properties"}`,
  noSorts: "No sorting yet.",
  addSort: "Add sort",
  sortBy: "Sort by",
  thenBy: "Then by",
  direction: "Direction",
  directionName: (direction, kind) => {
    const isAscending = direction === "asc"
    switch (kind) {
      case "text":
        return isAscending ? "A to Z" : "Z to A"
      case "number":
        return isAscending ? "Low to high" : "High to low"
      case "date":
        return isAscending ? "Earliest first" : "Latest first"
      default:
        return isAscending ? "Ascending" : "Descending"
    }
  },
  move: "Move",
  moveUp: "Move up",
  moveDown: "Move down",
  moved: (name, place, count) => `${name}, ${place} of ${count}`,
}

export { FILTER_BUILDER_LABELS, type FilterBuilderLabels }
