// Every word the Event Calendar and the Resource Timeline show or say. Pass
// `labels` to change some of them, or `translate(EVENT_CALENDAR_LABELS, {…})`
// to the root to change them everywhere.

import { type EventCalendarView } from "./event-calendar-model"
import {
  describeRecurrence,
  type RecurrenceRule,
} from "./event-calendar-recurrence"

type EventCalendarLabels = {
  // The header
  today: string
  /** Before the view's name: "Previous week". */
  previous(view: string): string
  next(view: string): string
  chooseDate: string
  view: string
  create: string
  /** A view's name; `days` is how many the N-day view shows. */
  viewName(view: EventCalendarView, days: number): string
  /** What a view's shortcut does: "Week view". */
  showView(view: EventCalendarView): string
  // Settings
  settings: string
  showWeekends: string
  showWeekNumbers: string
  weekStartsOn: string
  timeFormat: string
  snapTo: string
  /** A length of time: "15 minutes", "1 hour". */
  duration(minutes: number): string
  // Commands
  open: string
  edit: string
  move: string
  resize: string
  duplicate: string
  delete: string
  undo: string
  redo: string
  zoomIn: string
  zoomOut: string
  // The shortcuts list
  shortcuts: string
  shortcutsDescription: string
  createEvent: string
  nextPeriod: string
  previousPeriod: string
  openFocused: string
  editFocused: string
  deleteFocused: string
  pickUp: string
  changeLength: string
  // An event
  event: string
  /** In place of a title an event doesn't have. */
  noTitle: string
  allDay: string
  /** What a screen reader calls the hours, under the all-day row. */
  timed: string
  /** After an event a screen reader reads, while it's being saved. */
  saving: string
  tentative: string
  newEvent: string
  editEvent: string
  duplicateEvent: string
  deleteEvent: string
  eventDetails: string
  close: string
  // The form
  formDescription: string
  title: string
  addTitle: string
  starts: string
  startTime: string
  ends: string
  endTime: string
  repeat: string
  doesNotRepeat: string
  /** A repeat rule in words. The default writes English. */
  repeats(
    rule: RecurrenceRule,
    options: { start?: Date; locale?: string; timeZone?: string }
  ): string
  /** For a rule from another app that can't be put into words. */
  repeatsSomehow: string
  resource: string
  calendar: string
  location: string
  addLocation: string
  description: string
  addDescription: string
  moreOptions: string
  cancel: string
  save: string
  nothingMatches: string
  // A repeating event
  editRecurring: string
  deleteRecurring: string
  whichEvents: string
  thisEvent: string
  followingEvents: string
  allEvents: string
  // Beside the grid
  calendars: string
  /** A day of the mini month. */
  dayName(day: string, state: { isToday: boolean; isSelected: boolean }): string
  // States
  loadFailed: string
  tryAgain: string
  noEvents: string
  noEventsDescription: string
  createAnEvent: string
  moreEvents(count: number): string
  // Moving with the keyboard
  pickedUp(title: string): string
  moveCancelled: string
  // Placing something from outside
  placing(title: string): string
  // What a screen reader offers in place of a drag, on a phone or a tablet
  holdToMove: string
  moveEarlier: string
  moveLater: string
  nextDay: string
  previousDay: string
  lengthen: string
  shorten: string
  /** How many events a day of a month holds. */
  eventCount(count: number): string
  /** After something from outside is picked up, to place with a tap. */
  tapToPlace(title: string): string
  // Messages
  created: string
  duplicated: string
  moved: string
  updated: string
  deleted: string
  undone: string
  redone: string
  createFailed: string
  duplicateFailed: string
  moveFailed: string
  resizeFailed: string
  updateFailed: string
  deleteFailed: string
  undoFailed: string
  redoFailed: string
  retry: string
}

const VIEW_NAMES: Record<EventCalendarView, string> = {
  day: "Day",
  days: "Days",
  week: "Week",
  month: "Month",
  agenda: "Agenda",
}

