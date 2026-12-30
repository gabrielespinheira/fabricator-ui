"use client"

import * as React from "react"
import { CloudUploadIcon } from "@fabricator-ui/icons"

import {
  PropertyAdd,
  type PropertyChangeEvent,
  type PropertyCommands,
  type PropertyDefinition,
  PropertyListMessages,
  PropertyListMore,
  PropertyListRoot,
  PropertyListRows,
  PropertySettingList,
  PropertySettings,
  PropertySettingsActions,
  PropertySettingsIdentity,
  PropertySettingsOptions,
  PropertySettingsVisibility,
} from "@/styles/base-fabricator/ui/properties"

const initialProperties: PropertyDefinition[] = [
  { id: "title", name: "Role", type: "text", isSystem: true, required: true },
  {
    id: "team",
    name: "Team",
    type: "select",
    options: [
      { value: "design", label: "Design", color: "#8b5cf6" },
      { value: "support", label: "Support", color: "#0ea5e9" },
      { value: "sales", label: "Sales", color: "#f97316" },
    ],
  },
  { id: "opens", name: "Opens", type: "date" },
  { id: "remote", name: "Remote", type: "switch" },
]

// Three types to create, and our palette in place of the default one.
const creatableTypes = ["text", "select", "date"]
const colors = ["#8b5cf6", "#0ea5e9", "#f97316", "#22c55e", "gray"]

const labels = { deleteProperty: "Remove field", addProperty: "Add a field" }

/** Stands in for a server that names what it creates. */
async function saveField({ reason, property }: PropertyChangeEvent) {
  await new Promise((resolve) => setTimeout(resolve, 600))
  if (reason !== "add") return undefined
  return { ids: { [property.id]: `field_${Date.now()}` } }
}

export function PropertiesComposed() {
  const [properties, setProperties] = React.useState(initialProperties)
  const [synced, setSynced] = React.useState<readonly string[]>([])
  const [values, setValues] = React.useState<Record<string, unknown>>({
    title: "Product designer",
    team: "design",
    opens: "2027-01-11",
    remote: true,
  })
  const commands: PropertyCommands = {
    duplicate: false,
    // One more, in the settings of every field that isn't ours.
    sync: {
      label: ({ property }) =>
        synced.includes(property.id) ? "Stop syncing" : "Sync to the job board",
      icon: <CloudUploadIcon />,
      surfaces: ["property-settings"],
      group: "sync",
      isShown: ({ property }) => !property.isSystem,
      run: ({ property }) =>
        setSynced((ids) =>
          ids.includes(property.id)
            ? ids.filter((id) => id !== property.id)
            : [...ids, property.id]
        ),
    },
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-8) rounded-xl border p-4">
      <PropertyListRoot
        properties={properties}
        getValue={(id) => values[id]}
        onValueChange={(id, value) =>
          setValues((previous) => ({ ...previous, [id]: value }))
        }
        onPropertiesChange={async (_, change) => {
          const saved = await saveField(change)
          const id = saved?.ids[change.property.id] ?? change.property.id
          setProperties((list) =>
            change
              .apply(list)
              .map((entry) =>
                entry.id === change.property.id ? { ...entry, id } : entry
              )
          )
          return saved
        }}
        creatableTypes={creatableTypes}
        colors={colors}
        commands={commands}
        labels={labels}
        renderSettings={() => (
          <PropertySettings>
            <PropertySettingsIdentity />
            <PropertySettingList>
              <PropertySettingsOptions />
              <PropertySettingsVisibility />
            </PropertySettingList>
            <PropertySettingsActions />
          </PropertySettings>
        )}
      >
        <div className="flex items-center justify-between">
          <h3 className="type-sm font-medium">Opening</h3>
          <PropertyAdd />
        </div>
        <PropertyListRows />
        <PropertyListMore />
        <PropertyListMessages />
      </PropertyListRoot>
      <p className="type-xs text-muted-foreground">
        {synced.length} of {properties.length} fields sync to the job board.
      </p>
    </div>
  )
}
