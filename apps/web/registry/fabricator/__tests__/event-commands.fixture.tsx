import * as React from "react"

import { CONTROL_LABELS } from "@/registry/bases/base/lib/control-labels"
import { translate } from "@/registry/bases/base/lib/locale"
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/registry/bases/base/ui/context-menu"
import {
  type CalendarEvent,
  EVENT_CALENDAR_LABELS,
  EventCalendar,
  EventCalendarContent,
  EventCalendarDetails,
  EventCalendarEvent,
  EventCalendarEventMenu,
  EventCalendarMessages,
  EventCalendarRoot,
  type EventCommands,
  EventDragSource,
  useEventCalendar,
  useEventStore,
} from "@/registry/bases/base/ui/event-calendar"
import { FabricatorRoot } from "@/registry/bases/base/ui/fabricator-root"
import {
  RESOURCE_TIMELINE_LABELS,
  ResourceTimeline,
} from "@/registry/bases/base/ui/resource-timeline"
import { Toaster } from "@/registry/bases/base/ui/toast"

import { mountFixture } from "./perf/mount"

type Told = { what: string; id?: string; start?: string; end?: string }

declare global {
  interface Window {
    /** What the app was told, and which of its saves to turn down. */
    __events: { told: Told[]; failures: number }
  }
}
window.__events = { told: [], failures: 0 }
// A failed save is reported for the developer, and these fail on purpose.
window.reportError = () => {}

function tell(what: string, event?: Partial<CalendarEvent>) {
  window.__events.told.push({
    what,
    id: event?.id,
    start: event?.start,
    end: event?.end,
  })
}

const DAY = "2026-12-29"
const events: CalendarEvent[] = [
  {
    id: "a",
    title: "Alpha",
    start: `${DAY}T10:00:00`,
    end: `${DAY}T11:00:00`,
    resourceIds: ["one"],
  },
  {
    id: "b",
    title: "Beta",
    start: "2026-12-30T10:00:00",
    end: "2026-12-30T11:00:00",
    resourceIds: ["two"],
  },
]
const shared = {
  timeZone: "UTC",
  defaultView: "week",
  defaultDate: new Date(`${DAY}T12:00:00Z`),
  continuous: false,
  style: { height: 760 },
} as const

function Calendar({
  onSave,
  ...props
}: React.ComponentProps<typeof EventCalendar> & {
  onSave?: (what: string) => Promise<unknown>
}) {
  const [list, setList] = React.useState(events)
  return (
    <>
      <EventCalendar
        {...shared}
        events={list}
        onEventChange={async (change) => {
          tell(`save:${change.reason}`, change.event)
          const answer = await onSave?.(change.reason)
          setList(change.apply)
          return answer
        }}
        {...props}
      />
      <Toaster />
    </>
  )
}

/** Every route to an action the app took over, turned off or added to. */
const ownCommands: EventCommands = {
  create: { run: ({ next, source }) => tell(`create:${source}`, next) },
  edit: { label: "Change booking" },
  duplicate: false,
  delete: {
    run: ({ event, source, runDefault }) => {
      tell(`delete:${source}`, event)
      if (event?.id === "b") return runDefault()
    },
  },
  confirm: {
    label: "Confirm booking",
    shortcut: "y",
    surfaces: ["event-menu", "event-details"],
    group: "event",
    run: ({ event, source }) => tell(`confirm:${source}`, event),
  },
  // Appointments start on the hour, whatever moved them.
  move: {
    run: ({ next, source, runDefault }) => {
      tell(`move:${source}`, next)
      return runDefault({
        next: { ...next, start: next.start.replace(/T(\d\d):.*/, "T$1:00:00") },
      })
    },
  },
}

const EMPTY_COMMANDS: EventCommands = {
  move: { run: ({ next }) => tell("refused", next) },
}

function OwnForm() {
  const calendar = useEventCalendar({ ...shared, defaultEvents: events })
  return (
    <>
      <EventCalendarRoot calendar={calendar} style={shared.style}>
        <EventCalendarContent />
        <EventCalendarDetails>
          {(event, close) => (
            <button type="button" data-own onClick={close}>
              {event.title}, mine
            </button>
          )}
        </EventCalendarDetails>
        {calendar.panel?.kind === "create" ? (
          <p data-own-form>New at {calendar.panel.event.start}</p>
        ) : null}
        <EventCalendarMessages />
      </EventCalendarRoot>
      <Toaster />
    </>
  )
}

const jobs = [
  { id: "job-1", title: "Fix the lift", minutes: 90 },
  { id: "job-2", title: "Paint the hall" },
]

function Jobs() {
  return (
    <div style={{ display: "flex", gap: 8, padding: 8 }}>
      {jobs.map((item) => (
        <EventDragSource key={item.id} item={item}>
          {item.title}
        </EventDragSource>
      ))}
    </div>
  )
}

function IntoCalendar() {
  return (
    <>
      <Jobs />
      <Calendar
        commands={{
          place: {
            run: ({ item, next, runDefault }) => {
              tell(`place:${item.id}`, next)
              return runDefault()
            },
          },
        }}
      />
    </>
  )
}

