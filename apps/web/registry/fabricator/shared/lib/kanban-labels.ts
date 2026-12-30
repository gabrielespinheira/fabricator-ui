// Every word a Kanban board shows or says. Pass `labels` to the board to
// change some, or `translate(KANBAN_LABELS, {…})` to the root to change them
// everywhere. Counts come written for the board's locale.

type KanbanLabels = {
  /** What the board is called when it has no `label`. */
  board: string
  noColumns: string
  /** The lane of cards without one. */
  noLane: string
  /** The column of cards without a value, by its property. */
  noValue(property: string): string
  /** The same column on a board that groups by no property. */
  unassigned: string
  /** The column of cards whose own column is gone. */
  unknown: string
  /** A card without a title. */
  untitled: string
  /** The columns of a checkbox and of a switch. */
  unchecked: string
  checked: string
  off: string
  on: string

  // A card
  open: string
  moveTo: string
  moveToTop: string
  moveToBottom: string
  moveUp: string
  moveDown: string
  moveLeft: string
  moveRight: string
  /** A column in a lane, in the list of places to move to. */
  place(column: string, lane: string): string
  edit: string
  select: string
  deselect: string
  selectAll: string
  duplicate: string
  archive: string
  archiveCards(count: string): string
  delete: string
  deleteCards(count: string): string
  cardActions(card: string): string
  /** Where a card sits, for a screen reader. */
  cardPosition(position: string, count: string): string

  // Adding a card
  newCard: string
  /** The add button of one column: `add` is its text. */
  addIn(add: string, column: string): string
  cardTitle: string
  composerHint: string

  // A column
  columnOptions(column: string): string
  rename: string
  nameOf(column: string): string
  color: string
  /** A color's name; `name` is ours. */
  colorName(id: string, name: string): string
  setLimit: string
  changeLimit: string
  limitOf(column: string): string
  noLimit: string
  moveColumn: string
  moveColumnLeft: string
  moveColumnRight: string
  collapse: string
  expand: string
  expandColumn(column: string): string
  hideColumn: string
  deleteColumn: string
  deleteWhenEmpty: string
  locked: string
  cardsIn(column: string): string
  /** The number in a column's header; `limit` when it has one. */
  cardCount(count: string, limit: string | undefined): string
  shownOf(shown: string, all: string): string
  /** What follows the number, for a screen reader. */
  countHint(limit: string | undefined, isOver: boolean): string
  /** In a header a card is held over, when its order won't show. */
  sortedBy(property: string | undefined): string
  addColumn: string
  newColumnName: string
  columnName: string
  hidden: string
  hiddenColumns: string
  showColumn(column: string): string

  // A column's cards
  empty: string
  noMatches: string
  loading: string
  loadingMore: string
  loadMore: string
  loadFailed: string
  loadMoreFailed: string
  tryAgain: string

  // The toolbar
  saving: string
  search: string
  filter: string
  filterCards: string
  /** What the filter is on, for a screen reader. */
  filteredBy(properties: string): string
  changeFilter(property: string): string
  allFilters: string
  clear: string
  clearAll: string
  clearFilters: string
  searchIn(property: string): string
  picked(count: string): string
  group: string
  groupCards: string
  groupCardsBy(property: string): string
  columns: string
  sort: string
  sortCards: string
  sortCardsBy(properties: string): string
  manualOrder: string
  sortBy: string
  thenBy: string
  thenByProperty(property: string): string
  ascending: string
  descending: string
  removeSort: string
  view: string
  viewOptions: string
  colorColumns: string
  hideEmptyColumns: string
  onCards: string
  cover: string
  picture: string
  coverPicture(property: string): string
  none: string
  fitPicture: string

  // The cards picked
  selectedCards: string
  selected(count: string): string
  move: string
  moveSelected: string
  editSelected: string
  clearSelection: string

  // Messages
  undo: string
  retry: string
  dismiss: string
  saveFailed: string
  /** A change that waited for a card the app then turned down. */
  notCreated: string
  /** One card by its title, or several by how many. */
  cards(count: string): string
  added(card: string): string
  /** Said while a card moves between places, with where it landed. */
  movedToPosition(card: string, column: string, position: string): string
  moved(card: string, column: string): string
  changed(property: string, card: string): string
  duplicated(card: string): string
  archived(card: string): string
  deleted(card: string): string
  undone: string

  // Why a card can't move
  blocked(column: string, reason: string): string
  columnUnavailable: string
  needsMoveRule: string
  readOnlyColumn: string
  limitReached(limit: string): string
  cannotMove: string
  cannotChangeLane: string

  // React Native
  filterHint: string
  loadingCards: string
  actions: string
}

