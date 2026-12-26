"use client"

import * as React from "react"

import { detourIcons } from "@/registry/bases/__base__/blocks/landing-03/components/detour-icons"
import {
  DetourHeading,
  DetourSection,
} from "@/registry/bases/__base__/blocks/landing-03/components/detour-section"
import { LEGS } from "@/registry/bases/__base__/blocks/landing-03/lib/detour-data"
import { Label } from "@/registry/bases/__base__/ui/label"
import { Switch } from "@/registry/bases/__base__/ui/switch"

const LEG_PATHS: Record<string, string> = {
  walk: "M842 92C812 128 800 150 764 168S716 206 690 214",
  tram: "M690 214C640 236 636 268 590 262S520 296 478 300",
  ferry: "M478 300C462 372 520 430 508 520",
}
const PINS = [
  { name: "Graça", x: 842, y: 92, isBefore: true },
  { name: "Santa Luzia", x: 690, y: 214 },
  { name: "Baixa", x: 478, y: 300, isBefore: true },
  { name: "Cacilhas", x: 508, y: 520 },
]

/** Pull the signal: live times fall back to the saved timetable, nothing else. */
export function DetourOffline() {
  const [isOffline, setOffline] = React.useState(true)
  const [legId, setLegId] = React.useState("tram")

  return (
    <DetourSection id="offline">
      <div className="flex flex-col gap-(--density-gap-32) md:flex-row md:items-end md:justify-between">
        <DetourHeading id="offline" title="No signal, no problem">
          The map, your tickets and the timetables are on your phone before you
          leave home.
        </DetourHeading>
        <Label className="flex cursor-pointer items-center gap-(--density-gap-12) text-[17px]">
          Aeroplane mode
          <Switch checked={isOffline} onCheckedChange={setOffline} />
        </Label>
      </div>
      <div className="relative mt-12 overflow-hidden rounded-(--radius-card) bg-[oklch(0.955_0.018_85)] text-[oklch(0.24_0.05_40)]">
        <CityMap legId={legId} />
        <div className="flex flex-col gap-(--density-gap-8) p-3 sm:absolute sm:start-6 sm:bottom-6 sm:w-[21rem] sm:p-0">
          {LEGS.map((leg) => (
            <button
              key={leg.id}
              type="button"
              aria-pressed={leg.id === legId}
              onClick={() => setLegId(leg.id)}
              className="flex cursor-pointer flex-col rounded-(--radius-surface) bg-white px-(--density-16) py-(--density-12) text-start transition-[background-color] duration-feedback ease-feedback outline-none hover:bg-white/85 focus-visible:ring-2 focus-visible:ring-current aria-pressed:bg-[oklch(0.85_0.17_88)]"
            >
              <span className="font-semibold tracking-[-0.015em]">
                {leg.from} to {leg.to}
              </span>
              <span
                key={String(isOffline)}
                className="animate-in opacity-85 duration-sheet ease-enter fade-in-0"
              >
                {isOffline ? leg.offline : leg.online}
              </span>
            </button>
          ))}
        </div>
        <p
          role="status"
          className="absolute start-3 top-3 flex items-center gap-(--density-gap-8) rounded-full bg-[oklch(0.24_0.05_40)] px-4 py-2 font-medium text-white sm:start-auto sm:end-6 sm:top-6 [&>svg]:size-4"
        >
          {isOffline ? detourIcons.offline : detourIcons.check}
          {isOffline ? "Using the saved map" : "Live times"}
        </p>
      </div>
    </DetourSection>
  )
}

/** Lisbon, roughly: the river, a few streets and three ways to cross it. */
function CityMap({ legId }: { legId: string }) {
  return (
    <svg
      viewBox="0 0 1104 620"
      role="img"
      aria-label="A map from Graça down to the river and over to Cacilhas"
      preserveAspectRatio="xMidYMid slice"
      className="-ms-[30%] block h-[24rem] w-[130%] max-w-none sm:ms-0 sm:h-[38.750rem] sm:w-full"
    >
      <path
        fill="oklch(0.87 0.09 145)"
        d="M900 0h204v64c-54 32-108 40-152 18S892 30 900 0ZM560 60c40-26 92-16 98 22s-34 66-78 58-54-58-20-80ZM214 110c56-34 130-20 142 34s-36 92-104 84-100-80-38-118Z"
      />
      <g fill="none" stroke="white" strokeLinecap="round" strokeWidth="9">
        <path d="M0 96C140 60 260 90 390 60S640 20 760 40s230 90 344 82" />
        <path d="M0 214c120-24 260 40 390 14s230-70 340-34 250 60 374 24" />
        <path d="M0 306c160 20 300-34 478-6s250-60 370-36 180 40 256 14" />
        <path d="M120 0c10 90-34 160-10 330M390 0c-24 80 30 200 20 340M540 0c22 120-90 200-62 300M724 0c-30 90 20 150-34 214s-10 90-14 132M842 0v92c0 70 40 120 26 226M990 0c-20 120 30 180 6 300" />
      </g>
      <g fill="none" stroke="white" strokeLinecap="round" strokeWidth="4">
        <path d="M30 40l60 230M200 60l70 260M300 40l-30 290M460 40l-10 250M600 160l20 170M660 20l80 130M790 50l-60 270M910 100l40 200M1050 130l-20 170" />
        <path d="M20 150l340-20M420 130l280-20M440 200l200-10M780 150l300 20M560 330l300-80M40 260l320 0" />
      </g>
      <path
        fill="oklch(0.8 0.075 225)"
        d="M0 372c150-44 300-16 440-34s250 34 380 4 200-46 284-30v196c-110 26-196 2-316 14s-176 30-300 6-190 26-300 20S60 520 0 536Z"
      />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {LEGS.map(({ id }) => (
          <path
            key={id}
            d={LEG_PATHS[id]}
            data-current={id === legId || undefined}
            strokeWidth={id === legId ? 12 : 7}
            strokeDasharray={id === "ferry" ? "1 18" : undefined}
            className="stroke-[oklch(0.24_0.05_40)]/45 transition-[stroke,stroke-width] duration-settle ease-settle data-current:stroke-[oklch(0.24_0.05_40)]"
          />
        ))}
      </g>
      {PINS.map(({ name, x, y, isBefore }) => (
        <g key={name} transform={`translate(${x} ${y})`}>
          <circle
            r="13"
            fill="oklch(0.85 0.17 88)"
            stroke="oklch(0.24 0.05 40)"
            strokeWidth="6"
          />
          <text
            x={isBefore ? -26 : 26}
            textAnchor={isBefore ? "end" : "start"}
            y="7"
            fill="currentColor"
            stroke="oklch(0.955 0.018 85)"
            strokeWidth="6"
            paintOrder="stroke"
            className="text-[21px] font-semibold tracking-[-0.02em]"
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  )
}
