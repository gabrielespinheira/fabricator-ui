"use client"

// What a person can do in an Event Calendar or a Resource Timeline, as one
// list. The menus, the details, the keyboard, a drag and an app's own buttons
// all run it, so turning a command off or replacing it changes every route.
import * as React from "react"

import { type EventViewController } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  canRunCommand,
  checkShortcuts,
  type Command,
  type CommandChanges,
  type CommandPatch,
  type CommandView,
  findCommand,
  findShortcutCommand,
  getCommandView,
  getSurfaceCommands,
  isApplePlatform,
  isDevelopment,
  type KeyPress,
  resolveCommands,
  type Resolved,
  runCommand,
  type RunContext,
} from "@/registry/bases/__base__/lib/command-set"
import { type EventCalendarLabels } from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  createEventDraft,
  type EventCalendarView,
} from "@/registry/bases/__base__/lib/event-calendar-model"

/** What asked for it: a drag or a press, a key, a menu, a button or code. */
type EventCommandSource = "pointer" | "key" | "menu" | "button" | "code"

/** Where a command is offered; `grid` is a gesture or a key on the grid. */
type EventCommandSurface = "event-menu" | "event-details" | "grid"

/** Something from outside the calendar on its way in. */
type EventDragItem<TData = unknown> = {
  id: string
  title: string
  /** How long it takes; the calendar's own default when unset. */
  minutes?: number
  allDay?: boolean
  /** More of the event it becomes: its `data`, `calendarId`, `color`. */
  event?: Partial<CalendarEvent<TData>>
}

type EventCommandContext<TData = unknown> = {
  /** The controller, with the state and everything it can do. */
  calendar: EventViewController<TData>
  /** The event it's about; none for a command about the view. */
  event?: CalendarEvent<TData>
  /** Every event it would change. */
  events: readonly CalendarEvent<TData>[]
  /** The event as it would be saved, for a move, a resize, a copy or a new one. */
  next?: CalendarEvent<TData>
  /** What's dropped in, for `place`. */
  item?: EventDragItem<TData>
  source: EventCommandSource
  surface?: EventCommandSurface
  /** The row it was on, in a Resource Timeline; `null` when unassigned. */
  resourceId?: string | null
  /** Puts back what the grid already drew, if nothing is saved. */
  revert?: () => void
}

/** What `runCommand` takes beside an id. */
type EventCommandDetails<TData = unknown> = Partial<
  Omit<EventCommandContext<TData>, "calendar">
>

/** On an event. */
type EventContext<TData> = EventCommandContext<TData> & {
  event: CalendarEvent<TData>
}

type EventCommand<TData = unknown> = Command<EventCommandContext<TData>> & {
  /** `view` for one that isn't about an event, such as Today. */
  target?: "event" | "view"
}

type Proposed<TData> = { next: CalendarEvent<TData> }

/** A patch whose rules see less than its `run`: a drag has no result yet. */
type EventCommandPatch<Rules, Run = Rules> = Omit<
  CommandPatch<Rules>,
  "run"
> & {
  run?(context: RunContext<Run>): unknown
}

/** A command an app adds, about an event unless it says otherwise. */
type AddedEventCommand<TData> =
  | ({ target?: "event" } & EventCommandPatch<EventContext<TData>>)
  | ({ target: "view" } & EventCommandPatch<EventCommandContext<TData>>)

type EventPatch<TData> = false | EventCommandPatch<EventContext<TData>>

type ChangedEventPatch<TData> =
  | false
  | EventCommandPatch<
      EventContext<TData>,
      EventContext<TData> & Proposed<TData>
    >

type ViewPatch<TData> = false | EventCommandPatch<EventCommandContext<TData>>

type NewEventPatch<TData, More = unknown> =
  | false
  | EventCommandPatch<
      EventCommandContext<TData>,
      EventCommandContext<TData> & Proposed<TData> & More
    >

/**
 * `false` and the named commands, as an index signature needs them: it has to
 * take every named id too. Written this way and not as `false | …`, TypeScript
 * still tells `AddedEventCommand`'s two kinds apart when `target` is left out,
 * so an added command knows its event without an annotation. `undefined` would
 * undo that: `{}` keeps a command as it is.
 */
type NamedEventPatch = {
  target?: undefined
  label?: string | object
  items?: object
  isShown?: object
  canRun?: object
  isActive?: object
  run?: object
  valueOf(): boolean | object
}

