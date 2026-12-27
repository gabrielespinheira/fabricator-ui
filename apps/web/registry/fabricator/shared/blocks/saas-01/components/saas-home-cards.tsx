"use client"

import * as React from "react"
import { cn } from "cn"

import {
  SaasPicture,
  SaasVideoThumbnail,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-art"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
  SaasWaitingText,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasList,
  SaasRow,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  NIGHT,
  NIGHT_ANSWERED,
  NIGHT_HANDED,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-home-data"
import {
  completeTask,
  getDiffLines,
  getNextStep,
  getNorthwind,
  getRenewalSteps,
  getTicketStatus,
  getWaitingCases,
  ME,
  NORTHWIND,
  type PersonId,
  type SaasApp,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { VIDEOS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"
import { BarChart } from "@/registry/bases/__base__/ui/bar-chart"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/bases/__base__/ui/card"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

type CardProps = { isLoading: boolean; className?: string }

type Decision = {
  id: string
  person: PersonId
  app: SaasApp
  recordId: string
  title: string
  text: string
  /** What is left to press, or what became of it. */
  action: string
  done?: string
  decide: () => void
}

function useDecisions(): Decision[] {
  const { state, dispatch, open } = useSaas()
  const linkedDoc = state.docs.find(({ id }) => id === NORTHWIND.doc)
  const question = linkedDoc?.comments[0]
  const mail = state.mails.find(({ id }) => id === NORTHWIND.mail)

  return [
    {
      id: "fix",
      person: "daniel",
      app: "files",
      recordId: NORTHWIND.file,
      title: "Merge the export fix",
      text: "Daniel: The fix is up. Can you look?",
      action: "Merge",
      done: state.isMerged ? "Merged" : undefined,
      decide: () => {
        dispatch({ type: "merge" })
        notifySaas("Merged. Fix shipped updated 6 other apps", {
          label: "See Support",
          onClick: () => open("support", NORTHWIND.case),
        })
      },
    },
    {
      id: "discount",
      person: "maya",
      app: "docs",
      recordId: NORTHWIND.doc,
      title: "Agree the discount limit",
      text: "Maya: Is 10% our limit here?",
      action: "Yes, 10%",
      done: question ? undefined : "Agreed",
      decide: () => {
        if (!linkedDoc || !question) return
        dispatch({
          type: "comment-resolve",
          id: linkedDoc.id,
          commentId: question.id,
        })
        dispatch({
          type: "doc",
          id: linkedDoc.id,
          patch: {
            markdown: completeTask(
              linkedDoc.markdown,
              "Agree the discount limit"
            ),
          },
        })
        notifySaas("Maya knows 10% is the limit, and the brief is updated")
      },
    },
    {
      id: "price",
      person: "sofia",
      app: "mail",
      recordId: NORTHWIND.mail,
      title: "Confirm Northwind’s price",
      text: "Sofia: Does it stay at $84,000?",
      action: "Confirm",
      done: mail?.replies.length ? "Answered" : undefined,
      decide: () => {
        dispatch({
          type: "mail-reply",
          id: NORTHWIND.mail,
          text: "Hi Sofia, yes, the price stays at $84,000 for 2027. Talk at 2.",
        })
        dispatch({ type: "mail-read", id: NORTHWIND.mail })
        notifySaas("Sofia has your answer", {
          label: "See the reply",
          onClick: () => open("mail", NORTHWIND.mail),
        })
      },
    },
  ]
}

/** Decisions people wait for, each one settled here without leaving Home. */
export function SaasHomeDecisions({ isLoading, className }: CardProps) {
  const { state, open } = useSaas()
  const decisions = useDecisions()
  const left = decisions.filter(({ done }) => !done).length
  const waiting = getWaitingCases(state).length

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>Waiting for you</h2>
        </CardTitle>
        <CardDescription>
          {isLoading ? (
            <SaasWaitingText>3 people need an answer</SaasWaitingText>
          ) : left === 0 ? (
            "Everyone has an answer"
          ) : left === 1 ? (
            "1 person needs an answer"
          ) : (
            `${left} people need an answer`
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows count={4} rowClassName="h-14" />
        ) : (
          <ul className="flex flex-col gap-px">
            {decisions.map((decision) => (
              <DecisionRow
                key={decision.id}
                media={<PersonAvatar id={decision.person} />}
                title={decision.title}
                text={decision.text}
                onOpen={() => open(decision.app, decision.recordId)}
              >
                {(focusRow) =>
                  decision.done ? (
                    <SaasStatusLabel
                      status={{ tone: "done", label: decision.done }}
                    />
                  ) : (
                    <Button
                      size="sm"
                      variant={decision.id === "fix" ? "default" : "outline"}
                      onClick={() => {
                        // The button leaves with the answer; its row stays.
                        focusRow()
                        decision.decide()
                      }}
                    >
                      {decision.action}
                    </Button>
                  )
                }
              </DecisionRow>
            ))}
            <DecisionRow
              media={
                <span className="grid size-(--density-32) place-items-center rounded-full bg-muted text-muted-foreground [&_svg]:size-(--density-icon-16)">
                  {APP_ICONS.support}
                </span>
              }
              title="Support queue"
              text={
                waiting === 0
                  ? "Every case has an answer"
                  : waiting === 1
                    ? "1 case needs a person"
                    : `${waiting} cases need a person`
              }
              onOpen={() => open("support")}
            />
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function DecisionRow({
  media,
  title,
  text,
  onOpen,
  children,
}: {
  media: React.ReactNode
  title: string
  text: string
  onOpen: () => void
  children?: (focusRow: () => void) => React.ReactNode
}) {
  const ref = React.useRef<HTMLButtonElement>(null)

  return (
    <li className="relative flex min-h-14 items-center gap-(--density-gap-12) rounded-(--radius-control) px-(--density-8) transition-colors duration-feedback hover:bg-hover">
      {media}
      <div className="min-w-0 flex-1">
        {/* The button covers its row, so the whole row opens the record. */}
        <button
          ref={ref}
          type="button"
          onClick={onOpen}
          className="block max-w-full truncate text-start font-medium outline-none after:absolute after:inset-0 after:rounded-(--radius-control) focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {title}
        </button>
        <p className="truncate text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
          {text}
        </p>
      </div>
      <div className="relative shrink-0">
        {children?.(() => ref.current?.focus())}
      </div>
    </li>
  )
}

/** One deal and the five apps it depends on, in the order to settle them. */
export function SaasHomeRenewal({ isLoading, className }: CardProps) {
  const { state, open } = useSaas()
  const northwind = getNorthwind(state)
  const steps = getRenewalSteps(state)
  const next = getNextStep(state)

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>Northwind renews today</h2>
        </CardTitle>
        <CardDescription>
          {isLoading ? (
            <SaasWaitingText>$84,000 a year</SaasWaitingText>
          ) : (
            `$${northwind.value.toLocaleString("en-US")} a year`
          )}
        </CardDescription>
        <CardAction>
          {!isLoading && <SaasStatusLabel status={northwind.health} />}
        </CardAction>
      </CardHeader>
      <CardContent className="px-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows count={5} rowClassName="h-11" />
        ) : (
          <ol className="flex flex-col gap-px">
            {steps.map((step, index) => (
              <li key={step.app} className="relative">
                {index < steps.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute start-[calc(var(--density-8)+var(--density-28)/2)] top-[calc(50%+var(--density-28)/2)] h-[calc(2.75rem-var(--density-28)+1px)] w-px bg-border"
                  />
                )}
                <button
                  type="button"
                  aria-current={step.app === next ? "step" : undefined}
                  onClick={() => open(step.app, step.recordId)}
                  className="group/step flex h-11 w-full items-center gap-(--density-gap-12) rounded-(--radius-control) px-(--density-8) text-start transition-colors duration-feedback outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-(--density-28) shrink-0 place-items-center rounded-full bg-muted text-muted-foreground group-aria-[current=step]/step:bg-foreground group-aria-[current=step]/step:text-background [&_svg]:size-(--density-icon-14)">
                    {APP_ICONS[step.app]}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {step.title}
                  </span>
                  <SaasStatusLabel status={step.status} className="shrink-0" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

/** The last things you had open, each drawn from what is in it. */
export function SaasHomeRecent({ isLoading }: { isLoading: boolean }) {
  const { state, open } = useSaas()
  const doc = state.docs.find(({ id }) => id === NORTHWIND.doc)
  const file = state.files.find(({ path }) => path === NORTHWIND.file)
  const picture = state.assets.find(({ id }) => id === "hero")
  const video = VIDEOS[0]

  // Once the fix is merged nothing differs, so the file itself shows.
  const { lines, added } = React.useMemo(() => {
    if (!file) return { lines: [], added: 0 }
    const all = getDiffLines(file.main ?? "", file.saved)
    const changed = all.filter(({ kind }) => kind !== "context")
    return {
      added: changed.filter(({ kind }) => kind === "added").length,
      lines: (changed.length ? changed : all)
        .filter(({ content }) => content.trim() !== "")
        .slice(0, 6),
    }
  }, [file])

  const tiles = [
    doc && {
      app: "docs" as const,
      recordId: doc.id,
      title: doc.title,
      detail: `edited ${doc.edited}`,
      preview: (
        <span className="flex size-full flex-col gap-(--density-4) bg-surface-3 px-(--density-16) pt-(--density-16) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
          <span className="text-(length:--type-h2-size) leading-none">
            {doc.icon}
          </span>
          <span className="pt-(--density-4) text-(length:--type-base-size) leading-(--type-base-leading) font-semibold text-foreground">
            {doc.title}
          </span>
          Sofia signs for Northwind. The call is today at 2:00 PM in Atlas.
        </span>
      ),
    },
    file && {
      app: "files" as const,
      recordId: file.path,
      title: "export.ts",
      detail: state.isMerged ? "merged" : `${added} lines added`,
      preview: (
        <span className="flex size-full flex-col bg-surface-3 pt-(--density-12) font-mono text-(length:--type-xs-size) leading-(--type-base-leading) whitespace-pre">
          {lines.map(({ kind, content }, index) => (
            <span
              key={index}
              className={cn(
                "px-(--density-12)",
                kind === "added" && "bg-success/10 text-success-text",
                kind === "removed" && "bg-destructive/10 text-destructive-text"
              )}
            >
              {content}
            </span>
          ))}
        </span>
      ),
    },
    video && {
      app: "videos" as const,
      recordId: video.id,
      title: video.title,
      detail: video.views,
      preview: (
        <SaasVideoThumbnail
          video={video}
          className="aspect-auto size-full rounded-none outline-none"
        />
      ),
    },
    picture && {
      app: "assets" as const,
      recordId: picture.id,
      title: picture.name,
      detail: `${PEOPLE[picture.owner].name.split(" ")[0]}, ${picture.changed}`,
      preview: <SaasPicture src={picture.image} className="size-full" />,
    },
  ].filter((tile) => tile !== undefined)

  return (
    <section aria-labelledby="saas-recent">
      <h2
        id="saas-recent"
        className="pb-(--density-gap-12) font-heading text-(length:--type-h4-size) leading-(--type-h4-leading) font-semibold tracking-(--type-h4-tracking)"
      >
        Pick up where you left off
      </h2>
      <ul className="-mx-(--density-16) flex snap-x scroll-px-(--density-16) scrollbar-none gap-(--density-gap-16) overflow-x-auto px-(--density-16) pb-(--density-4) @2xl:mx-0 @2xl:grid @2xl:grid-cols-2 @2xl:overflow-visible @2xl:px-0 @4xl:grid-cols-4">
        {tiles.map(({ app, recordId, title, detail, preview }) => (
          <li key={app} className="w-60 shrink-0 snap-start @2xl:w-auto">
            {isLoading ? (
              <SaasWaiting className="flex flex-col gap-(--density-8)">
                <Skeleton className="aspect-16/10 rounded-(--radius-card)" />
                <Skeleton className="h-(--density-40) w-3/5" />
              </SaasWaiting>
            ) : (
              <button
                type="button"
                onClick={() => open(app, recordId)}
                className="group/tile flex w-full flex-col gap-(--density-8) rounded-(--radius-card) text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                <span
                  aria-hidden
                  className="block aspect-16/10 w-full overflow-hidden rounded-(--radius-card) shadow-surface-2 transition-shadow duration-feedback group-hover/tile:shadow-surface-4"
                >
                  {preview}
                </span>
                <span className="flex w-full min-w-0 items-center gap-(--density-8) [&_svg]:size-(--density-icon-18) [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
                  {APP_ICONS[app]}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{title}</span>
                    <span className="block truncate text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
                      {APP_LABELS[app]}, {detail}
                    </span>
                  </span>
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

const NIGHT_SERIES = {
  assist: { label: "Answered by Assist", color: "chart-series-7" },
  handed: { label: "Left for the team", color: "chart-series-2" },
} as const

/** What Assist did while nobody was here. */
export function SaasHomeNight({ isLoading, className }: CardProps) {
  const { open } = useSaas()

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-(--density-6) [&_svg]:size-(--density-icon-18)">
          {saasIcons.sparkles}
          <h2>While you slept</h2>
        </CardTitle>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            className="-me-3 whitespace-nowrap"
            onClick={() => open("support")}
          >
            Open support
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-(--density-gap-16)">
        {isLoading ? (
          <CardValue>
            <SaasWaitingText>{String(NIGHT_ANSWERED)}</SaasWaitingText>
            <CardValueCaption>
              <SaasWaitingText>
                cases answered by Assist, 0 left for the team
              </SaasWaitingText>
            </CardValueCaption>
          </CardValue>
        ) : (
          <CardValue>
            {NIGHT_ANSWERED}
            <CardValueCaption>
              cases answered by Assist, {NIGHT_HANDED} left for the team
            </CardValueCaption>
          </CardValue>
        )}
        <BarChart
          minimal
          stack="stacked"
          data={isLoading ? [] : NIGHT}
          loading={isLoading}
          index="hour"
          config={NIGHT_SERIES}
          label="Cases through the night, by who answered"
          className="h-48 w-full @2xl:h-auto @2xl:min-h-48 @2xl:flex-1"
        />
      </CardContent>
    </Card>
  )
}

const OPEN_STATUSES = ["review", "progress"]

/** The ticket each teammate is on, read from the board. */
export function SaasHomeTeam({ isLoading, className }: CardProps) {
  const { state, open } = useSaas()
  const rows = TEAM.filter((id) => id !== ME).flatMap((person) => {
    const ticket = state.tickets.find(
      ({ assignee, status }) =>
        assignee === person && OPEN_STATUSES.includes(status)
    )
    return ticket ? [{ person, ticket }] : []
  })

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>What the team is on</h2>
        </CardTitle>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            className="-me-3 whitespace-nowrap"
            onClick={() => open("board")}
          >
            Open board
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="px-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows count={4} />
        ) : (
          <SaasList>
            {rows.map(({ person, ticket }) => (
              <SaasRow
                key={person}
                media={<PersonAvatar id={person} />}
                title={ticket.title}
                description={PEOPLE[person].name}
                end={<SaasStatusLabel status={getTicketStatus(ticket)} />}
                onClick={() => open("board", ticket.id)}
              />
            ))}
          </SaasList>
        )}
      </CardContent>
    </Card>
  )
}
