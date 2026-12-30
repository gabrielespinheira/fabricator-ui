"use client"

// An event being written: its fields, whether it can be saved and why not,
// and the event it would become. The time zone, repeat rules, conflicts,
// saving and undo stay here, so a form with fields of its own keeps them.
import * as React from "react"

import { type EventViewController } from "@/registry/bases/__base__/hooks/use-event-store"
import { type EventCalendarLabels } from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  fromWallParts,
  getEventTimes,
  getWallParts,
  setEventTimes,
  type WallParts,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  EventCalendarRecurrenceError,
  getRecurrencePresets,
  parseRecurrence,
} from "@/registry/bases/__base__/lib/event-calendar-recurrence"

/** The repeat menu's value for an event that happens once. */
const NO_REPEAT = "none"

type EventFormOptions<TData> = {
  calendar: EventViewController<TData>
  /** The event to change, or a new one's draft. */
  event: CalendarEvent<TData>
  isNew?: boolean
  /** The short form a new event starts in. */
  isQuick?: boolean
  /** The rows an event can take. */
  resources?: readonly { id: string; title: string; editable?: boolean }[]
  resourceLabel?: string
  /** Why it can't be saved where it is, or nothing when it can. */
  getConflict?: (
    next: CalendarEvent<TData>,
    previous?: CalendarEvent<TData>
  ) => string | undefined
  /** After it's saved or given up. */
  onClose?: () => void
  /** Opens the full form with what the short one holds so far. */
  onMoreOptions?: (draft: CalendarEvent<TData>) => void
}

const toDay = ({ year, month, day }: WallParts) =>
  new Date(year, month - 1, day)

const withDay = (parts: WallParts, date: Date): WallParts => ({
  ...parts,
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
})

function getNextDay(parts: WallParts): WallParts {
  const next = toDay(parts)
  next.setDate(next.getDate() + 1)
  return withDay(parts, next)
}

/** A stored rule in words. A rule from another app still says it repeats. */
function describeEventRecurrence(
  text: string,
  labels: Pick<EventCalendarLabels, "repeats" | "repeatsSomehow">,
  options: { start?: Date; locale?: string; timeZone?: string } = {}
) {
  try {
    return labels.repeats(parseRecurrence(text).rule, options)
  } catch (error) {
    if (error instanceof EventCalendarRecurrenceError) {
      return labels.repeatsSomehow
    }
    throw error
  }
}