type EventCommandPatches<TData> = {
  readonly create?: NewEventPatch<TData>
  /** Something from outside was dropped or placed on the grid. */
  readonly place?: NewEventPatch<TData, { item: EventDragItem<TData> }>
  readonly open?: EventPatch<TData>
  readonly edit?: EventPatch<TData>
  readonly duplicate?: EventPatch<TData>
  readonly delete?: EventPatch<TData>
  /** Moving with the keyboard, before anything moves. */
  readonly "pick-up"?: EventPatch<TData>
  readonly move?: ChangedEventPatch<TData>
  readonly resize?: ChangedEventPatch<TData>
  readonly undo?: ViewPatch<TData>
  readonly redo?: ViewPatch<TData>
  readonly today?: ViewPatch<TData>
  readonly next?: ViewPatch<TData>
  readonly previous?: ViewPatch<TData>
  readonly "view-day"?: ViewPatch<TData>
  readonly "view-days"?: ViewPatch<TData>
  readonly "view-week"?: ViewPatch<TData>
  readonly "view-month"?: ViewPatch<TData>
  readonly "view-agenda"?: ViewPatch<TData>
  readonly "zoom-in"?: ViewPatch<TData>
  readonly "zoom-out"?: ViewPatch<TData>
  readonly help?: ViewPatch<TData>
} & {
  /** A command of the app's own. */
  readonly [id: string]: AddedEventCommand<TData> | NamedEventPatch
}

/**
 * Changes what people can do. By id: `false` turns a command off, an object
 * changes part of it, and an id we don't have adds one. A function gets the
 * whole list, to reorder it.
 */
type EventCommands<TData = unknown> =
  | ((defaults: EventCommand<TData>[]) => readonly EventCommand<TData>[])
  | EventCommandPatches<TData>

const VIEW_SHORTCUTS: Record<EventCalendarView, string> = {
  day: "d",
  days: "4",
  week: "w",
  month: "m",
  agenda: "a",
}

/** A new event at the next slot, or at nine on the first day of another period. */
function createNextDraft<TData>(
  calendar: EventViewController<TData>
): CalendarEvent<TData> {
  const now = Date.now()
  const { range, settings } = calendar
  const slot = settings.slotMinutes * 60_000
  const isInRange = now >= +range.start && now < +range.end
  const base = isInRange ? now : +range.start + 9 * 3_600_000
  const start = new Date(Math.ceil(base / slot) * slot)
  return createEventDraft<TData>({
    id: calendar.createId(),
    start,
    end: new Date(+start + settings.eventMinutes * 60_000),
    allDay: false,
    calendarId: calendar.calendars.find((item) => item.editable !== false)?.id,
    timeZone: calendar.timeZone,
  })
}

function getZoom<TData>(calendar: EventViewController<TData>) {
  const { zoom, setZoom } = calendar
  return zoom === undefined || !setZoom ? undefined : { zoom, setZoom }
}

const ZOOM_STEP = 1.25

