import { Fragment } from "react"
import { type Metadata } from "next"
import Link from "next/link"

import { siteConfig } from "@/lib/config"
import { Announcement } from "@/components/announcement"
import { LookBar } from "@/components/fabricator/look/look-bar"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardValue,
} from "@/styles/base-fabricator/ui/card"
import {
  TextMotion,
  TextMotionGroup,
} from "@/styles/base-fabricator/ui/text-motion"
import { CopyCommand } from "@/app/(app)/blocks/_components/copy-command"

import { BlockPictureCard, getBlockCards } from "./_components/block-cards"
import { ClosingCta } from "./_components/closing-cta"
import { ComponentField } from "./_components/component-field"
import { FeaturesBento } from "./_components/features-bento"
import { IconTicker } from "./_components/icon-ticker"
import { PlatformSupport } from "./_components/platform-support"
import { Section, SectionHeading } from "./_components/section"
import { ThemeStudio } from "./_components/theme-studio"
import { formatCount, HOMEPAGE_FACTS } from "./_lib/homepage-facts"

export const dynamic = "force-static"
export const revalidate = false

const HEADLINE_SENTENCES = ["Make it yours.", "Ship it everywhere."]
const headline = HEADLINE_SENTENCES.join(" ")
const metadataTitle = `${siteConfig.name} - Design system for cross-platform apps`
const description =
  "Open-source components with customizable colors, typography, icons, and built-in motion."

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteConfig.url}/#website`,
  url: siteConfig.url,
  name: siteConfig.name,
  alternateName: ["Fabricator", "fabricator-ui"],
  description,
  inLanguage: "en-US",
  sameAs: [siteConfig.links.github],
}

