import * as React from "react"

import { DetourLogo } from "@/registry/bases/__base__/blocks/landing-03/components/detour-logo"
import {
  DetourHeading,
  DetourSection,
} from "@/registry/bases/__base__/blocks/landing-03/components/detour-section"
import {
  NAV_LINKS,
  QUESTIONS,
} from "@/registry/bases/__base__/blocks/landing-03/lib/detour-data"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/registry/bases/__base__/ui/accordion"
import { Button } from "@/registry/bases/__base__/ui/button"

export function DetourPrice() {
  return (
    <DetourSection id="price">
      <div className="rounded-(--radius-card) bg-primary px-6 py-12 text-primary-foreground sm:px-14 sm:py-20">
        <h2
          id="price-title"
          className="max-w-[16ch] text-[44px] leading-[0.95] font-semibold tracking-[-0.05em] text-balance sm:text-[84px]"
        >
          Weekends are free. Longer trips are €9.
        </h2>
        <p className="mt-7 max-w-md text-[19px] leading-snug font-medium text-pretty">
          Once per trip, for everyone on it. There’s no subscription to forget
          about when you’re home.
        </p>
      </div>
    </DetourSection>
  )
}

export function DetourQuestions() {
  return (
    <DetourSection id="questions" className="sm:pt-8">
      <div className="grid gap-(--density-gap-40) lg:grid-cols-[1fr_1.400fr] lg:gap-20">
        <DetourHeading id="questions" title="Before you pack" />
        <Accordion defaultValue={["where"]}>
          {QUESTIONS.map(({ id, question, answer }) => (
            <AccordionItem key={id} value={id}>
              <AccordionTrigger>{question}</AccordionTrigger>
              <AccordionContent>{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </DetourSection>
  )
}

export function DetourClosing() {
  return (
    <section
      id="download"
      aria-labelledby="download-title"
      className="relative isolate flex min-h-[40rem] items-start overflow-hidden bg-[oklch(0.75_0.1_50)] text-[oklch(0.24_0.05_40)] sm:min-h-[52rem]"
    >
      <img
        src="/media/landing/sunset-wide.webp"
        alt="Friends on a wall watching the sun set behind a bridge"
        width={1536}
        height={1024}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-10 size-full object-cover object-[50%_100%]"
      />
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-7 px-5 pt-16 text-center sm:px-6 sm:pt-24">
        <h2
          id="download-title"
          className="max-w-[12ch] text-[52px] leading-[0.92] font-semibold tracking-[-0.055em] text-balance sm:text-[104px]"
        >
          Go and see what happens
        </h2>
        <div className="flex flex-wrap justify-center gap-(--density-gap-12)">
          <Button size="lg" nativeButton={false} render={<a href="#iphone" />}>
            Get it for iPhone
          </Button>
          <Button
            size="lg"
            nativeButton={false}
            render={<a href="#android" />}
            className="bg-white text-[oklch(0.24_0.05_40)] hover:bg-white/90 active:bg-white/80"
          >
            Get it for Android
          </Button>
        </div>
      </div>
    </section>
  )
}

export function DetourFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col gap-(--density-gap-24) px-5 py-12 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-(--density-gap-32) gap-y-(--density-gap-16)">
        <DetourLogo />
        <nav
          aria-label="Footer"
          className="flex flex-wrap gap-x-(--density-gap-20) gap-y-(--density-gap-8)"
        >
          {[...NAV_LINKS, { label: "Privacy", href: "#privacy" }].map(
            ({ label, href }) => (
              <a
                key={href}
                href={href}
                className="rounded-(--radius-mark) py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label}
              </a>
            )
          )}
        </nav>
      </div>
      <p className="type-sm text-pretty text-muted-foreground">
        © 2026 Detour. Made up for this example, like its prices and places.
      </p>
    </footer>
  )
}
