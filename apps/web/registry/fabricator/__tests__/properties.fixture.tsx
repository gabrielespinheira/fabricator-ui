import * as React from "react"

import { LocaleProvider, translate } from "@/registry/bases/base/lib/locale"
import type { PropertyDefinition } from "@/registry/bases/base/lib/property-types"
import {
  definePropertyType,
  PROPERTY_LABELS,
  PropertyAdd,
  type PropertyChangeEvent,
  PropertyDateEditor,
  type PropertyLabels,
  PropertyList,
  PropertyListMessages,
  PropertyListMore,
  PropertyListRoot,
  PropertyListRow,
  PropertyListRows,
  PropertyManager,
  PropertySettingList,
  PropertySettingRow,
  PropertySettings,
  PropertySettingsActions,
  PropertySettingsIdentity,
  PropertyTypesProvider,
  usePropertyEditor,
  usePropertyListContext,
} from "@/registry/bases/base/ui/properties"

import { mountFixture } from "./perf/mount"

type Told = { what: string; [detail: string]: unknown }

declare global {
  interface Window {
    /** The values as the app has them. */
    __properties: Record<string, unknown>
    /** What the app was told, in order. */
    __told: Told[]
    /** Saves waiting for the test to answer them. */
    __saves: {
      reason: string
      id: string
      land(ids?: object): void
      fail(message: string): void
    }[]
  }
}

window.__told = []
window.__saves = []

const range: PropertyDefinition = {
  id: "dates",
  name: "Dates",
  type: "date",
  settings: { hasRange: true, hasTime: true, hourCycle: 24 },
}

/** One date range with times. */
function Range() {
  const [values, setValues] = React.useState<Record<string, unknown>>({
    dates: { start: "2026-12-29", end: "2026-12-30" },
  })
  window.__properties = values
  return (
    <PropertyList
      properties={[range]}
      getValue={(id) => values[id]}
      onValueChange={(id, value) =>
        setValues((current) => ({ ...current, [id]: value }))
      }
    />
  )
}

const FIELDS: PropertyDefinition[] = [
  { id: "title", name: "Title", type: "text", isSystem: true },
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "todo", label: "To do", color: "gray", group: "todo" },
      { value: "done", label: "Done", color: "green", group: "complete" },
    ],
  },
  { id: "owner", name: "Owner", type: "text", isReadOnly: true },
  { id: "notes", name: "Notes", type: "text", visibility: "hide-empty" },
]

const VALUES: Record<string, unknown> = {
  title: "Launch",
  status: "todo",
  owner: "Maya",
}

/** An app that keeps the list itself and notes every change. */
function useApp(start = FIELDS) {
  const [properties, setProperties] = React.useState(start)
  const [values, setValues] = React.useState(VALUES)
  window.__properties = values
  return {
    properties,
    getValue: (id: string) => values[id],
    onValueChange: (id: string, value: unknown) =>
      setValues((current) => ({ ...current, [id]: value })),
    onPropertiesChange: (
      next: PropertyDefinition[],
      change: PropertyChangeEvent
    ) => {
      window.__told.push({
        what: change.reason,
        id: change.property.id,
        name: change.property.name,
        previous: change.previous?.name,
        index: change.index,
        previousIndex: change.previousIndex,
        order: next.map(({ name }) => name).join(),
      })
      setProperties((current) => change.apply(current))
    },
  }
}

/** Rules on ours, a command of the app's own, and a delete done its way. */
function Rules() {
  const app = useApp()
  return (
    <PropertyList
      {...app}
      createId={() => "copy"}
      colors={["blue", "#c026d3"]}
      commands={{
        rename: { canRun: ({ property }) => property.id !== "status" },
        duplicate: { label: "Clone" },
        reorder: { isShown: ({ property }) => property.id !== "owner" },
        delete: {
          run: ({ property }) => {
            window.__told.push({ what: "asked", id: property.id })
          },
        },
        archive: {
          label: "Archive",
          shortcut: "alt+a",
          surfaces: ["property-settings"],
          run: ({ property, source }) => {
            window.__told.push({ what: "archive", id: property.id, source })
          },
        },
      }}
    />
  )
}

