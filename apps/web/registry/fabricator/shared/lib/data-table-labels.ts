// Every word the Data Table shows or says. Pass `labels` to the table to
// change some, or `translate(DATA_TABLE_LABELS, {…})` to the root to change
// them everywhere.

import {
  type DataTableAggregate,
  type DataTableDatePreset,
  type DataTableFilterKind,
  type DataTableOperator,
} from "./data-table-model"

type DataTableLabels = {
  search: string
  searchPlaceholder: string
  /** The search in a list of a column's options. */
  searchIn(column: string): string
  searchInPlaceholder(column: string): string
  noMatches: string
  yes: string
  no: string
  /** A progress bar whose column has no name. */
  progress: string

  // Sorting
  ascending: string
  descending: string
  clearSort: string
  /** After a header's name, for a screen reader. */
  sortable: string
  /** Said once a sort settles. */
  notSorted: string
  sortedBy(columns: readonly { name: string; isDescending: boolean }[]): string

  // A column's menu
  columnOptions(column: string): string
  move: string
  moveLeft: string
  moveRight: string
  pin: string
  unpin: string
  hideColumn: string
  resize(column: string): string

  // Filters
  filter: string
  filterColumn(column: string): string
  clearFilter: string
  condition(column: string): string
  value(column: string): string
  range(column: string): string
  /** A condition's name; `name` is ours. */
  operator(id: DataTableOperator, name: string): string
  /** A range of days by its name, such as the past week; `name` is ours. */
  preset(id: DataTableDatePreset, name: string): string
  all: string
  checked: string
  unchecked: string
  typeValue: string
  enterValue: string
  from: string
  to: string
  fromOf(column: string): string
  toOf(column: string): string
  and: string
  /** The lowest and the highest value the rows have. */
  inView(from: string, to: string): string

  // Groups
  groupBy: string
  noGrouping: string
  /** In a column's menu. */
  group: string
  ungroup: string
  /** The rows without a value to group by. */
  noGroup: string
  /** Under a group's name: how many rows it has. */
  groupCount(count: string): string
  /** What a group says: its name, its rows, and where it goes on. */
  groupName(name: string, count: string, isContinued: boolean): string
  continued: string
  groupOptions(name: string): string
  collapse: string
  expand: string
  collapseAll: string
  expandAll: string
  hideGroup: string
  selectGroup: string
  hiddenGroups: string
  showGroup(name: string): string

  // Rows with others under them
  /** The button that opens a row, by the row's name. */
  rowsUnder(row: string): string
  expandRows: string
  collapseRows: string
  /** Before a name under another, for a screen reader. Top rows are 1. */
  rowLevel(level: string): string

  // Rows
  open: string
  edit: string
  /** The column with each row's options. */
  options: string
  rowOptions(row: string): string
  selectAll: string
  selectRow(row: string): string
  select: string
  selection: string
  selected(count: string): string
  clearSelection: string

  // Editing
  editOf(column: string): string
  clearDate: string
  openLink(text: string): string

  // Settings
  settings: string
  density: string
  compact: string
  default: string
  comfortable: string
  calculations: string
  rowNumbers: string
  stripedRows: string
  columnLines: string
  columns: string
  columnsShown(shown: string, all: string): string
  showAll: string
  showColumn(column: string): string
  clearFilters: string
  resetColumns: string

  // The footer
  calculate: string
  calculateColumn(column: string): string
  none: string
  /** A calculation's name; `name` is ours. */
  aggregate(id: DataTableAggregate, name: string): string

  // Pages
  rowsPerPage: string
  pageRange(from: string, to: string, count: string): string
  pagination: string
  firstPage: string
  previousPage: string
  nextPage: string
  lastPage: string
  page(page: string): string

  // Nothing to show
  empty: string
  emptyHint: string
  noResults: string
  noResultsHint: string
  /** Every group with rows is hidden. */
  allHidden: string
  allHiddenHint: string
  loading: string
  loadingMore: string
  loadError: string
  loadErrorHint: string
  loadMoreError: string
  tryAgain: string

  // React Native
  /** A filter's button by the kind of value it takes. */
  filterPlaceholder(column: string, kind: DataTableFilterKind): string
  activeFilter(column: string, operator: string, value: string): string
  editFilter: string
  removeFilter(column: string): string
  headHint: string
  sortHint: string
  calculationHint: string
  /** The button that changes how many rows a page has. */
  pageSize(count: string): string
  pageSizeHint: string
  total(column: string): string
}

