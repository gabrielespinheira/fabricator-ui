import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  BellIcon,
  BoxIcon,
  ChartLineIcon,
  GlobeIcon,
  ImageIcon,
  LockIcon,
  PlugIcon,
  SparklesIcon,
  UsersIcon,
  ZapIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Blueprint, BlueprintGroup } from "@/registry/native/ui/blueprint"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { Input } from "@/registry/native/ui/input"
import { Label } from "@/registry/native/ui/label"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

const TILES = [
  { label: "Globe", icon: GlobeIcon },
  { label: "Package", icon: BoxIcon },
  { label: "Image", icon: ImageIcon },
  { label: "Spark", icon: SparklesIcon },
]

const FEATURES = [
  {
    title: "Realtime sync",
    text: "Every edit lands everywhere.",
    icon: ZapIcon,
  },
  { title: "Roles", text: "Owners, editors and guests.", icon: UsersIcon },
  { title: "Audit log", text: "Who changed what, and when.", icon: LockIcon },
  { title: "Alerts", text: "Hear about it before users do.", icon: BellIcon },
  { title: "Insights", text: "Usage by team and by day.", icon: ChartLineIcon },
  { title: "Integrations", text: "Slack, GitHub and Linear.", icon: PlugIcon },
]

const STATS = [
  { label: "Tasks", value: "128" },
  { label: "Done", value: "86" },
  { label: "Due", value: "Dec 12" },
]

function Replay({
  label = "Replay",
  onPress,
}: {
  label?: string
  onPress: () => void
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="self-start"
      onPress={onPress}
    >
      {label}
    </Button>
  )
}

/** Icon tiles and a form card, played in turn as one group. */
function BlueprintDemo() {
  const [run, setRun] = React.useState(0)
  return (
    <View className="gap-(--density-16) self-stretch">
      <BlueprintGroup key={run} className="gap-(--density-24)">
        <View className="flex-row gap-(--density-12)">
          {TILES.map(({ label, icon: Icon }) => (
            <Blueprint key={label} className="max-w-24 flex-1">
              <View
                role="img"
                aria-label={label}
                className="aspect-square items-center justify-center rounded-2xl bg-muted p-(--density-6)"
              >
                <View className="size-full items-center justify-center rounded-xl bg-background">
                  <Icon size={28} strokeWidth={1.25} />
                </View>
              </View>
            </Blueprint>
          ))}
        </View>
        <Blueprint>
          <Card>
            <CardHeader>
              <CardTitle>Invite your team</CardTitle>
              <CardDescription>
                They get access to every project in this workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="gap-(--density-8)">
              <Label>Email</Label>
              <Input
                accessibilityLabel="Email"
                inputMode="email"
                autoCapitalize="none"
                placeholder="name@company.com"
              />
            </CardContent>
            <CardFooter className="justify-end gap-(--density-8)">
              <Button variant="ghost">Cancel</Button>
              <Button>Send invite</Button>
            </CardFooter>
          </Card>
        </Blueprint>
      </BlueprintGroup>
      <Replay onPress={() => setRun(run + 1)} />
    </View>
  )
}

/** A feature list: each card starts a beat after the one before. */
function BlueprintGroupDemo() {
  const [run, setRun] = React.useState(0)
  return (
    <View className="gap-(--density-16) self-stretch">
      <BlueprintGroup key={run} className="gap-(--density-12)">
        {FEATURES.map(({ title, text, icon: Icon }) => (
          <Blueprint key={title}>
            <View className="flex-row gap-(--density-12) rounded-xl border border-border bg-card p-(--density-16)">
              <View className="size-9 items-center justify-center rounded-lg bg-muted">
                <Icon size={16} />
              </View>
              <View className="flex-1 gap-(--density-4)">
                <Text className="text-sm font-medium text-card-foreground">
                  {title}
                </Text>
                <Text className="text-sm text-muted-foreground">{text}</Text>
              </View>
            </View>
          </Blueprint>
        ))}
      </BlueprintGroup>
      <Replay onPress={() => setRun(run + 1)} />
    </View>
  )
}

/** Holds the finished sketch, scanning, until a three-second load lands. */
function BlueprintLoadingDemo() {
  const [run, setRun] = React.useState(0)
  const [isLoading, setIsLoading] = React.useState(true)

  // Stands in for a request that takes a few seconds.
  React.useEffect(() => {
    const timeout = setTimeout(() => setIsLoading(false), 3000)
    return () => clearTimeout(timeout)
  }, [run])

  return (
    <View className="gap-(--density-16) self-stretch">
      <Blueprint key={run} loading={isLoading}>
        <Card>
          <CardHeader>
            {isLoading ? (
              <>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-48" />
              </>
            ) : (
              <>
                <CardTitle>Q4 launch</CardTitle>
                <CardDescription>
                  Website, docs and the new CLI.
                </CardDescription>
              </>
            )}
          </CardHeader>
          <CardContent className="flex-row gap-(--density-12)">
            {STATS.map(({ label, value }) =>
              isLoading ? (
                <Skeleton key={label} className="h-14 flex-1" />
              ) : (
                <View
                  key={label}
                  className="flex-1 gap-(--density-4) rounded-lg bg-muted p-(--density-12)"
                >
                  <Text className="text-xs text-muted-foreground">{label}</Text>
                  <Text className="text-sm font-medium">{value}</Text>
                </View>
              )
            )}
          </CardContent>
        </Card>
      </Blueprint>
      <Replay
        label="Load again"
        onPress={() => {
          setIsLoading(true)
          setRun(run + 1)
        }}
      />
    </View>
  )
}

function BlueprintExample() {
  return (
    <ExampleWrapper>
      <Example title="Demo">
        <BlueprintDemo />
      </Example>
      <Example title="Group">
        <BlueprintGroupDemo />
      </Example>
      <Example title="Loading">
        <BlueprintLoadingDemo />
      </Example>
    </ExampleWrapper>
  )
}

export { BlueprintExample }
