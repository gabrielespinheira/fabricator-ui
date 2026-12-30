"use client"

// An equipment rental: machines down the side with cells of their own, a form
// of the shop's in place of ours, and a machine that's out can't move.
import * as React from "react"

import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/styles/base-fabricator/ui/dialog"
import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"
import {
  type CalendarEvent,
  type EventCommands,
  ResourceTimeline,
  ResourceTimelineContent,
  ResourceTimelineNavigation,
  ResourceTimelineTitle,
  ResourceTimelineToday,
  ResourceTimelineViewSelect,
  type TimelineResource,
} from "@/styles/base-fabricator/ui/resource-timeline"

type Machine = { group: string; rate: number; needsService?: boolean }
type Rental = { isOut?: boolean }

const machines: TimelineResource<Machine>[] = [
  {
    id: "mini",
    title: "Mini excavator",
    data: { group: "Digging", rate: 180 },
  },
  {
    id: "trencher",
    title: "Trencher",
    data: { group: "Digging", rate: 140, needsService: true },
  },
  { id: "boom", title: "Boom lift", data: { group: "Lifting", rate: 260 } },
  {
    id: "scissor",
    title: "Scissor lift",
    data: { group: "Lifting", rate: 120 },
  },
]

const pad = (value: number) => String(value).padStart(2, "0")

/** A day this week, counted from Monday. */
function day(index: number) {
  const date = new Date()
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + index)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const createRentals = (): CalendarEvent<Rental>[] => [
  {
    id: "r1",
    title: "Porto Build",
    start: day(0),
    end: day(3),
    resourceIds: ["mini"],
    color: "orange",
    data: { isOut: true },
  },
  {
    id: "r2",
    title: "Lima Gardens",
    start: day(2),
    end: day(5),
    resourceIds: ["boom"],
    color: "blue",
  },
  {
    id: "r3",
    title: "City of Braga",
    start: day(3),
    end: day(4),
    resourceIds: ["scissor"],
    color: "blue",
  },
]

const labels = {
  resource: "Machine",
  event: "Rental",
  created: "Rental saved",
  moved: "Rental moved",
}

function RentalForm({
  rental,
  onSave,
  onClose,
}: {
  rental: CalendarEvent<Rental>
  onSave: (customer: string) => void
  onClose: () => void
}) {
  const [customer, setCustomer] = React.useState(rental.title)
  const id = React.useId()
  return (
    <form
      className="flex flex-col gap-(--density-gap-24)"
      onSubmit={(submit) => {
        submit.preventDefault()
        onSave(customer)
      }}
    >
      <Field>
        <FieldLabel htmlFor={id}>Customer</FieldLabel>
        <Input
          id={id}
          required
          value={customer}
          onChange={(event) => setCustomer(event.target.value)}
        />
      </Field>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </DialogFooter>
    </form>
  )
}

export default function ResourceTimelineRental() {
  const [rentals, setRentals] = React.useState(createRentals)
  const [draft, setDraft] = React.useState<{
    rental: CalendarEvent<Rental>
    save: (rental: CalendarEvent<Rental>) => void
  }>()

  const commands: EventCommands<Rental> = {
    // The shop's own form takes the place of both of ours.
    create: {
      run: ({ calendar, next }) =>
        setDraft({ rental: next, save: calendar.createEvent }),
    },
    edit: {
      run: ({ calendar, event }) =>
        setDraft({
          rental: event,
          save: (next) => calendar.updateEvent(event, next),
        }),
    },
    duplicate: false,
    // It's on a building site already.
    move: { canRun: ({ event }) => !event.data?.isOut },
    "hand-over": {
      label: ({ event }) =>
        event.data?.isOut ? "Take it back" : "Hand it over",
      surfaces: ["event-menu", "event-details"],
      run: ({ calendar, event }) =>
        calendar.updateEvent(event, {
          ...event,
          color: event.data?.isOut ? "blue" : "orange",
          data: { isOut: !event.data?.isOut },
        }),
    },
  }

  return (
    <>
      <ResourceTimeline<Rental, Machine>
        className="h-96 w-full"
        defaultView="week"
        // Rentals run by the day: far enough out, a week has a slot for each.
        defaultZoom={0.5}
        resources={machines}
        resourceLabel="Machine"
        groupBy={(machine) => machine.data?.group ?? "Other"}
        columns={[
          {
            id: "machine",
            header: "Machine",
            value: (machine) => machine.title,
          },
          {
            id: "status",
            header: "Status",
            value: (machine) =>
              machine.data?.needsService ? "In service" : "Ready",
            render: (machine) =>
              machine.data?.needsService ? (
                <Badge variant="warning">In service</Badge>
              ) : (
                "Ready"
              ),
            width: 112,
          },
          {
            id: "rate",
            header: "A day",
            value: (machine) => `€${machine.data?.rate ?? 0}`,
            width: 72,
          },
        ]}
        allowOverlap={false}
        canDrop={({ resource }) =>
          !resource.data?.needsService || `${resource.title} needs service`
        }
        events={rentals}
        onEventChange={(change) => setRentals(change.apply)}
        commands={commands}
        labels={labels}
      >
        <div className="flex flex-wrap items-center justify-between gap-(--density-gap-8) pb-(--density-12)">
          <ResourceTimelineTitle />
          <div className="flex items-center gap-(--density-gap-8)">
            <ResourceTimelineToday />
            <ResourceTimelineNavigation />
            <ResourceTimelineViewSelect />
          </div>
        </div>
        <ResourceTimelineContent />
      </ResourceTimeline>
      <Dialog
        open={draft !== undefined}
        onOpenChange={(open) => !open && setDraft(undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rental</DialogTitle>
            <DialogDescription>Who takes the machine.</DialogDescription>
          </DialogHeader>
          {draft ? (
            <RentalForm
              key={draft.rental.id}
              rental={draft.rental}
              onClose={() => setDraft(undefined)}
              onSave={(title) => {
                draft.save({ ...draft.rental, title })
                setDraft(undefined)
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
