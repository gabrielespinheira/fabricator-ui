import { useWindowDimensions, View } from "react-native"

import {
  ONBOARDING_COLUMNS,
  ONBOARDING_RECORDS,
  ONBOARDING_SOURCE_MARKS,
  ONBOARDING_TREND,
  type OnboardingPerson,
  type OnboardingRecord,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  getConnectedRecords,
  type OnboardingLayout,
  type OnboardingUse,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { OnboardingAvatar } from "@/registry/native/blocks/onboarding-01/components/onboarding-avatar"
import { OnboardingArrival } from "@/registry/native/blocks/onboarding-01/components/onboarding-motion"
import { Badge } from "@/registry/native/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { LineChart } from "@/registry/native/ui/line-chart"
import { Text } from "@/registry/native/ui/text"

const trendConfig = { revenue: { label: "Revenue" } }

/** The website's `xl:` breakpoint, where the numbers take a fourth column. */
const EXTRA_WIDE = 1280

type ViewProps = {
  columns: string[]
  records: OnboardingRecord[]
  getPerson: (record: OnboardingRecord) => OnboardingPerson | undefined
}

function SourceMark({ source }: { source?: string }) {
  const Mark = source ? ONBOARDING_SOURCE_MARKS[source] : undefined
  if (!Mark) return null
  return (
    <View className="shrink-0">
      <Mark size={14} color="brand" />
    </View>
  )
}

/** Work belongs to people as they are invited. */
function RecordPerson({ person }: { person: OnboardingPerson | undefined }) {
  return (
    <View className="size-(--density-24) shrink-0">
      {person ? (
        <OnboardingArrival key={person.email}>
          <OnboardingAvatar person={person} />
        </OnboardingArrival>
      ) : null}
    </View>
  )
}

function RecordTag({ tag }: { tag: string }) {
  return (
    <Badge variant="secondary" className="shrink-0 self-center">
      {tag}
    </Badge>
  )
}

function BoardView({ columns, records, getPerson }: ViewProps) {
  return (
    <View className="flex-1 flex-row gap-(--density-16)">
      {columns.map((column, index) => {
        const own = records.filter((record) => record.column === index)
        return (
          <View key={column} className="min-w-52 flex-1 gap-(--density-8)">
            <View className="flex-row items-center gap-(--density-6)">
              <Text weight="medium">{column}</Text>
              <Text weight="medium" tone="muted" tabular>
                {own.length}
              </Text>
            </View>
            {own.map((record) => (
              <OnboardingArrival key={record.id}>
                <Card size="sm">
                  <CardContent className="gap-(--density-10)">
                    <Text>{record.title}</Text>
                    <View className="h-(--density-24) flex-row items-center gap-(--density-8)">
                      <SourceMark source={record.source} />
                      <RecordTag tag={record.tag} />
                      <Text
                        tone="muted"
                        tabular
                        numberOfLines={1}
                        className="shrink"
                      >
                        {record.detail}
                      </Text>
                      <View className="ms-auto">
                        <RecordPerson person={getPerson(record)} />
                      </View>
                    </View>
                  </CardContent>
                </Card>
              </OnboardingArrival>
            ))}
          </View>
        )
      })}
    </View>
  )
}

function ListView({ columns, records, getPerson }: ViewProps) {
  return (
    <View className="gap-(--density-gap-20)">
      {columns.map((column, index) => (
        <View key={column} className="gap-(--density-4)">
          <Text weight="medium">{column}</Text>
          {records
            .filter((record) => record.column === index)
            .map((record) => (
              <OnboardingArrival
                key={record.id}
                className="h-(--density-36) flex-row items-center gap-(--density-10)"
              >
                <SourceMark source={record.source} />
                <Text numberOfLines={1} className="shrink">
                  {record.title}
                </Text>
                <RecordTag tag={record.tag} />
                <Text tone="muted" tabular className="ms-auto shrink-0">
                  {record.detail}
                </Text>
                <RecordPerson person={getPerson(record)} />
              </OnboardingArrival>
            ))}
        </View>
      ))}
    </View>
  )
}

function ChartsView({ records }: Pick<ViewProps, "records">) {
  const { width } = useWindowDimensions()
  const perRow = width >= EXTRA_WIDE ? 4 : 3
  const shown = records.slice(0, 8)
  const rows = Array.from(
    { length: Math.ceil(shown.length / perRow) },
    (_, index) => shown.slice(index * perRow, (index + 1) * perRow)
  )
  return (
    <View className="min-h-0 flex-1 gap-(--density-16)">
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} className="flex-row gap-(--density-16)">
          {Array.from({ length: perRow }, (_, index) => row[index]).map(
            (record, index) => (
              // An empty place keeps the last row in the others' columns.
              <View key={record?.id ?? index} className="min-w-36 flex-1">
                {record ? <NumberCard record={record} /> : null}
              </View>
            )
          )}
        </View>
      ))}
      <OnboardingArrival className="max-h-112 min-h-64 flex-1">
        <Card className="flex-1">
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>Weekly</CardDescription>
          </CardHeader>
          <CardContent className="min-h-0 flex-1">
            <LineChart
              className="min-h-0 flex-1"
              data={ONBOARDING_TREND}
              index="week"
              config={trendConfig}
              label="Weekly revenue"
              formatValue={(value) => `$${Math.round(value / 1000)}K`}
            />
          </CardContent>
        </Card>
      </OnboardingArrival>
    </View>
  )
}

function NumberCard({ record }: { record: OnboardingRecord }) {
  return (
    <OnboardingArrival>
      <Card size="sm">
        <CardContent className="gap-(--density-4)">
          <View className="flex-row items-center gap-(--density-6)">
            <SourceMark source={record.source} />
            <Text tone="muted" numberOfLines={1} className="shrink">
              {record.title}
            </Text>
          </View>
          <Text variant="h3" tabular>
            {record.detail}
          </Text>
        </CardContent>
      </Card>
    </OnboardingArrival>
  )
}

/** The page's body in the preview: what the answers made. */
export function OnboardingPreviewView({
  use,
  view,
  sources,
  people,
}: {
  use: OnboardingUse
  view: OnboardingLayout
  sources: string[]
  people: OnboardingPerson[]
}) {
  const records = getConnectedRecords(ONBOARDING_RECORDS[use], sources)
  if (view === "charts") return <ChartsView records={records} />
  const props = {
    columns: ONBOARDING_COLUMNS[use],
    records,
    getPerson: ({ person }: OnboardingRecord) => people[person],
  }
  return view === "board" ? <BoardView {...props} /> : <ListView {...props} />
}
