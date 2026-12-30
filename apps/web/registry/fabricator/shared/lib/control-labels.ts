// The words of the small controls every screen is built from: closing a
// dialog, a toast, a month and a time. One set for all of them, so a language
// is translated once:
// `translate(CONTROL_LABELS, { close: "Fechar", done: "Concluir" })`.

type ControlLabels = {
  open: string
  close: string
  back: string
  closeToast: string
  notifications: string
  done: string
  /** The space bar, where a shortcut is written. */
  spaceKey: string
  clear: string
  search: string
  /** Takes one chosen item out: its name, or nothing when it has none. */
  remove(item: string): string

  // Dates
  chooseDate: string
  chooseMonth: string
  chooseYear: string
  pickDate: string
  pickMonth: string
  pickYear: string
  pickDateTime: string
  previousMonth: string
  nextMonth: string
  previousYear: string
  nextYear: string
  previousYears: string
  nextYears: string
  calendarNavigation: string
  monthMenu: string
  yearMenu: string
  weekNumber(week: number): string
  weekNumberHeader: string
  /** A day's name when it's today, and when it's chosen. */
  today(day: string): string
  selected(day: string): string

  // Times
  time: string
  chooseTime: string
  startTime: string
  endTime: string
  start: string
  end: string
  now: string
  hours: string
  minutes: string
  seconds: string
  meridiem: string
}

/** The words that are plain text, for a control that picks one by its name. */
type ControlLabelName = {
  [Name in keyof ControlLabels]: ControlLabels[Name] extends string
    ? Name
    : never
}[keyof ControlLabels]

const CONTROL_LABELS: ControlLabels = {
  open: "Open",
  close: "Close",
  back: "Back",
  closeToast: "Close toast",
  notifications: "Notifications",
  done: "Done",
  spaceKey: "Space",
  clear: "Clear",
  search: "Search",
  remove: (item) => (item ? `Remove ${item}` : "Remove"),

  chooseDate: "Choose date",
  chooseMonth: "Choose month",
  chooseYear: "Choose year",
  pickDate: "Pick a date",
  pickMonth: "Pick a month",
  pickYear: "Pick a year",
  pickDateTime: "Pick a date and time",
  previousMonth: "Go to the Previous Month",
  nextMonth: "Go to the Next Month",
  previousYear: "Previous year",
  nextYear: "Next year",
  previousYears: "Previous years",
  nextYears: "Next years",
  calendarNavigation: "Navigation bar",
  monthMenu: "Choose the Month",
  yearMenu: "Choose the Year",
  weekNumber: (week) => `Week ${week}`,
  weekNumberHeader: "Week Number",
  today: (day) => `Today, ${day}`,
  selected: (day) => `${day}, selected`,

  time: "Time",
  chooseTime: "Choose time",
  startTime: "Start time",
  endTime: "End time",
  start: "Start",
  end: "End",
  now: "Now",
  hours: "Hours",
  minutes: "Minutes",
  seconds: "Seconds",
  meridiem: "AM or PM",
}

export { CONTROL_LABELS, type ControlLabelName, type ControlLabels }