const KANBAN_LABELS: KanbanLabels = {
  board: "Kanban board",
  noColumns: "No columns to show.",
  noLane: "No lane",
  noValue: (property) => `No ${property.toLowerCase()}`,
  unassigned: "Unassigned",
  unknown: "Unknown",
  untitled: "Untitled",
  unchecked: "Unchecked",
  checked: "Checked",
  off: "Off",
  on: "On",

  open: "Open",
  moveTo: "Move to",
  moveToTop: "Move to top",
  moveToBottom: "Move to bottom",
  moveUp: "Move up",
  moveDown: "Move down",
  moveLeft: "Move to the column on the left",
  moveRight: "Move to the column on the right",
  place: (column, lane) => `${column} · ${lane}`,
  edit: "Edit",
  select: "Select",
  deselect: "Deselect",
  selectAll: "Select all in column",
  duplicate: "Duplicate",
  archive: "Archive",
  archiveCards: (count) => `Archive ${count} cards`,
  delete: "Delete",
  deleteCards: (count) => `Delete ${count} cards`,
  cardActions: (card) => `Actions for ${card}`,
  cardPosition: (position, count) => `Card ${position} of ${count}`,

  newCard: "New card",
  addIn: (add, column) => `${add} in ${column}`,
  cardTitle: "Card title",
  composerHint: "Enter to add, Esc to close",

  columnOptions: (column) => `${column} options`,
  rename: "Rename",
  nameOf: (column) => `Name of ${column}`,
  color: "Color",
  colorName: (_id, name) => name,
  setLimit: "Set a limit",
  changeLimit: "Change limit",
  limitOf: (column) => `Card limit for ${column}`,
  noLimit: "No limit",
  moveColumn: "Move",
  moveColumnLeft: "Move left",
  moveColumnRight: "Move right",
  collapse: "Collapse",
  expand: "Expand",
  expandColumn: (column) => `Expand ${column}`,
  hideColumn: "Hide from view",
  deleteColumn: "Delete column",
  deleteWhenEmpty: "Delete when empty",
  locked: "Locked",
  cardsIn: (column) => `Cards in ${column}`,
  cardCount: (count, limit) => (limit ? `${count}/${limit}` : count),
  shownOf: (shown, all) => `${shown} of ${all}`,
  countHint: (limit, isOver) =>
    limit === undefined
      ? " cards"
      : isOver
        ? ` cards, over the limit of ${limit}`
        : ` cards, limit ${limit}`,
  sortedBy: (property) => `Sorted by ${property ?? "a property"}`,
  addColumn: "Add column",
  newColumnName: "New column name",
  columnName: "Column name",
  hidden: "Hidden",
  hiddenColumns: "Hidden columns",
  showColumn: (column) => `Show ${column}`,

  empty: "No cards yet",
  noMatches: "No matching cards",
  loading: "Loading cards…",
  loadingMore: "Loading more cards…",
  loadMore: "Load more",
  loadFailed: "Couldn’t load cards.",
  loadMoreFailed: "Couldn’t load more cards.",
  tryAgain: "Try again",

  saving: "Saving…",
  search: "Search cards",
  filter: "Filter",
  filterCards: "Filter cards",
  filteredBy: (properties) => `Filter: ${properties}`,
  changeFilter: (property) => `Change ${property.toLowerCase()} filter`,
  allFilters: "All filters",
  clear: "Clear",
  clearAll: "Clear all",
  clearFilters: "Clear filters",
  searchIn: (property) => `Search ${property.toLowerCase()}…`,
  picked: (count) => `${count} selected`,
  group: "Group",
  groupCards: "Group cards",
  groupCardsBy: (property) => `Group cards by ${property}`,
  columns: "Columns",
  sort: "Sort",
  sortCards: "Sort cards",
  sortCardsBy: (properties) => `Sort cards by ${properties}`,
  manualOrder: "Manual order",
  sortBy: "Sort by",
  thenBy: "Then by",
  thenByProperty: (property) => `Then by ${property}`,
  ascending: "Ascending",
  descending: "Descending",
  removeSort: "Remove",
  view: "View",
  viewOptions: "View options",
  colorColumns: "Color columns",
  hideEmptyColumns: "Hide empty columns",
  onCards: "On cards",
  cover: "Cover",
  picture: "Picture",
  coverPicture: (property) => `Cover picture: ${property}`,
  none: "None",
  fitPicture: "Fit the whole picture",

  selectedCards: "Selected cards",
  selected: (count) => `${count} selected`,
  move: "Move",
  moveSelected: "Move selected cards",
  editSelected: "Edit selected cards",
  clearSelection: "Clear selection",

  undo: "Undo",
  retry: "Retry",
  dismiss: "Dismiss",
  saveFailed: "Changes could not be saved.",
  notCreated: "This card couldn’t be created, so its change waits.",
  cards: (count) => `${count} cards`,
  added: (card) => `Added ${card}.`,
  movedToPosition: (card, column, position) =>
    `Moved ${card} to ${column}, position ${position}.`,
  moved: (card, column) => `Moved ${card} to ${column}.`,
  changed: (property, card) => `Changed ${property.toLowerCase()} of ${card}.`,
  duplicated: (card) => `Duplicated ${card}.`,
  archived: (card) => `Archived ${card}.`,
  deleted: (card) => `Deleted ${card}.`,
  undone: "Undone.",

  blocked: (column, reason) => `${column}: ${reason}`,
  columnUnavailable: "This column is not available.",
  needsMoveRule: "This board needs a move rule for custom columns.",
  readOnlyColumn: "Read-only column",
  limitReached: (limit) => `Limit of ${limit} reached`,
  cannotMove: "This card can't move here",
  cannotChangeLane: "This card can't change lanes",

  filterHint: "Opens the filters",
  loadingCards: "Loading cards",
  actions: "Actions",
}

const counts = new Map<string, Intl.NumberFormat>()

/** A number of cards as a locale writes it. */
function formatKanbanCount(count: number, locale: string) {
  let format = counts.get(locale)
  if (!format) {
    format = new Intl.NumberFormat(locale)
    counts.set(locale, format)
  }
  return format.format(count)
}

export { formatKanbanCount, KANBAN_LABELS, type KanbanLabels }
