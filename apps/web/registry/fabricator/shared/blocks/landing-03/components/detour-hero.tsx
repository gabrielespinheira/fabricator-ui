"use client"

import * as React from "react"

import {
  DetourDay,
  type Weather,
} from "@/registry/bases/__base__/blocks/landing-03/components/detour-day"
import { detourIcons } from "@/registry/bases/__base__/blocks/landing-03/components/detour-icons"
import { DetourLogo } from "@/registry/bases/__base__/blocks/landing-03/components/detour-logo"
import { NAV_LINKS } from "@/registry/bases/__base__/blocks/landing-03/lib/detour-data"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  TextMotion,
  TextMotionGroup,
} from "@/registry/bases/__base__/ui/text-motion"

const PROBLEMS = [
  { id: "isRaining", label: "It’s raining", icon: detourIcons.rain },
  { id: "isLate", label: "We slept in", icon: detourIcons.late },
] as const

/** The photo is always sunset, so what lies on it keeps one ink in both themes. */
export function DetourHero() {
  const [weather, setWeather] = React.useState<Weather>({
    isRaining: false,
    isLate: false,
  })

  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate text-[oklch(0.24_0.05_40)]"
    >
      <div className="absolute inset-x-0 top-0 bottom-24 -z-10 overflow-hidden bg-[oklch(0.86_0.06_50)] sm:bottom-32">
        <img
          src="/media/landing/lisbon-roofs.webp"
          alt=""
          width={1536}
          height={1024}
          fetchPriority="high"
          className="size-full object-cover object-[35%_100%] sm:object-[50%_100%]"
        />
        <div
          aria-hidden="true"
          data-raining={weather.isRaining || undefined}
          className="detour-rain absolute inset-0 opacity-0 transition-opacity duration-settle ease-settle data-raining:opacity-100"
        />
      </div>
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center gap-(--density-gap-8) px-5 sm:px-6">
        <a
          href="#top"
          aria-label="Detour home"
          className="rounded-(--radius-control) outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          <DetourLogo />
        </a>
        <nav aria-label="Main" className="mx-auto hidden gap-7 md:flex">
          {NAV_LINKS.map(({ label, href }) => (
            <a
              key={href}
              href={href}
              className="rounded-(--radius-mark) py-1 font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-current"
            >
              {label}
            </a>
          ))}
        </nav>
        <Button
          nativeButton={false}
          render={<a href="#download" />}
          className="max-md:ms-auto"
        >
          Get the app
        </Button>
      </header>
      <div className="mx-auto grid w-full max-w-6xl gap-(--density-gap-40) px-5 pt-6 sm:px-6 sm:pt-8 lg:grid-cols-[1fr_20rem] lg:gap-16">
        <div className="flex flex-col items-start gap-(--density-gap-40) lg:justify-between lg:pb-44">
          <TextMotionGroup className="flex w-full flex-col gap-(--density-gap-20)">
            <h1
              id="hero-title"
              className="text-[clamp(2.875rem,7.200vw,5.500rem)] leading-[0.92] font-semibold tracking-[-0.06em]"
            >
              <TextMotion effect={["fade", "rise"]} className="block">
                Plans change.
              </TextMotion>{" "}
              <TextMotion effect={["fade", "rise"]} className="block">
                So does this one.
              </TextMotion>
            </h1>
            <p className="max-w-sm text-[19px] leading-snug font-medium text-pretty">
              Detour plans your days away, then plans them again when the
              weather, the trains or your friends have other ideas.
            </p>
          </TextMotionGroup>
          <div className="flex w-full max-w-sm flex-col gap-(--density-12) rounded-(--radius-card) bg-white p-(--density-16)">
            <p className="px-1 text-[17px] font-semibold tracking-[-0.015em]">
              Go on, spoil Saturday
            </p>
            <div className="grid grid-cols-2 gap-(--density-gap-8)">
              {PROBLEMS.map(({ id, label, icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={weather[id]}
                  onClick={() =>
                    setWeather((current) => ({
                      ...current,
                      [id]: !current[id],
                    }))
                  }
                  className="flex h-14 cursor-pointer items-center justify-center gap-(--density-gap-8) rounded-(--radius-control) bg-[oklch(0.95_0.015_70)] font-medium whitespace-nowrap transition-[background-color,scale] duration-feedback ease-feedback outline-none hover:bg-[oklch(0.92_0.025_70)] focus-visible:ring-2 focus-visible:ring-[oklch(0.24_0.05_40)] active:scale-[0.98] aria-pressed:bg-[oklch(0.24_0.05_40)] aria-pressed:text-white [&>svg]:size-5"
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-center text-foreground lg:justify-end">
          <DetourDay {...weather} />
        </div>
      </div>
    </section>
  )
}