const EVENT_CALENDAR_LABELS: EventCalendarLabels = {
  today: "Today",
  previous: (view) => `Previous ${view.toLowerCase()}`,
  next: (view) => `Next ${view.toLowerCase()}`,
  chooseDate: "Choose a date",
  view: "View",
  create: "Create",
  viewName: (view, days) =>
    view === "days" ? `${days} days` : VIEW_NAMES[view],
  showView: (view) =>
    view === "agenda" ? VIEW_NAMES.agenda : `${VIEW_NAMES[view]} view`,
  settings: "Calendar settings",
  showWeekends: "Show weekends",
  showWeekNumbers: "Show week numbers",
  weekStartsOn: "Week starts on",
  timeFormat: "Time format",
  snapTo: "Snap to",
  duration: (minutes) => (minutes === 60 ? "1 hour" : `${minutes} minutes`),
  open: "Open",
  edit: "Edit",
  move: "Move",
  resize: "Change length",
  duplicate: "Duplicate",
  delete: "Delete",
  undo: "Undo",
  redo: "Redo",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  shortcuts: "Keyboard shortcuts",
  shortcutsDescription: "They work while the calendar has focus.",
  createEvent: "Create event",
  nextPeriod: "Next period",
  previousPeriod: "Previous period",
  openFocused: "Open the focused event",
  editFocused: "Edit the focused event",
  deleteFocused: "Delete the focused event",
  pickUp: "Pick up the focused event; arrows move it",
  changeLength: "Change a picked-up event's length",
  event: "Event",
  noTitle: "(No title)",
  allDay: "All day",
  timed: "Timed",
  saving: "saving",
  tentative: "tentative",
  newEvent: "New event",
  editEvent: "Edit event",
  duplicateEvent: "Duplicate event",
  deleteEvent: "Delete event",
  eventDetails: "Event details",
  close: "Close",
  formDescription:
    "The event's title, time, repeat, calendar, place and notes.",
  title: "Title",
  addTitle: "Add title",
  starts: "Starts",
  startTime: "Start time",
  ends: "Ends",
  endTime: "End time",
  repeat: "Repeat",
  doesNotRepeat: "Does not repeat",
  repeats: describeRecurrence,
  repeatsSomehow: "Repeats",
  resource: "Resource",
  calendar: "Calendar",
  location: "Location",
  addLocation: "Add location",
  description: "Description",
  addDescription: "Add description",
  moreOptions: "More options",
  cancel: "Cancel",
  save: "Save",
  nothingMatches: "Nothing matches",
  editRecurring: "Edit recurring event",
  deleteRecurring: "Delete recurring event",
  whichEvents: "Which events should change?",
  thisEvent: "This event",
  followingEvents: "This and following events",
  allEvents: "All events",
  calendars: "Calendars",
  dayName: (day, { isToday, isSelected }) =>
    `${isToday ? "Today, " : ""}${day}${isSelected ? ", selected" : ""}`,
  loadFailed: "Some events couldn't load.",
  tryAgain: "Try again",
  noEvents: "No events",
  noEventsDescription: "Nothing is planned in this period.",
  createAnEvent: "Create an event",
  moreEvents: (count) => `${count} more`,
  pickedUp: (title) =>
    `Picked up ${title || "event"}. Arrows move it, Shift with up or down changes its length, Enter drops it, Escape cancels.`,
  moveCancelled: "Move cancelled",
  placing: (title) =>
    `Placing ${title || "event"}. Arrows move it, Enter places it, Escape cancels.`,
  holdToMove: "Hold to move.",
  moveEarlier: "Move earlier",
  moveLater: "Move later",
  nextDay: "Next day",
  previousDay: "Previous day",
  lengthen: "Lengthen",
  shorten: "Shorten",
  eventCount: (count) => (count === 1 ? "1 event" : `${count} events`),
  tapToPlace: (title) =>
    `Placing ${title || "event"}. Tap a time to place it there.`,
  created: "Event created",
  duplicated: "Event duplicated",
  moved: "Event moved",
  updated: "Event updated",
  deleted: "Event deleted",
  undone: "Change undone",
  redone: "Change redone",
  createFailed: "Couldn't create the event",
  duplicateFailed: "Couldn't duplicate the event",
  moveFailed: "Couldn't move the event",
  resizeFailed: "Couldn't change the event",
  updateFailed: "Couldn't save the event",
  deleteFailed: "Couldn't delete the event",
  undoFailed: "Couldn't undo the change",
  redoFailed: "Couldn't redo the change",
  retry: "Retry",
}

/** What a Resource Timeline says besides the calendar's words. */
type ResourceTimelineLabels = {
  /** The grid's name: "Room timeline, November 2026". */
  timeline(resource: string, period: string): string
  time: string
  /** Over a week in the time header: "Week 48". */
  week(number: number): string
  resizeColumn(column: string): string
  unassigned: string
  free: string
  moveBetween: string
  openOrCreate: string
  readOnly(resource: string): string
  eventReadOnly: string
  taken(resource: string, event: string): string
  refused(resource: string): string
  pickedUpOnRow(title: string, resource: string): string
  placingOnRow(title: string, resource: string): string
  /** What a screen reader offers in place of a drag to another row. */
  previousResource(resource: string): string
  nextResource(resource: string): string
  /** The button for events that don't fit a row: the count, then this. */
  more: string
  moreOnRow(count: number, resource: string): string
  moreList(resource: string): string
  loading: string
  nothingToSchedule: string
  addResource(resource: string): string
}

const RESOURCE_TIMELINE_LABELS: ResourceTimelineLabels = {
  timeline: (resource, period) => `${resource} timeline, ${period}`,
  time: "Time",
  week: (number) => `Week ${number}`,
  resizeColumn: (column) => `Resize ${column}`,
  unassigned: "Unassigned",
  free: "free",
  moveBetween: "Move between rows and times",
  openOrCreate: "Open an event, or create one in free time",
  readOnly: (resource) => `${resource} is read-only`,
  eventReadOnly: "This event is read-only",
  taken: (resource, event) =>
    `${resource} is taken by ${event || "another event"}`,
  refused: (resource) => `${resource} can't take this event`,
  pickedUpOnRow: (title, resource) =>
    `Picked up ${title || "event"}. Left and right change its time, up and down its ${resource.toLowerCase()}, Shift with left or right its length. Enter drops it, Escape cancels.`,
  placingOnRow: (title, resource) =>
    `Placing ${title || "event"}. Left and right change its time, up and down its ${resource.toLowerCase()}. Enter places it, Escape cancels.`,
  previousResource: (resource) => `Previous ${resource.toLowerCase()}`,
  nextResource: (resource) => `Next ${resource.toLowerCase()}`,
  more: "more",
  moreOnRow: (count, resource) => `+${count} more, ${resource}`,
  moreList: (resource) => `More events, ${resource}`,
  loading: "Loading",
  nothingToSchedule: "Nothing to schedule",
  addResource: (resource) =>
    `Add a ${resource.toLowerCase()} and its row appears here.`,
}

export {
  EVENT_CALENDAR_LABELS,
  RESOURCE_TIMELINE_LABELS,
  type EventCalendarLabels,
  type ResourceTimelineLabels,
}
