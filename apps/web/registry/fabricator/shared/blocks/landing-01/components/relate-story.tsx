"use client"

import * as React from "react"
import { cn } from "cn"

import { RelateAvatar } from "@/registry/bases/__base__/blocks/landing-01/components/relate-avatar"
import { relateIcons } from "@/registry/bases/__base__/blocks/landing-01/components/relate-icons"
import {
  HarborMark,
  RelateMark,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import { RelateMessage } from "@/registry/bases/__base__/blocks/landing-01/components/relate-message"
import { useRelateStory } from "@/registry/bases/__base__/blocks/landing-01/hooks/use-relate-story"
import {
  PEOPLE,
  STORY_CHANNEL,
  STORY_RECORD,
  STORY_STEPS,
  type StoryStep,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Device } from "@/registry/bases/__base__/ui/device"
import { Marker, MarkerContent } from "@/registry/bases/__base__/ui/marker"
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageContent,
  MessageHeader,
} from "@/registry/bases/__base__/ui/message"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"

/** The product, following one customer from a question to a signed deal. */
export function RelateStory() {
  const { ref, step, isPlaying, canPlay, setStep, togglePlaying } =
    useRelateStory()

  return (
    <Tabs
      ref={ref}
      value={step}
      onValueChange={setStep}
      className="mt-10 w-full gap-(--density-gap-16) sm:mt-12"
    >
      <div className="flex min-w-0 items-center justify-center gap-(--density-gap-8)">
        <div className="scrollbar-hide min-w-0 scroll-fade-x overflow-x-auto">
          <TabsList aria-label="One customer, four moments">
            {STORY_STEPS.map(({ id, label }) => (
              <TabsTrigger key={id} value={id}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {canPlay && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={isPlaying ? "Pause the story" : "Play the story"}
            onClick={togglePlaying}
          >
            {isPlaying ? relateIcons.pause : relateIcons.play}
          </Button>
        )}
      </div>
      <div className="-mx-3 rounded-(--radius-card) bg-(--relate-blue) p-3 sm:mx-0 sm:p-8 lg:px-20 lg:py-14">
        <Device
          variant="safari"
          url="app.relate.com/harbor-and-pine"
          className="mx-auto max-w-[68rem]"
        >
          <div
            data-density="default"
            className="grid h-[31rem] text-start md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)_17rem]"
          >
            <StorySidebar step={step} />
            {STORY_STEPS.map(({ id }) => (
              <TabsContent
                key={id}
                value={id}
                className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-surface-3"
              >
                <StoryView step={id} />
              </TabsContent>
            ))}
            <StoryRecord step={step} />
          </div>
        </Device>
      </div>
    </Tabs>
  )
}

const PLACES = [
  { label: "Inbox", icon: relateIcons.inbox, steps: ["ask", "answer"] },
  { label: "Deals", icon: relateIcons.deals, steps: ["won"] },
  { label: "Customers", icon: relateIcons.customers, steps: [] },
  { label: "Reports", icon: relateIcons.reports, steps: [] },
]

const CHANNELS = [
  { label: "harbor-and-pine", steps: ["team"] },
  { label: "renewals", steps: [] },
  { label: "support", steps: [] },
]

// A picture of the app's sidebar, so it is hidden from screen readers.
function StorySidebar({ step }: { step: StoryStep }) {
  return (
    <div
      aria-hidden="true"
      className="hidden flex-col gap-(--density-gap-20) bg-surface-1 p-(--density-12) md:flex"
    >
      <span className="flex items-center gap-(--density-8) px-(--density-8) py-(--density-4) font-semibold">
        <RelateMark className="size-5 text-primary-mark" />
        Acme sales
      </span>
      <div className="flex flex-col gap-0.5">
        {PLACES.map(({ label, icon, steps }) => (
          <SidebarRow key={label} icon={icon} isOpen={steps.includes(step)}>
            {label}
          </SidebarRow>
        ))}
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="px-(--density-8) pb-(--density-4) type-sm text-muted-foreground">
          Channels
        </span>
        {CHANNELS.map(({ label, steps }) => (
          <SidebarRow
            key={label}
            icon={relateIcons.channels}
            isOpen={steps.includes(step)}
          >
            {label}
          </SidebarRow>
        ))}
      </div>
    </div>
  )
}

function SidebarRow({
  icon,
  isOpen,
  children,
}: {
  icon: React.ReactNode
  isOpen: boolean
  children: React.ReactNode
}) {
  return (
    <span
      data-open={isOpen || undefined}
      className="flex h-(--density-32) items-center gap-(--density-8) rounded-(--radius-control) px-(--density-8) text-muted-foreground transition-colors duration-move ease-move data-open:bg-active data-open:font-medium data-open:text-foreground [&>svg]:size-(--density-icon-16)"
    >
      {icon}
      <span className="truncate">{children}</span>
    </span>
  )
}

function ViewHeader({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex h-(--density-48) shrink-0 items-center gap-(--density-8) px-(--density-gap-20) font-semibold [&>svg]:size-(--density-icon-16) [&>svg]:text-muted-foreground">
      {icon}
      <span className="truncate">{title}</span>
      {children && <span className="ms-auto">{children}</span>}
    </div>
  )
}

function StoryView({ step }: { step: StoryStep }) {
  if (step === "team") return <TeamView />
  if (step === "won") return <DealView />
  return <ChatView isAnswered={step === "answer"} />
}

function ChatView({ isAnswered }: { isAnswered: boolean }) {
  return (
    <>
      <ViewHeader icon={relateIcons.chat} title="Priya Nair">
        <Badge variant={isAnswered ? "success" : "info"}>
          {isAnswered ? "Answered" : "Just now"}
        </Badge>
      </ViewHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-(--density-gap-16) px-(--density-gap-20) pt-(--density-gap-16)">
        <Message>
          <MessageAvatar>
            <RelateAvatar person="priya" />
          </MessageAvatar>
          <MessageContent>
            <MessageBubbleGroup>
              <MessageBubble variant="muted">
                <MessageBubbleContent>
                  Hi! We open two more stores in March.
                </MessageBubbleContent>
              </MessageBubble>
              <MessageBubble variant="muted">
                <MessageBubbleContent>
                  Can we add 12 people before Monday, and can each store have
                  its own inbox?
                </MessageBubbleContent>
              </MessageBubble>
            </MessageBubbleGroup>
          </MessageContent>
        </Message>
        {isAnswered ? (
          <Message
            align="end"
            className="animate-in duration-sheet ease-enter fade-in-0 slide-in-from-bottom-1"
          >
            <MessageContent>
              <MessageHeader>
                <RelateMark className="size-(--density-icon-14) text-primary-mark" />
                Relate AI, from 2 sources
              </MessageHeader>
              <MessageBubble>
                <MessageBubbleContent>
                  Yes to both. Your plan covers 40 seats and you use 28, so 12
                  more fit today at no cost. An inbox per store comes with
                  Scale, at $18 more a seat.
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
        ) : (
          <Marker>
            <MarkerContent className="motion-shimmer">
              Relate AI is reading the Harbor & Pine record…
            </MarkerContent>
          </Marker>
        )}
        {isAnswered && (
          <div className="mt-auto mb-(--density-gap-20) flex animate-in items-center gap-(--density-12) rounded-(--radius-surface) bg-surface-4 p-(--density-12) shadow-surface-4 duration-sheet ease-enter fade-in-0 slide-in-from-bottom-1 [&>svg]:size-(--density-icon-18) [&>svg]:shrink-0 [&>svg]:text-primary-mark">
            {relateIcons.signal}
            <div className="min-w-0 flex-1">
              <p className="font-medium">Upgrade signal</p>
              <p className="type-sm text-muted-foreground">
                Team to Scale, 40 seats, $8,640 a year
              </p>
            </div>
            <Badge variant="secondary">Sent to #harbor-and-pine</Badge>
          </div>
        )}
      </div>
    </>
  )
}

function TeamView() {
  return (
    <>
      <ViewHeader icon={relateIcons.channels} title="harbor-and-pine">
        <span className="flex -space-x-1.5">
          <RelateAvatar person="maya" size="sm" />
          <RelateAvatar person="daniel" size="sm" />
          <RelateAvatar person="hana" size="sm" />
        </span>
      </ViewHeader>
      <ol className="flex flex-1 flex-col gap-(--density-gap-20) overflow-hidden px-(--density-gap-20) pt-(--density-gap-16)">
        {STORY_CHANNEL.map((message) => (
          <RelateMessage key={message.id} message={message} />
        ))}
      </ol>
    </>
  )
}

const DEAL_EVENTS = [
  { title: "Proposal signed by Priya Nair", when: "16:42", isMain: true },
  { title: "Scale turned on for 40 seats", when: "16:42" },
  { title: "Inboxes created for both new stores", when: "16:43" },
  { title: "Onboarding booked with Hana", when: "3 Mar" },
]

function DealView() {
  return (
    <>
      <ViewHeader icon={relateIcons.deals} title="Scale upgrade">
        <Badge variant="success">
          {relateIcons.check}
          Won
        </Badge>
      </ViewHeader>
      <div className="flex flex-1 flex-col gap-(--density-gap-32) px-(--density-gap-20) pt-(--density-gap-24)">
        <div className="flex flex-col gap-(--density-4)">
          <span className="text-muted-foreground">Deal value, yearly</span>
          <span className="text-[56px] leading-none font-semibold tracking-[-0.045em] tabular-nums">
            $8,640
          </span>
        </div>
        <ol
          aria-label="Stages"
          className="grid grid-cols-4 gap-(--density-6) type-sm font-medium"
        >
          {["Signal", "Proposal", "Review", "Won"].map((stage, index) => (
            <li key={stage} className="flex flex-col gap-(--density-6)">
              <span
                className="zoom-in-x-0 h-1.5 origin-left animate-in rounded-full bg-primary-mark duration-sheet ease-enter fade-in-0"
                style={{
                  animationDelay: `${index * 120}ms`,
                  animationFillMode: "both",
                }}
              />
              {stage}
            </li>
          ))}
        </ol>
        <ol className="flex flex-col gap-(--density-gap-16)">
          {DEAL_EVENTS.map(({ title, when, isMain }) => (
            <li
              key={title}
              className="flex items-center gap-(--density-10) [&>svg]:size-(--density-icon-16) [&>svg]:shrink-0 [&>svg]:text-muted-foreground"
            >
              {relateIcons.check}
              <span className={cn("min-w-0 flex-1", isMain && "font-medium")}>
                {title}
              </span>
              <span className="type-sm text-muted-foreground tabular-nums">
                {when}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}

/** The record beside every view: the same customer, a little further along. */
function StoryRecord({ step }: { step: StoryStep }) {
  const record = STORY_RECORD[step]
  const rows = [
    { id: "plan", label: "Plan", value: record.plan },
    { id: "seats", label: "Seats", value: record.seats },
    { id: "deal", label: "Deal", value: record.deal },
    { id: "owner", label: "Owner", value: PEOPLE.maya.name },
    { id: "renewal", label: "Renews", value: "14 March" },
  ]

  return (
    <aside
      aria-label="Customer record"
      className="hidden flex-col gap-(--density-gap-24) bg-surface-1 p-(--density-gap-20) lg:flex"
    >
      <div className="flex flex-col gap-(--density-12)">
        <span className="flex size-(--density-48) items-center justify-center rounded-(--radius-surface) bg-[oklch(0.42_0.07_165)] text-white">
          <HarborMark className="size-6" />
        </span>
        <div>
          <p className="type-h4 font-semibold">Harbor & Pine</p>
          <p className="text-muted-foreground">Homeware, 14 stores</p>
        </div>
      </div>
      <dl className="flex flex-col gap-(--density-10)">
        {rows.map(({ id, label, value }) => (
          <div
            key={id}
            className="flex items-baseline justify-between gap-(--density-gap-12)"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd
              key={value}
              className={cn(
                "animate-in text-end font-medium duration-sheet ease-enter fade-in-0",
                record.isNew.includes(id) && "text-primary-text"
              )}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex flex-col gap-(--density-4)">
        <p className="type-sm text-muted-foreground">Latest</p>
        <p
          key={record.note}
          className="animate-in font-medium duration-sheet ease-enter fade-in-0"
        >
          {record.note}
        </p>
      </div>
    </aside>
  )
}