function useEventFormState<TData = unknown>({
  calendar,
  event,
  isNew = false,
  isQuick = false,
  resources,
  resourceLabel,
  getConflict,
  onClose,
  onMoreOptions,
}: EventFormOptions<TData>) {
  const { labels, locale, timeZone } = calendar
  const id = React.useId()
  const times = getEventTimes(event, timeZone)
  const [title, setTitle] = React.useState(event.title)
  const [allDay, setAllDay] = React.useState(times.allDay)
  const [start, setStart] = React.useState(() =>
    getWallParts(times.start, timeZone)
  )
  // An all-day event ends the day before its exclusive end.
  const [end, setEnd] = React.useState(() =>
    getWallParts(times.allDay ? new Date(+times.end - 1) : times.end, timeZone)
  )
  const [recurrence, setRecurrence] = React.useState(
    event.recurrence ?? NO_REPEAT
  )
  const [calendarId, setCalendarId] = React.useState(event.calendarId ?? "")
  const [resourceIds, setResourceIds] = React.useState(event.resourceIds ?? [])
  const [location, setLocation] = React.useState(event.location ?? "")
  const [description, setDescription] = React.useState(event.description ?? "")
  const [data, setData] = React.useState(event.data)
  const [problems, setProblems] = React.useState<ReadonlyMap<string, string>>(
    () => new Map()
  )

  const startsAt = fromWallParts(
    allDay ? { ...start, time: "00:00" } : start,
    timeZone
  )
  const endsAt = fromWallParts(
    allDay ? { ...getNextDay(end), time: "00:00" } : end,
    timeZone
  )
  const isOrdered = +endsAt > +startsAt

  const startTime = +startsAt
  const repeatItems = React.useMemo(() => {
    const items = getRecurrencePresets(new Date(startTime), {
      locale,
      timeZone,
      describe: labels.repeats,
      once: labels.doesNotRepeat,
    }).map((preset) => ({
      value: preset.value ?? NO_REPEAT,
      label: preset.label,
    }))
    if (
      recurrence === NO_REPEAT ||
      items.some((item) => item.value === recurrence)
    ) {
      return items
    }
    return [
      ...items,
      {
        value: recurrence,
        label: describeEventRecurrence(recurrence, labels, {
          locale,
          timeZone,
        }),
      },
    ]
  }, [labels, locale, recurrence, startTime, timeZone])
  const calendarItems = calendar.calendars
    .filter((item) => item.editable !== false)
    .map((item) => ({ value: item.id, label: item.name }))

  const getDraft = (): CalendarEvent<TData> => {
    const {
      recurrence: _recurrence,
      calendarId: _calendarId,
      resourceIds: _resourceIds,
      location: _location,
      description: _description,
      data: _data,
      ...timed
    } = setEventTimes(event, { start: startsAt, end: endsAt, allDay }, timeZone)
    return {
      ...timed,
      title: title.trim(),
      ...(recurrence === NO_REPEAT ? {} : { recurrence }),
      ...(calendarId ? { calendarId } : {}),
      ...(resourceIds.length > 0 ? { resourceIds } : {}),
      ...(location.trim() ? { location: location.trim() } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(data === undefined ? {} : { data }),
    }
  }
  const conflict =
    isOrdered && getConflict
      ? getConflict(getDraft(), isNew ? undefined : event)
      : undefined
  const problem = conflict ?? [...problems.values()][0]
  const isValid = isOrdered && problem === undefined

  /** Why a field of yours can't be saved yet, or nothing once it can. */
  const setProblem = React.useCallback(
    (field: string, message: string | undefined) =>
      setProblems((current) => {
        if (current.get(field) === message) return current
        const next = new Map(current)
        if (message === undefined) next.delete(field)
        else next.set(field, message)
        return next
      }),
    []
  )

  const close = () => {
    calendar.closePanel()
    onClose?.()
  }
  /** Saves and closes; `false` when it can't be saved yet. */
  const save = () => {
    if (!isValid) return false
    const next = getDraft()
    close()
    if (isNew) calendar.createEvent(next)
    else calendar.updateEvent(event, next, { reason: "edit" })
    return true
  }

  return {
    /** Starts each field's id, so its label finds it. */
    id,
    calendar,
    /** As it was before any change here. */
    event,
    isNew,
    isQuick,
    title,
    setTitle,
    allDay,
    setAllDay,
    /** The day and time it starts, as the calendar's time zone reads them. */
    startDay: toDay(start),
    setStartDay: (day: Date) => setStart(withDay(start, day)),
    startTime: start.time,
    setStartTime: (time: string) => setStart({ ...start, time }),
    /** The last day it takes, and when it ends. */
    endDay: toDay(end),
    setEndDay: (day: Date) => setEnd(withDay(end, day)),
    endTime: end.time,
    setEndTime: (time: string) => setEnd({ ...end, time }),
    startsAt,
    /** Exclusive: an all-day event ends at the next midnight. */
    endsAt,
    /** Whether it ends after it starts. */
    isOrdered,
    /** A repeat rule, or `none`. */
    recurrence,
    setRecurrence,
    repeatItems,
    calendarId,
    setCalendarId,
    calendarItems,
    resources,
    resourceLabel: resourceLabel ?? labels.resource,
    resourceIds,
    setResourceIds,
    location,
    setLocation,
    description,
    setDescription,
    /** The app's own fields. */
    data,
    setData,
    /** Why it can't be saved, when something says so. */
    problem,
    setProblem,
    isValid,
    /** The event as it would be saved. */
    getDraft,
    save,
    cancel: close,
    showMoreOptions: onMoreOptions
      ? () => onMoreOptions(getDraft())
      : undefined,
  }
}

type EventForm<TData = unknown> = ReturnType<typeof useEventFormState<TData>>

const EventFormContext = React.createContext<EventForm | null>(null)

class EventFormContextError extends Error {
  constructor() {
    super("useEventForm needs an <EventCalendarEventForm> around it.")
    this.name = "EventFormContextError"
  }
}

/** The form a field of yours sits in: its values, setters and `save`. */
function useEventForm<TData = unknown>() {
  const form = React.useContext(EventFormContext)
  if (!form) throw new EventFormContextError()
  return form as unknown as EventForm<TData>
}

export {
  describeEventRecurrence,
  EventFormContext,
  NO_REPEAT,
  useEventForm,
  useEventFormState,
  type EventForm,
  type EventFormOptions,
}