/** Labels that only drag. */
function Still() {
  const app = useApp()
  return <PropertyList {...app} settings={false} />
}

/** A server that answers when the test says so. */
function Server() {
  const [properties, setProperties] = React.useState(FIELDS)
  const [values, setValues] = React.useState(VALUES)
  window.__properties = values
  return (
    <PropertyListRoot
      properties={properties}
      getValue={(id) => values[id]}
      onValueChange={(id, value) => {
        window.__told.push({ what: "value", id, value })
        setValues((current) => ({ ...current, [id]: value }))
      }}
      createId={() => "temporary"}
      creatableTypes={["number", "text", "nothing"]}
      onNotice={({ status, message }) => {
        window.__told.push({ what: "notice", status, message })
      }}
      onPropertiesChange={(_, change) =>
        new Promise((resolve, reject) => {
          window.__saves.push({
            reason: change.reason,
            id: change.property.id,
            land: (ids) => {
              const saved: Record<string, string> = Object.fromEntries(
                Object.entries(ids ?? {})
              )
              setProperties((current) =>
                change.apply(current).map((entry) => ({
                  ...entry,
                  id: saved[entry.id] ?? entry.id,
                }))
              )
              resolve({ ids: saved })
            },
            fail: (message) => reject(new Error(message)),
          })
        })
      }
    >
      <PropertyListRows />
      <PropertyListMore />
      <PropertyListMessages />
      <PropertyAdd label="New field" />
    </PropertyListRoot>
  )
}

const booking = definePropertyType({
  type: "booking",
  name: "Booking",
  renderEditor: () => <BookingEditor />,
})

/** Our date picker, with a button of the app's own beside it. */
function BookingEditor() {
  const { value, save, error } = usePropertyEditor()
  return (
    <div data-slot="booking" data-error={error ?? undefined}>
      <PropertyDateEditor />
      <button type="button" onClick={() => save("2027-01-01")}>
        New Year
      </button>
      <output>{String(value)}</output>
    </div>
  )
}

function Count() {
  const { rows } = usePropertyListContext()
  return <p data-slot="count">{rows.length} fields</p>
}

const BOOKING: PropertyDefinition[] = [
  ...FIELDS,
  { id: "booking", name: "Booking", type: "booking" },
]

/** An app's own layout, row, settings and panel, from our parts. */
function Parts() {
  const app = useApp(BOOKING)
  const [isSynced, setIsSynced] = React.useState(false)
  return (
    <PropertyTypesProvider types={[booking]}>
      <PropertyListRoot
        {...app}
        validate={(property, value) =>
          property.id === "booking" && value === "2027-01-01"
            ? "Closed that day."
            : null
        }
        renderSettings={() => (
          <PropertySettings
            panels={{
              sync: {
                title: "Sync",
                content: (
                  <button type="button" onClick={() => setIsSynced(true)}>
                    Turn on
                  </button>
                ),
              },
            }}
          >
            <PropertySettingsIdentity />
            <PropertySettingList>
              <PropertySettingRow
                label="Sync"
                value={isSynced ? "On" : "Off"}
                panel="sync"
              />
            </PropertySettingList>
            <PropertySettingsActions />
          </PropertySettings>
        )}
      >
        <Count />
        <PropertyListRows>
          {(property) =>
            property.id === "owner" ? (
              <PropertyListRow property={property}>
                <strong>Our own value</strong>
              </PropertyListRow>
            ) : (
              <PropertyListRow property={property} />
            )
          }
        </PropertyListRows>
      </PropertyListRoot>
    </PropertyTypesProvider>
  )
}

/** Every word of ours in brackets, so one that isn't shows. */
function bracket(labels: PropertyLabels): Partial<PropertyLabels> {
  return Object.fromEntries(
    Object.entries(labels).map(([key, label]) => [
      key,
      typeof label === "function"
        ? (...values: unknown[]) =>
            `[${String(Reflect.apply(label, undefined, values))}]`
        : `[${label}]`,
    ])
  )
}

