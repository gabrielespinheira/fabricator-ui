import * as React from "react"
import { cn } from "cn"
import { Pressable, ScrollView, View } from "react-native"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { useSaasDecisions } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas-decisions"
import { APP_LABELS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  getFilePreview,
  NIGHT,
  NIGHT_ANSWERED,
  NIGHT_HANDED,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-home-data"
import {
  getNextStep,
  getNorthwind,
  getRenewalSteps,
  getTicketStatus,
  getWaitingCases,
  ME,
  NORTHWIND,
  type SaasApp,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { VIDEOS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"
import { type ChartConfig } from "@/registry/bases/__base__/lib/chart-model"
import {
  SaasPicture,
  SaasVideoThumbnail,
} from "@/registry/native/blocks/saas-01/components/saas-art"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
  SaasWaitingText,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasIcon,
  SaasList,
  SaasRow,
  SaasStatusLabel,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import { reaches } from "@/registry/native/hooks/use-content-width"
import { BarChart } from "@/registry/native/ui/bar-chart"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/native/ui/card"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

type CardProps = {
  isLoading: boolean
  /** Beside another card, it takes the taller one's height. */
  isFilling: boolean
}

/** Decisions people wait for, each one settled here without leaving Home. */
export function SaasHomeDecisions({ isLoading, isFilling }: CardProps) {
  const { state, open } = useSaas()
  const decisions = useSaasDecisions(notifySaas)
  const left = decisions.filter(({ done }) => !done).length
  const waiting = getWaitingCases(state).length

  return (
    <Card className={cn(isFilling && "flex-1")}>
      <CardHeader>
        <CardTitle>Waiting for you</CardTitle>
        {isLoading ? (
          <SaasWaitingText>3 people need an answer</SaasWaitingText>
        ) : (
          <CardDescription>
            {left === 0
              ? "Everyone has an answer"
              : left === 1
                ? "1 person needs an answer"
                : `${left} people need an answer`}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="px-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows count={4} rowClassName="h-14" />
        ) : (
          <View role="list" className="gap-px">
            {decisions.map((decision) => (
              <DecisionRow
                key={decision.id}
                media={<PersonAvatar id={decision.person} />}
                title={decision.title}
                text={decision.text}
                onOpen={() => open(decision.app, decision.recordId)}
              >
                {decision.done ? (
                  <SaasStatusLabel
                    status={{ tone: "done", label: decision.done }}
                  />
                ) : (
                  <Button
                    size="sm"
                    variant={decision.id === "fix" ? "default" : "outline"}
                    accessibilityHint={decision.title}
                    onPress={decision.decide}
                  >
                    {decision.action}
                  </Button>
                )}
              </DecisionRow>
            ))}
            <DecisionRow
              media={
                <TextStyle className="text-muted-foreground">
                  <View className="size-(--density-32) items-center justify-center rounded-full bg-muted">
                    {APP_ICONS.support}
                  </View>
                </TextStyle>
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
          </View>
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
  children?: React.ReactNode
}) {
  return (
    <View className="min-h-14 flex-row items-center">
      {/* The button covers its row, so the whole row opens the record. */}
      <Pressable
        role="button"
        accessibilityLabel={`${title}. ${text}`}
        onPress={onOpen}
        className="absolute inset-0 rounded-(--radius-control) active:bg-hover"
      />
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="min-w-0 flex-1 flex-row items-center gap-(--density-gap-12) px-(--density-8)"
      >
        {media}
        <View className="min-w-0 flex-1">
          <Text weight="medium" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {text}
          </Text>
        </View>
      </View>
      {children ? (
        <View className="shrink-0 pe-(--density-8)">{children}</View>
      ) : null}
    </View>
  )
}

/** One deal and the five apps it depends on, in the order to settle them. */
export function SaasHomeRenewal({ isLoading, isFilling }: CardProps) {
  const { state, open } = useSaas()
  const northwind = getNorthwind(state)
  const steps = getRenewalSteps(state)
  const next = getNextStep(state)

  return (
    <Card className={cn(isFilling && "flex-1")}>
      <CardHeader>
        <CardTitle>Northwind renews today</CardTitle>
        {isLoading ? (
          <SaasWaitingText>$84,000 a year</SaasWaitingText>
        ) : (
          <CardDescription>
            ${northwind.value.toLocaleString("en-US")} a year
          </CardDescription>
        )}
        <CardAction>
          {isLoading ? null : <SaasStatusLabel status={northwind.health} />}
        </CardAction>
      </CardHeader>
      <CardContent className="px-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows count={5} rowClassName="h-11" />
        ) : (
          <View role="list" className="gap-px">
            {steps.map((step, index) => {
              const isNext = step.app === next
              return (
                <Pressable
                  key={step.app}
                  role="button"
                  accessibilityLabel={`${step.title}, ${step.status.label}`}
                  accessibilityState={{ selected: isNext }}
                  onPress={() => open(step.app, step.recordId)}
                  className="h-11 flex-row items-center gap-(--density-gap-12) rounded-(--radius-control) px-(--density-8) active:bg-hover"
                >
                  <View className="self-stretch">
                    <View className="flex-1" />
                    <TextStyle
                      className={
                        isNext ? "text-background" : "text-muted-foreground"
                      }
                    >
                      <View
                        className={cn(
                          "size-(--density-28) items-center justify-center rounded-full",
                          isNext ? "bg-foreground" : "bg-muted"
                        )}
                      >
                        <SaasIcon size={14}>{APP_ICONS[step.app]}</SaasIcon>
                      </View>
                    </TextStyle>
                    <View className="flex-1" />
                    {/* The line to the next step, over the gap between them. */}
                    {index < steps.length - 1 ? (
                      <View className="absolute inset-x-0 top-full -mt-2 h-[17px] items-center">
                        <View className="w-px flex-1 bg-border" />
                      </View>
                    ) : null}
                  </View>
                  <Text
                    weight="medium"
                    numberOfLines={1}
                    className="min-w-0 flex-1"
                  >
                    {step.title}
                  </Text>
                  <SaasStatusLabel status={step.status} className="shrink-0" />
                </Pressable>
              )
            })}
          </View>
        )}
      </CardContent>
    </Card>
  )
}

const CODE_TEXT =
  "font-mono text-(length:--type-code-size) leading-(--type-code-leading)"

type Tile = {
  app: SaasApp
  recordId: string
  title: string
  detail: string
  preview: React.ReactNode
}

/** The last things you had open, each drawn from what is in it. */
export function SaasHomeRecent({
  isLoading,
  width,
}: {
  isLoading: boolean
  /** Of the page: the tiles are in a row that scrolls, in twos or in fours. */
  width: number
}) {
  const { state, open } = useSaas()
  const doc = state.docs.find(({ id }) => id === NORTHWIND.doc)
  const file = state.files.find(({ path }) => path === NORTHWIND.file)
  const picture = state.assets.find(({ id }) => id === "hero")
  const video = VIDEOS[0]
  const { lines, added } = React.useMemo(() => getFilePreview(file), [file])

  const records: (Tile | undefined)[] = [
    doc && {
      app: "docs",
      recordId: doc.id,
      title: doc.title,
      detail: `edited ${doc.edited}`,
      preview: (
        <View className="size-full gap-(--density-4) bg-surface-3 px-(--density-16) pt-(--density-16)">
          <Text variant="h2" className="leading-none">
            {doc.icon}
          </Text>
          <Text weight="semibold" className="pt-(--density-4)">
            {doc.title}
          </Text>
          <Text variant="sm" tone="muted">
            Sofia signs for Northwind. The call is today at 2:00 PM in Atlas.
          </Text>
        </View>
      ),
    },
    file && {
      app: "files",
      recordId: file.path,
      title: "export.ts",
      detail: state.isMerged ? "merged" : `${added} lines added`,
      preview: (
        <View className="size-full bg-surface-3 pt-(--density-12)">
          {lines.map(({ kind, content }, index) => (
            <View
              key={index}
              className={cn(
                "px-(--density-12)",
                kind === "added" && "bg-success/10",
                kind === "removed" && "bg-destructive/10"
              )}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="clip"
                className={cn(
                  CODE_TEXT,
                  kind === "added" && "text-success-text",
                  kind === "removed" && "text-destructive-text"
                )}
              >
                {content}
              </Text>
            </View>
          ))}
        </View>
      ),
    },
    video && {
      app: "videos",
      recordId: video.id,
      title: video.title,
      detail: video.views,
      preview: (
        <SaasVideoThumbnail
          video={video}
          className="aspect-auto size-full rounded-none"
        />
      ),
    },
    picture && {
      app: "assets",
      recordId: picture.id,
      title: picture.name,
      detail: `${PEOPLE[picture.owner].name.split(" ")[0]}, ${picture.changed}`,
      preview: <SaasPicture src={picture.image} className="size-full" />,
    },
  ]
  const tiles = records.filter((record) => record !== undefined)

  const columns = reaches(width, "4xl") ? 4 : reaches(width, "2xl") ? 2 : 0
  const renderTile = (tile: Tile) =>
    isLoading ? (
      <SaasWaiting className="gap-(--density-8)">
        <Skeleton className="aspect-[16/10] rounded-(--radius-card)" />
        <Skeleton className="h-(--density-40) w-3/5" />
      </SaasWaiting>
    ) : (
      <RecentTile {...tile} onPress={() => open(tile.app, tile.recordId)} />
    )

  return (
    <View>
      <Text variant="h4" className="pb-(--density-gap-12)">
        Pick up where you left off
      </Text>
      {columns > 0 ? (
        <View className="-mx-(--density-8) flex-row flex-wrap gap-y-(--density-gap-16)">
          {tiles.map((tile) => (
            <View
              key={tile.app}
              style={{ width: `${100 / columns}%` }}
              className="px-(--density-8)"
            >
              {renderTile(tile)}
            </View>
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-(--density-16)"
          contentContainerClassName="gap-(--density-gap-16) px-(--density-16) pb-(--density-4)"
        >
          {tiles.map((tile) => (
            <View key={tile.app} className="w-60">
              {renderTile(tile)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  )
}

function RecentTile({
  app,
  title,
  detail,
  preview,
  onPress,
}: Tile & { onPress: () => void }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${title}. ${APP_LABELS[app]}, ${detail}`}
      onPress={onPress}
      className="gap-(--density-8) active:opacity-80"
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="aspect-[16/10] rounded-(--radius-card) bg-surface-3 shadow-surface-2"
      >
        <View className="flex-1 overflow-hidden rounded-(--radius-card)">
          {preview}
        </View>
      </View>
      <View className="min-w-0 flex-row items-center gap-(--density-8)">
        <TextStyle className="text-muted-foreground">
          <SaasIcon size={18}>{APP_ICONS[app]}</SaasIcon>
        </TextStyle>
        <View className="min-w-0 flex-1">
          <Text weight="medium" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {APP_LABELS[app]}, {detail}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

const NIGHT_SERIES: ChartConfig = {
  assist: { label: "Answered by Assist", color: "chart-series-7" },
  handed: { label: "Left for the team", color: "chart-series-2" },
}

/** What Assist did while nobody was here. */
export function SaasHomeNight({ isLoading, isFilling }: CardProps) {
  const { open } = useSaas()

  return (
    <Card className={cn(isFilling && "flex-1")}>
      <CardHeader>
        <View className="flex-row items-center gap-(--density-6)">
          <SaasIcon size={18}>{saasIcons.sparkles}</SaasIcon>
          <CardTitle>While you slept</CardTitle>
        </View>
        <CardAction className="-me-(--density-16)">
          <Button variant="ghost" size="sm" onPress={() => open("support")}>
            Open support
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex-1 gap-(--density-gap-16)">
        <CardValue>
          {isLoading ? (
            <SaasWaitingText variant="h1">
              {String(NIGHT_ANSWERED)}
            </SaasWaitingText>
          ) : (
            NIGHT_ANSWERED
          )}
          {isLoading ? (
            <SaasWaitingText>cases answered by Assist</SaasWaitingText>
          ) : (
            <CardValueCaption>
              cases answered by Assist, {NIGHT_HANDED} left for the team
            </CardValueCaption>
          )}
        </CardValue>
        <BarChart
          minimal
          stack="stacked"
          data={isLoading ? [] : NIGHT}
          loading={isLoading}
          index="hour"
          config={NIGHT_SERIES}
          label="Cases through the night, by who answered"
          className={isFilling ? "min-h-48 flex-1" : "h-48"}
        />
      </CardContent>
    </Card>
  )
}

const OPEN_STATUSES = ["review", "progress"]

/** The ticket each teammate is on, read from the board. */
export function SaasHomeTeam({ isLoading, isFilling }: CardProps) {
  const { state, open } = useSaas()
  const rows = TEAM.filter((id) => id !== ME).flatMap((person) => {
    const ticket = state.tickets.find(
      ({ assignee, status }) =>
        assignee === person && OPEN_STATUSES.includes(status)
    )
    return ticket ? [{ person, ticket }] : []
  })

  return (
    <Card className={cn(isFilling && "flex-1")}>
      <CardHeader>
        <CardTitle>What the team is on</CardTitle>
        <CardAction className="-me-(--density-16)">
          <Button variant="ghost" size="sm" onPress={() => open("board")}>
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
                id={person}
                media={<PersonAvatar id={person} />}
                title={ticket.title}
                description={PEOPLE[person].name}
                end={<SaasStatusLabel status={getTicketStatus(ticket)} />}
                onPress={() => open("board", ticket.id)}
              />
            ))}
          </SaasList>
        )}
      </CardContent>
    </Card>
  )
}