/** What both calendars do by themselves, in the order their lists show it. */
function createEventCommands<TData>({
  labels,
  views,
  days,
  hasZoom,
}: {
  labels: EventCalendarLabels
  views: readonly EventCalendarView[]
  days: number
  hasZoom: boolean
}): EventCommand<TData>[] {
  type Context = EventCommandContext<TData>
  const canEdit = ({ calendar, event }: Context) =>
    event !== undefined && calendar.canEdit(event)
  const isEditable = ({ calendar }: Context) => calendar.isEditable
  const zoomBy = (step: number) => ({
    target: "view" as const,
    canRun: ({ calendar }: Context) => getZoom(calendar) !== undefined,
    run: ({ calendar }: Context) => {
      const current = getZoom(calendar)
      current?.setZoom(current.zoom * step)
    },
  })
  return [
    {
      id: "today",
      label: labels.today,
      shortcut: "t",
      target: "view",
      run: ({ calendar }) => calendar.today(),
    },
    {
      id: "next",
      label: ({ calendar }) =>
        labels.next(labels.viewName(calendar.view, calendar.days)),
      description: labels.nextPeriod,
      shortcut: ["j", "n"],
      target: "view",
      run: ({ calendar }) => calendar.next(),
    },
    {
      id: "previous",
      label: ({ calendar }) =>
        labels.previous(labels.viewName(calendar.view, calendar.days)),
      description: labels.previousPeriod,
      shortcut: ["k", "p"],
      target: "view",
      run: ({ calendar }) => calendar.previous(),
    },
    ...views.map((view): EventCommand<TData> => ({
      id: `view-${view}`,
      label: labels.viewName(view, days),
      description: labels.showView(view),
      shortcut: VIEW_SHORTCUTS[view],
      target: "view",
      isActive: ({ calendar }) => calendar.view === view,
      run: ({ calendar }) => calendar.setView(view),
    })),
    ...(hasZoom
      ? [
          {
            id: "zoom-in",
            label: labels.zoomIn,
            shortcut: ["plus", "equal"],
            ...zoomBy(ZOOM_STEP),
          },
          {
            id: "zoom-out",
            label: labels.zoomOut,
            shortcut: ["minus", "_"],
            ...zoomBy(1 / ZOOM_STEP),
          },
        ]
      : []),
    {
      id: "create",
      label: labels.create,
      description: labels.createEvent,
      shortcut: "c",
      target: "view",
      isShown: isEditable,
      // A press on the grid starts with the short form beside it.
      run: ({ calendar, next, surface }) =>
        calendar.startCreate(next ?? createNextDraft(calendar), {
          isFull: surface !== "grid",
        }),
    },
    {
      id: "place",
      label: labels.create,
      target: "view",
      isShown: isEditable,
      run: ({ calendar, next }) => {
        if (next) calendar.createEvent(next)
      },
    },
    {
      id: "open",
      label: labels.open,
      description: labels.openFocused,
      shortcut: "enter",
      surfaces: ["event-menu"],
      group: "event",
      run: ({ calendar, event }) => event && calendar.openEvent(event),
    },
    {
      id: "edit",
      label: ({ surface }) =>
        surface === "event-details" ? labels.editEvent : labels.edit,
      description: labels.editFocused,
      shortcut: "e",
      surfaces: ["event-menu", "event-details"],
      group: "event",
      isShown: canEdit,
      run: ({ calendar, event }) => event && calendar.editEvent(event),
    },
    {
      id: "duplicate",
      label: ({ surface }) =>
        surface === "event-details" ? labels.duplicateEvent : labels.duplicate,
      surfaces: ["event-menu", "event-details"],
      group: "event",
      isShown: canEdit,
      run: ({ calendar, event, next }) => {
        const copied = next ?? event
        if (copied) calendar.duplicateEvent(copied)
      },
    },
    {
      id: "delete",
      label: ({ surface }) =>
        surface === "event-details" ? labels.deleteEvent : labels.delete,
      description: labels.deleteFocused,
      shortcut: ["delete", "backspace"],
      surfaces: ["event-menu", "event-details"],
      group: "delete",
      variant: "destructive",
      isShown: canEdit,
      run: ({ calendar, event }) => event && calendar.deleteEvent(event),
    },
    {
      id: "pick-up",
      label: labels.move,
      description: labels.pickUp,
      shortcut: "space",
      isShown: canEdit,
      canRun: ({ calendar, event }) =>
        event !== undefined &&
        (calendar.canRunCommand("move", { event }) ||
          calendar.canRunCommand("resize", { event })),
      run: ({ calendar, event, resourceId }) =>
        event && calendar.pickUpEvent(event, resourceId),
    },
    {
      id: "move",
      label: labels.move,
      isShown: canEdit,
      run: ({ calendar, event, next, revert }) => {
        if (!event || !next) return
        calendar.updateEvent(event, next, { reason: "move", onCancel: revert })
      },
    },
    {
      id: "resize",
      label: labels.resize,
      isShown: canEdit,
      run: ({ calendar, event, next, revert }) => {
        if (!event || !next) return
        calendar.updateEvent(event, next, {
          reason: "resize",
          onCancel: revert,
        })
      },
    },
    {
      id: "undo",
      label: labels.undo,
      // Either key on any system: a remote desktop sends the other one's.
      shortcut: ["mod+z", "ctrl+z", "cmd+z"],
      target: "view",
      canRun: ({ calendar }) => calendar.canUndo,
      run: ({ calendar }) => calendar.undo(),
    },
    {
      id: "redo",
      label: labels.redo,
      shortcut: ["mod+shift+z", "ctrl+shift+z", "cmd+shift+z"],
      target: "view",
      canRun: ({ calendar }) => calendar.canRedo,
      run: ({ calendar }) => calendar.redo(),
    },
    {
      id: "help",
      label: labels.shortcuts,
      shortcut: "?",
      target: "view",
      run: ({ calendar }) => calendar.setHelpOpen(true),
    },
  ]
}

// --- The list a controller runs ----------------------------------------------

type EventCommandApi<TData = unknown> = {
  /** Every command, ours and the app's, in order. */
  commands: readonly EventCommand<TData>[]
  /** Runs one; `false` when it's off or can't run now. */
  runCommand(id: string, details?: EventCommandDetails<TData>): boolean
  /** Whether it's on and can run now, as a drag asks before it starts. */
  canRunCommand(id: string, details?: EventCommandDetails<TData>): boolean
  /** One command as a button shows it; none when it's off. */
  getCommand(
    id: string,
    details?: EventCommandDetails<TData>
  ): CommandView | undefined
  /** What a menu or a bar offers. */
  getCommands(
    surface: EventCommandSurface | (string & {}),
    details?: EventCommandDetails<TData>
  ): CommandView[]
  /** Runs the command on a key; its id, or nothing when no command took it. */
  runShortcut(
    press: KeyPress,
    details?: EventCommandDetails<TData>
  ): string | undefined
}