const rooms = [
  { id: "one", title: "Room one" },
  { id: "two", title: "Room two" },
  { id: "shut", title: "Shut room", editable: false },
]

function Timeline(
  props: Partial<React.ComponentProps<typeof ResourceTimeline>>
) {
  const store = useEventStore({
    defaultEvents: events,
    timeZone: "UTC",
    onEventChange: (change) => tell(`save:${change.reason}`, change.event),
  })
  return (
    <>
      <Jobs />
      <ResourceTimeline
        store={store}
        resources={rooms}
        resourceLabel="Room"
        allowOverlap={false}
        defaultDate={shared.defaultDate}
        style={{ height: 420 }}
        {...props}
      />
      <Toaster />
    </>
  )
}

/** Every word in brackets, so whatever is left in English shows. */
function bracket<Labels extends object>(labels: Labels) {
  const wrapped = Object.entries(labels).map(([key, label]) => [
    key,
    typeof label === "function"
      ? (...values: unknown[]) => `[${label(...values)}]`
      : `[${label}]`,
  ])
  return translate(labels, Object.fromEntries(wrapped))
}
const BRACKETS = [
  bracket(EVENT_CALENDAR_LABELS),
  bracket(RESOURCE_TIMELINE_LABELS),
  bracket(CONTROL_LABELS),
]

mountFixture({
  own: () => <Calendar commands={ownCommands} />,
  fixed: () => <Calendar commands={{ move: false, "pick-up": {} }} />,
  refused: () => <Calendar commands={EMPTY_COMMANDS} />,
  menu: () => (
    <Calendar commands={{ "pick-up": { surfaces: ["event-menu"] } }} />
  ),
  chip: () => (
    <Calendar
      renderEvent={({ event, timeText }) => (
        <div data-chip={event.id}>
          {event.title} {timeText}
          <button type="button" onClick={() => tell("inside", event)}>
            Inside
          </button>
        </div>
      )}
      renderDayHeader={({ weekday, dayNumber }) => (
        <span data-day>
          {weekday}/{dayNumber}
        </span>
      )}
      renderTimeLabel={({ minutes }) => <span data-hour>{minutes / 60}h</span>}
    />
  ),
  form: OwnForm,
  // A chip of ours in `renderEvent`, and a menu of the app's own.
  pieces: () => (
    <Calendar
      defaultView={undefined}
      views={["day", "month"]}
      renderEvent={(props) => (
        <EventCalendarEvent {...props}>
          <i data-inner>{props.event.title}</i>
        </EventCalendarEvent>
      )}
      renderEventMenu={(event) => (
        <ContextMenuContent data-own-menu>
          <ContextMenuItem onClick={() => tell("card", event)}>
            Open the card
          </ContextMenuItem>
        </ContextMenuContent>
      )}
    />
  ),
  menus: () => (
    <Timeline
      defaultView="week"
      renderEventMenu={(event) =>
        event.id === "a" ? (
          <EventCalendarEventMenu event={event}>
            <ContextMenuItem>Print</ContextMenuItem>
          </EventCalendarEventMenu>
        ) : null
      }
    />
  ),
  low: () => <Calendar style={{ height: 420 }} />,
  portuguese: () => (
    <FabricatorRoot
      locale="pt-BR"
      labels={[
        translate(EVENT_CALENDAR_LABELS, {
          today: "Hoje",
          create: "Criar",
          delete: "Excluir",
          noTitle: "(Sem título)",
          allDay: "Dia inteiro",
        }),
      ]}
    >
      <Calendar />
    </FabricatorRoot>
  ),
  ids: () => (
    <Calendar
      onNotice={(notice) => tell(`notice:${notice.status}:${notice.message}`)}
      onSave={async (reason) => {
        await new Promise((resolve) => setTimeout(resolve, 60))
        if (window.__events.failures > 0) {
          window.__events.failures -= 1
          throw new Error("No")
        }
        const made = window.__events.told.findLast(
          ({ what }) => what === "save:create"
        )?.id
        return reason === "create" && made
          ? { ids: { [made]: "server-1" } }
          : undefined
      }}
    />
  ),
  words: () => (
    <FabricatorRoot locale="pt-BR" labels={BRACKETS}>
      <Calendar />
    </FabricatorRoot>
  ),
  timelineWords: () => (
    <FabricatorRoot locale="pt-BR" labels={BRACKETS}>
      <Timeline resourceLabel="[Room]" />
    </FabricatorRoot>
  ),
  selected: () => <Calendar selectedIds={["b"]} />,
  into: IntoCalendar,
  timeline: () => <Timeline />,
  timelineOwn: () => (
    <Timeline
      commands={{ ...ownCommands, resize: false }}
      columns={[
        {
          id: "name",
          header: "Room",
          value: (room) => room.title,
          render: (room) => <b data-room>{room.title}!</b>,
        },
      ]}
      renderTimeLabel={({ text }) => <i data-tick>{text}</i>}
      renderEvent={({ event }) => (
        <span data-chip={event.id}>
          {event.title}
          <button type="button" onClick={() => tell("inside", event)}>
            +
          </button>
        </span>
      )}
    />
  ),
})
