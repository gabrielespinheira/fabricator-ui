"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  type PropertyDefinition,
  PropertyList,
} from "@/styles/base-fabricator/ui/properties"

const properties: PropertyDefinition[] = [
  { id: "owner", name: "Account owner", type: "text" },
  { id: "renewal", name: "Contract renewal", type: "date" },
  { id: "seats", name: "Licensed seats", type: "number" },
  { id: "website", name: "Website", type: "url" },
]

const defaultWidth = 136

export function PropertiesLabelWidth() {
  const [labelWidth, setLabelWidth] = React.useState(defaultWidth)
  const [values, setValues] = React.useState<Record<string, unknown>>({
    owner: "Maya Chen",
    renewal: "2027-03-31",
    seats: 48,
    website: "https://acme.com",
  })

  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-16)">
      <PropertyList
        properties={properties}
        labelWidth={labelWidth}
        onLabelWidthChange={setLabelWidth}
        getValue={(id) => values[id]}
        onValueChange={(id, value) =>
          setValues((previous) => ({ ...previous, [id]: value }))
        }
      />
      <div className="flex items-center gap-(--density-gap-8) type-sm text-muted-foreground">
        <span className="tabular-nums">Labels {labelWidth}px wide</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={labelWidth === defaultWidth}
          onClick={() => setLabelWidth(defaultWidth)}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}