const isAboutView = <TData>({ target }: EventCommand<TData>) =>
  target === "view"

/** Keeps a command about an event from being offered without one. */
function bindTarget<TData>(
  command: Resolved<EventCommand<TData>>
): Resolved<EventCommand<TData>> {
  if (isAboutView(command)) return command
  return {
    ...command,
    isShown: (context) =>
      context.event !== undefined && command.isShown?.(context) !== false,
  }
}

type CommandState<TData> = {
  controller: EventViewController<TData>
  list: readonly Resolved<EventCommand<TData>>[]
}

function toContext<TData>(
  calendar: EventViewController<TData>,
  { events, source = "code", ...details }: EventCommandDetails<TData> = {}
): EventCommandContext<TData> {
  return {
    ...details,
    calendar,
    source,
    events: events ?? (details.event ? [details.event] : []),
  }
}

/** Adds the commands to a controller, with an app's changes in them. */
function useEventCommands<
  TData,
  Base extends Omit<EventViewController<TData>, keyof EventCommandApi<TData>>,
>(
  base: Base,
  {
    labels,
    commands,
  }: { labels: EventCalendarLabels; commands?: EventCommands<TData> }
): Base & EventCommandApi<TData> {
  const { views, days, setZoom } = base
  const hasZoom = setZoom !== undefined
  const list = React.useMemo(() => {
    const defaults = createEventCommands<TData>({
      labels,
      views,
      days,
      hasZoom,
    })
    const resolved = resolveCommands<
      EventCommandContext<TData>,
      EventCommand<TData>
    >(
      defaults,
      // Known ids have stricter contexts than the list, which asks for less.
      commands as
        | CommandChanges<EventCommandContext<TData>, EventCommand<TData>>
        | undefined
    ).map(bindTarget)
    if (isDevelopment()) {
      checkShortcuts(resolved, {
        isSameScope: (a, b) => isAboutView(a) === isAboutView(b),
      })
    }
    return resolved
  }, [commands, days, hasZoom, labels, views])

  // A handler kept from an older render still runs the latest commands.
  const [latest] = React.useState<{ current?: CommandState<TData> }>(() => ({}))
  // A grid asks about every event it draws, so a command is looked up once.
  const byId = React.useMemo(
    () => new Map(list.map((command) => [command.id, command])),
    [list]
  )
  const controller: Base & EventCommandApi<TData> = {
    ...base,
    commands: list,
    runCommand: (id, details) => {
      const state = latest.current ?? { controller: view, list }
      const context = toContext(state.controller, details)
      const { revert: onSkip } = context
      return runCommand<EventCommandContext<TData>>(
        findCommand(state.list, id, context),
        // An app's own `create` gets a whole event to start from.
        id === "create" && !context.next
          ? { ...context, next: createNextDraft(state.controller) }
          : context,
        { onSkip }
      )
    },
    canRunCommand: (id, details) => {
      const context = toContext(view, details)
      return canRunCommand(
        byId.get(id) ?? findCommand(list, id, context),
        context
      )
    },
    getCommand: (id, details) => {
      const context = toContext(view, details)
      const command = byId.get(id) ?? findCommand(list, id, context)
      return command
        ? (getCommandView(command, context) ?? undefined)
        : undefined
    },
    getCommands: (surface, details) => {
      const context = toContext(view, {
        ...details,
        surface: surface as EventCommandSurface,
      })
      return getSurfaceCommands(list, surface, context)
    },
    runShortcut: (press, details) => {
      const state = latest.current ?? { controller: view, list }
      const context = toContext(state.controller, { source: "key", ...details })
      const isAboutEvent = context.event !== undefined
      const command = findShortcutCommand(
        state.list.filter((item) => isAboutView(item) !== isAboutEvent),
        press,
        context,
        { isMac: isApplePlatform() }
      )
      if (!command) return undefined
      return state.controller.runCommand(command.id, context)
        ? command.id
        : undefined
    },
  }
  // What a command sees is the controller with its commands.
  const view: EventViewController<TData> = controller
  React.useLayoutEffect(() => {
    latest.current = { controller: view, list }
  })
  return controller
}

export {
  createEventCommands,
  createNextDraft,
  isApplePlatform,
  useEventCommands,
  type AddedEventCommand,
  type EventCommand,
  type EventCommandApi,
  type EventCommandContext,
  type EventCommandDetails,
  type EventCommands,
  type EventCommandSource,
  type EventCommandSurface,
  type EventDragItem,
}
