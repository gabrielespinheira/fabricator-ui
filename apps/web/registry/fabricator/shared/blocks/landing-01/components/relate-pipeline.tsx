"use client"

import * as React from "react"

import {
  RelateHeading,
  RelateSection,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-section"
import {
  type Deal,
  DEAL_STAGES,
  DEALS,
  type DealStage,
  formatMoney,
  getForecast,
  PEOPLE,
  QUARTER_TARGET,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import {
  Kanban,
  KanbanBoard,
  type KanbanColumnDefinition,
} from "@/registry/bases/__base__/ui/kanban"
import { Progress } from "@/registry/bases/__base__/ui/progress"
import { type PropertyDefinition } from "@/registry/bases/__base__/ui/properties"

const COLUMNS: KanbanColumnDefinition[] = DEAL_STAGES.map(
  ({ id, name, icon, color }) => ({ id, name, icon, color })
)

const PROPERTIES: PropertyDefinition[] = [
  {
    id: "stage",
    name: "Stage",
    type: "status",
    required: true,
    options: DEAL_STAGES.map(({ id, name, icon, color }) => ({
      value: id,
      label: name,
      icon,
      color,
    })),
  },
  {
    id: "value",
    name: "Value",
    type: "money",
    settings: { currency: "USD", decimals: 0 },
  },
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: Object.entries(PEOPLE).map(([value, { name, image }]) => ({
      value,
      label: name,
      image,
    })),
  },
  { id: "close", name: "Close date", type: "date" },
]

const isStage = (value: unknown): value is DealStage =>
  DEAL_STAGES.some(({ id }) => id === value)

function getValue(deal: Deal, propertyId: string): unknown {
  return propertyId in deal ? deal[propertyId as keyof Deal] : undefined
}

function setValue(deal: Deal, propertyId: string, value: unknown): Deal {
  return propertyId === "stage" && isStage(value)
    ? { ...deal, stage: value }
    : deal
}

/** A pipeline to try: move a deal and the quarter's forecast follows. */
export function RelatePipeline() {
  const [deals, setDeals] = React.useState(DEALS)
  const forecast = getForecast(deals)
  const share = Math.min(100, Math.round((forecast / QUARTER_TARGET) * 100))

  return (
    <RelateSection id="pipeline">
      <div className="flex flex-col gap-(--density-gap-40) md:flex-row md:items-end md:justify-between">
        <RelateHeading id="pipeline" title="Move a deal, see the quarter move">
          Each stage counts for its own odds, so the forecast is never a
          spreadsheet someone forgot. Go on, drag one to Won.
        </RelateHeading>
        <div className="flex w-full shrink-0 flex-col gap-(--density-gap-12) md:w-72">
          <p className="flex flex-col gap-(--density-gap-4)">
            <span className="text-[15px] text-muted-foreground">
              Forecast this quarter
            </span>
            <output className="text-[44px] leading-none font-semibold tracking-[-0.04em] tabular-nums">
              {formatMoney(forecast)}
            </output>
          </p>
          <Progress value={share} aria-label="Forecast against target" />
          <p className="type-sm text-muted-foreground tabular-nums">
            {share}% of the {formatMoney(QUARTER_TARGET)} target
          </p>
        </div>
      </div>
      <Kanban
        label="Deal pipeline"
        className="-mx-5 mt-10 sm:mx-0 lg:[&_[data-slot=kanban-column]]:w-[16.500rem]"
        items={deals}
        columns={COLUMNS}
        properties={PROPERTIES}
        groupBy="stage"
        defaultView={{ visibleProperties: ["value", "owner", "close"] }}
        getTitle={(deal) => deal.company}
        getValue={getValue}
        setValue={setValue}
        onCardsChange={(change) => setDeals(change.apply)}
      >
        {(board) => <KanbanBoard board={board} />}
      </Kanban>
    </RelateSection>
  )
}