export const metadata: Metadata = {
  title: {
    absolute: metadataTitle,
  },
  description,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: siteConfig.url,
    title: metadataTitle,
    description,
    siteName: siteConfig.name,
    images: [
      {
        url: `/og?title=${encodeURIComponent(
          headline
        )}&description=${encodeURIComponent(description)}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: metadataTitle,
    description,
    images: [
      {
        url: `/og?title=${encodeURIComponent(
          headline
        )}&description=${encodeURIComponent(description)}`,
      },
    ],
  },
}

const INSIDE = [
  {
    value: HOMEPAGE_FACTS.components,
    label: "Components",
    note: "Forms, overlays, data, charts, chat and motion",
  },
  {
    value: formatCount(HOMEPAGE_FACTS.screens),
    label: "Screens",
    note: "Dashboards, inboxes, calendars, settings, sign in",
  },
  {
    value: formatCount(HOMEPAGE_FACTS.icons),
    label: "Icons",
    note: "Outline, Fill and Duotone, animated on the web",
  },
  {
    value: formatCount(HOMEPAGE_FACTS.sounds),
    label: "Sounds",
    note: "Synthesized as they play, with no audio files",
  },
]

const ICON_SETS = [
  { value: formatCount(HOMEPAGE_FACTS.icons), label: "Outline" },
  { value: formatCount(HOMEPAGE_FACTS.fillIcons), label: "Fill" },
  { value: formatCount(HOMEPAGE_FACTS.duotoneIcons), label: "Duotone" },
  { value: formatCount(HOMEPAGE_FACTS.brandIcons), label: "Brand marks" },
  { value: formatCount(HOMEPAGE_FACTS.fileIcons), label: "File and folder" },
  { value: formatCount(HOMEPAGE_FACTS.emoji), label: "Emoji" },
]

const RAIL_BLOCKS = getBlockCards([
  "saas-01",
  "finance-01",
  "assistant-01",
  "messenger-01",
  "mail-01",
  "calendar-app-01",
  "board-01",
  "automation-01",
  "diagram-01",
  "wireframe-01",
  "onboarding-01",
])

type Step = { title: string; description: string } & (
  { command: string } | { href: string }
)

const STEPS: Step[] = [
  {
    title: "Create a project",
    description:
      "Next.js, Vite, Expo, Electron or Tauri. One command sets up the app, the theme and the components.",
    command: "create my-app",
  },
  {
    title: "Add what you need",
    description:
      "Components and whole screens land in your codebase as source, ready to change.",
    command: "add dropdown-menu mail-01",
  },
  {
    title: "Make it yours",
    description:
      "Colour, surfaces, corners, density and motion are settings. Change them once and every screen follows.",
    href: "/create",
  },
]

export default function IndexPage() {
  return (
    <div className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <section className="flex flex-col items-center px-4 pt-14 pb-10 text-center sm:pt-20 sm:pb-14">
        <Announcement />
        <TextMotionGroup className="mt-5 flex flex-col items-center gap-5">
          {/* One sentence per line until every typeface fits both on one, so
              the headline breaks the same way in all of them. */}
          <h1 className="text-[clamp(2rem,10.7vw,42px)] leading-[1.05] font-medium tracking-[calc(var(--font-tracking,1)*-0.025em)] sm:text-6xl">
            {HEADLINE_SENTENCES.map((sentence) => (
              <Fragment key={sentence}>
                <span className="block lg:inline-block">
                  <TextMotion effect={["fade", "rise"]}>{sentence}</TextMotion>
                </span>{" "}
              </Fragment>
            ))}
          </h1>
          <p className="max-w-[40rem] text-[17px]/relaxed text-balance text-muted-foreground sm:text-lg/relaxed">
            <TextMotion effect={["fade"]}>
              Fabricator UI is an open-source design system for web, mobile and
              desktop apps, with the details already designed. Change the look
              below and every screen follows.
            </TextMotion>
          </p>
        </TextMotionGroup>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button nativeButton={false} render={<Link href="/create" />}>
            Get started
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/docs/components" />}
          >
            Browse components
          </Button>
        </div>
        <LookBar className="mt-6" />
      </section>
      <div className="w-full px-3 sm:px-4">
        <ThemeStudio />
      </div>

      <Section id="inside">
        <SectionHeading
          id="inside"
          title="Everything your app needs, in one install"
          lead="Fabricator UI installs as one package, themed by one file, for the web, desktop and mobile. Eject a component, or copy in every one, when you want to own the code."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {INSIDE.map(({ value, label, note }) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardValue className="tabular-nums">{value}</CardValue>
                <CardDescription>{note}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
        <div className="mt-12">
          <PlatformSupport />
        </div>
      </Section>

      <section
        aria-labelledby="components-title"
        className="flex flex-col gap-10 py-14 sm:py-20"
      >
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeading
            id="components"
            title="100+ components, ready to copy"
            lead="Forms, menus, charts, media, chat and motion. Every card is the live component, the same code the CLI copies into your project. Point at the field to hold it still."
            action={
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/docs/components" />}
              >
                All components
              </Button>
            }
          />
        </div>
        <ComponentField />
      </section>

      <section
        aria-labelledby="screens-title"
        className="flex flex-col gap-10 py-14 sm:py-20"
      >
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeading
            id="screens"
            title="Whole screens, ready to ship"
            lead={`${formatCount(HOMEPAGE_FACTS.screens)} screens built from the components. Add one with a single command, then change anything.`}
            action={
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/blocks" />}
              >
                All blocks
              </Button>
            }
          />
        </div>
        <ul
          aria-label="Blocks"
          className="scrollbar-hide flex scroll-fade-x snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:scroll-px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] sm:px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]"
        >
          {RAIL_BLOCKS.map((block) => (
            <li
              key={block.name}
              className="w-[min(85vw,30rem)] shrink-0 snap-start"
            >
              <BlockPictureCard
                block={block}
                sizes="(min-width: 640px) 480px, 85vw"
              />
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="icons-title"
        className="flex flex-col gap-10 py-14 sm:py-20"
      >
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeading
            id="icons"
            isCentered
            title={`${formatCount(HOMEPAGE_FACTS.icons)} icons and ${formatCount(HOMEPAGE_FACTS.emoji)} emoji`}
            lead="Fabricator Icons come in Outline, Fill and Duotone, animated on the web, with brand marks and file icons beside them. Fabricator Emoji look the same on every platform. React, React Native and SVG."
          />
        </div>
        <IconTicker />
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-8 px-4 sm:px-6">
          <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
            {ICON_SETS.map(({ value, label }) => (
              <div
                key={label}
                className="flex flex-col-reverse items-center gap-1 text-center"
              >
                <dt className="text-[13px] text-muted-foreground">{label}</dt>
                <dd className="text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/icons" />}
          >
            Browse icons and emoji
          </Button>
        </div>
      </section>

      <Section id="details">
        <SectionHeading
          id="details"
          title="Details people feel before they notice"
          lead="They come with every component, so your first screen already has them. Try each one."
          action={
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/features" />}
            >
              All features
            </Button>
          }
        />
        <div className="mt-10">
          <FeaturesBento />
        </div>
      </Section>

      <Section id="start">
        <SectionHeading
          id="start"
          title="From zero to your first screen"
          lead="Three steps, and the code is in your repository."
        />
        <ol className="mt-10 grid gap-4 lg:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex min-w-0 flex-col gap-4 rounded-[28px] bg-surface-2 p-6 shadow-surface-2"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-primary-foreground tabular-nums">
                {index + 1}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-[16px] font-semibold">{step.title}</h3>
                <p className="text-[14px] leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
              <div className="mt-auto min-w-0">
                {"command" in step ? (
                  <CopyCommand args={step.command} className="w-full" />
                ) : (
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={step.href} />}
                  >
                    Open the theme builder
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <ClosingCta
        title="Make your app feel finished"
        lead="Start with the Fabricator look or your own, on the web, phones and desktop."
      />
    </div>
  )
}