const EVERY: PropertyDefinition[] = [
  { id: "t", name: "¤text", type: "text", description: "¤why" },
  {
    id: "s",
    name: "¤status",
    type: "status",
    options: [{ value: "a", label: "¤a", color: "red", group: "todo" }],
  },
  { id: "d", name: "¤date", type: "date" },
  { id: "dt", name: "¤due", type: "date-time" },
  { id: "tm", name: "¤time", type: "time" },
  { id: "p", name: "¤phone", type: "phone" },
  { id: "n", name: "¤number", type: "number" },
  { id: "sw", name: "¤switch", type: "switch", isReadOnly: true },
  { id: "c", name: "¤check", type: "checkbox", isReadOnly: true },
  { id: "f", name: "¤files", type: "files" },
  { id: "u", name: "¤url", type: "url" },
  { id: "h", name: "¤hidden", type: "text", visibility: "hide" },
]

const EVERY_VALUE: Record<string, unknown> = {
  d: "2026-03-05",
  dt: "2026-03-05T14:30",
  tm: "14:30",
  n: 1234.5,
  u: "https://example.com",
}

function Words() {
  const [properties, setProperties] = React.useState(EVERY)
  return (
    <LocaleProvider
      locale="pt-BR"
      labels={[translate(PROPERTY_LABELS, bracket(PROPERTY_LABELS))]}
    >
      <PropertyList
        properties={properties}
        getValue={(id) => EVERY_VALUE[id]}
        onValueChange={() => {}}
        onPropertiesChange={setProperties}
        isOnCard={() => true}
        onCardChange={() => {}}
        conversion={{ getValues: () => [], onConvert: () => {} }}
      />
      <PropertyManager
        properties={properties}
        onPropertiesChange={setProperties}
        visibleIds={["t"]}
        onVisibleIdsChange={() => {}}
      />
    </LocaleProvider>
  )
}

const PIXEL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='red'/%3E%3C/svg%3E"

/** Files the app knows by its own ids; the first link has run out. */
function Files() {
  const asked = React.useRef(0)
  return (
    <PropertyList
      properties={[{ id: "files", name: "Files", type: "files" }]}
      getValue={() => [
        { id: "one", name: "one.svg", reference: "store:1" },
        { id: "two", name: "two.svg", reference: "store:2" },
      ]}
      onValueChange={() => {}}
      getFileSource={async ({ reference }) => {
        window.__told.push({ what: "source", id: reference ?? "" })
        await Promise.resolve()
        if (reference === "store:2") return { url: "/gone.svg" }
        asked.current += 1
        return { url: asked.current === 1 ? "/late.svg" : PIXEL }
      }}
    />
  )
}

/** An app that draws one choice its own way and leaves the rest to us. */
function Drawn() {
  const [values, setValues] = React.useState<Record<string, unknown>>({
    project: "harbor",
    stage: "todo",
    title: "Passkeys",
  })
  return (
    <PropertyList
      properties={[
        {
          id: "project",
          name: "Project",
          type: "select",
          options: [
            { value: "harbor", label: "Harbor" },
            { value: "lantern", label: "Lantern" },
          ],
        },
        {
          id: "stage",
          name: "Stage",
          type: "select",
          options: [{ value: "todo", label: "To do" }],
        },
        { id: "title", name: "Title", type: "text" },
      ]}
      getValue={(id) => values[id]}
      onValueChange={(id, value) =>
        setValues((current) => ({ ...current, [id]: value }))
      }
      onOptionCreate={(_, label) => label}
      renderValue={(property, value) =>
        property.id === "project" ? <b>⚓ {String(value)}</b> : undefined
      }
    />
  )
}

mountFixture({
  range: Range,
  drawn: Drawn,
  rules: Rules,
  still: Still,
  server: Server,
  parts: Parts,
  words: Words,
  files: Files,
})