const DATA_TABLE_LABELS: DataTableLabels = {
  search: "Search",
  searchPlaceholder: "Search…",
  searchIn: (column) => `Search ${column}`,
  searchInPlaceholder: (column) => `Search ${column.toLowerCase()}…`,
  noMatches: "No matches.",
  yes: "Yes",
  no: "No",
  progress: "Progress",

  ascending: "Ascending",
  descending: "Descending",
  clearSort: "Clear sort",
  sortable: "sortable",
  notSorted: "Not sorted",
  sortedBy: (columns) =>
    `Sorted by ${columns
      .map(
        ({ name, isDescending }) =>
          `${name}, ${isDescending ? "descending" : "ascending"}`
      )
      .join(", then ")}`,

  columnOptions: (column) => `${column} options`,
  move: "Move",
  moveLeft: "Move left",
  moveRight: "Move right",
  pin: "Pin",
  unpin: "Unpin",
  hideColumn: "Hide",
  resize: (column) => `Resize ${column}`,

  filter: "Filter",
  filterColumn: (column) => `${column} filter`,
  clearFilter: "Clear filter",
  condition: (column) => `${column} condition`,
  value: (column) => `${column} value`,
  range: (column) => `${column} range`,
  operator: (_, name) => name,
  preset: (_, name) => name,
  all: "All",
  checked: "Checked",
  unchecked: "Unchecked",
  typeValue: "Type a value…",
  enterValue: "Value",
  from: "From",
  to: "To",
  fromOf: (column) => `${column} from`,
  toOf: (column) => `${column} to`,
  and: "and",
  inView: (from, to) => `${from} to ${to} in view`,

  groupBy: "Group by",
  noGrouping: "None",
  group: "Group",
  ungroup: "Ungroup",
  noGroup: "No value",
  groupCount: (count) => count,
  groupName: (name, count, isContinued) =>
    `${name}, ${count}${isContinued ? ", continued" : ""}`,
  continued: "continued",
  groupOptions: (name) => `${name} options`,
  collapse: "Collapse",
  expand: "Expand",
  collapseAll: "Collapse all",
  expandAll: "Expand all",
  hideGroup: "Hide group",
  selectGroup: "Select group",
  hiddenGroups: "Hidden groups",
  showGroup: (name) => `Show ${name}`,

  rowsUnder: (row) => `Rows under ${row}`,
  expandRows: "Expand all rows",
  collapseRows: "Collapse all rows",
  rowLevel: (level) => `Level ${level}`,

  open: "Open",
  edit: "Edit",
  options: "Options",
  rowOptions: (row) => `Row ${row} options`,
  selectAll: "Select all rows",
  selectRow: (row) => `Select row ${row}`,
  select: "Select",
  selection: "Selection",
  selected: (count) => `${count} selected`,
  clearSelection: "Clear selection",

  editOf: (column) => `Edit ${column}`,
  clearDate: "Clear date",
  openLink: (text) => `Open ${text}`,

  settings: "Table settings",
  density: "Density",
  compact: "Compact",
  default: "Default",
  comfortable: "Comfortable",
  calculations: "Calculations",
  rowNumbers: "Row numbers",
  stripedRows: "Striped rows",
  columnLines: "Column lines",
  columns: "Columns",
  columnsShown: (shown, all) => `${shown} of ${all}`,
  showAll: "Show all",
  showColumn: (column) => `Show ${column}`,
  clearFilters: "Clear filters",
  resetColumns: "Reset columns",

  calculate: "Calculate",
  calculateColumn: (column) => `Calculate ${column}`,
  none: "None",
  aggregate: (_, name) => name,

  rowsPerPage: "Rows per page",
  pageRange: (from, to, count) => `${from}–${to} of ${count}`,
  pagination: "Pagination",
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",
  page: (page) => `Page ${page}`,

  empty: "No records",
  emptyHint: "Records show up here once there are some.",
  noResults: "No matching records",
  noResultsHint: "Try another search, or clear the filters.",
  allHidden: "Every group is hidden",
  allHiddenHint: "Show them again to see their rows.",
  loading: "Loading rows",
  loadingMore: "Loading more rows",
  loadError: "Couldn’t load the rows",
  loadErrorHint: "Something went wrong on the way. Try again in a moment.",
  loadMoreError: "Couldn’t load these rows.",
  tryAgain: "Try again",

  filterPlaceholder: (column, kind) =>
    kind === "number" ? "Value" : `Filter ${column}…`,
  activeFilter: (column, operator, value) => `${column} ${operator} ${value}`,
  editFilter: "Edits the filter",
  removeFilter: (column) => `Remove the ${column} filter`,
  headHint: "Opens sort and filter options",
  sortHint: "Sorts the column",
  calculationHint: "Changes the calculation",
  pageSize: (count) => `${count} per page`,
  pageSizeHint: "Changes how many rows a page shows",
  total: (column) => `${column} total`,
}

export { DATA_TABLE_LABELS, type DataTableLabels }
