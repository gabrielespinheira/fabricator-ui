// What `commands` accepts, checked by the type-check: known ids know what
// their `run` gets, an app's own data included, and a mistake is an error.
import { type EventCommands } from "@/registry/bases/base/hooks/use-event-commands"
import { type EventDragSourceProps } from "@/registry/bases/base/ui/event-drag-source"

type Booking = { guests: number }

declare function save(start: string, guests: number | undefined): void

export const accepted: EventCommands<Booking> = {
  duplicate: false,
  edit: { label: "Change booking", shortcut: "b" },
  delete: {
    canRun: ({ event }) => event.data?.guests === 0,
    run: ({ event, runDefault }) => event.title && runDefault(),
  },
  move: {
    canRun: ({ event, resourceId }) => event.id !== resourceId,
    run: ({ event, next, runDefault }) => {
      save(next.start, event.data?.guests)
      return runDefault({ next: { ...next, end: next.start } })
    },
  },
  create: { run: ({ next }) => save(next.start, next.data?.guests) },
  place: { run: ({ item, next }) => save(next.start, item.minutes) },
  "view-month": { label: ({ calendar }) => calendar.title },
  // An app's own: about an event, or about the view.
  confirm: {
    label: ({ event }) => `Confirm ${event.title}`,
    surfaces: ["event-menu"],
    run: ({ event }) => save(event.start, event.data?.guests),
  },
  print: {
    label: "Print",
    target: "view",
    run: ({ calendar }) => save(calendar.title, undefined),
  },
}

export const reordered: EventCommands<Booking> = (defaults) =>
  defaults.filter(({ id }) => id !== "duplicate").toReversed()

export const refused: EventCommands<Booking>[] = [
  // @ts-expect-error A command isn't switched on with `true`.
  { delete: true },
  // @ts-expect-error `run` is a function.
  { confirm: { label: "Confirm", run: "confirm" } },
  // @ts-expect-error No event's data has this field.
  { move: { run: ({ next }) => next.data?.seats } },
  // @ts-expect-error A drag has no result while its rule is asked.
  { move: { canRun: ({ next }) => next.start !== "" } },
  // @ts-expect-error A command about the view may have no event.
  { print: { label: "Print", target: "view", run: ({ event }) => event.id } },
]

// A chip inside with a press of its own keeps the source from picking it up.
export const source: EventDragSourceProps<Booking> = {
  item: { id: "job", title: "Job" },
  onClick: (event) => event.preventBaseUIHandler(),
}
