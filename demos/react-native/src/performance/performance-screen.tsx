import * as React from "react"
import { ScrollView, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { AudioPlayer } from "@/registry/native/ui/audio-player"
import { Button } from "@/registry/native/ui/button"
import { Editor, EditorContent } from "@/registry/native/ui/editor"
import { FileTree } from "@/registry/native/ui/file-tree"
import { Kanban } from "@/registry/native/ui/kanban"
import { Slider } from "@/registry/native/ui/slider"
import { Text } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

import { summarizeFrameSamples } from "./frame-samples"

const SAMPLE_MS = 5_000
const buttonIds = Array.from({ length: 200 }, (_, index) => index + 1)
const columns = [
  { id: "planned", name: "Planned" },
  { id: "active", name: "Active" },
]
const cards = Array.from({ length: 1_000 }, (_, index) => ({
  id: `card-${index + 1}`,
  title: `Card ${index + 1}`,
  columnId: columns[index % columns.length].id,
}))
const files = Array.from({ length: 1_000 }, (_, index) => ({
  id: `file-${index + 1}`,
  name: `File ${index + 1}.tsx`,
}))
const manuscript = Array.from(
  { length: 2000 },
  (_, index) => "Paragraph " + (index + 1) + " with **formatted text**."
).join("\n\n")
const scenarios = [
  "200 buttons",
  "1,000 Kanban cards",
  "1,000 files",
  "2,000 editor blocks",
  "Deferred media",
  "Slider drag",
] as const
type Scenario = (typeof scenarios)[number]

type Run = { scenario: Scenario; startedAt: number }
type Result = {
  layoutMs: number | null
  commits: number | null
  frames: ReturnType<typeof summarizeFrameSamples>
}

function BenchmarkRun({ run }: { run: Run }) {
  const commits = React.useRef(0)
  const firstLayout = React.useRef<number | null>(null)
  const [result, setResult] = React.useState<Result | null>(null)
  const [boardItems, setBoardItems] = React.useState(cards)

  React.useEffect(() => {
    const timestamps: number[] = []
    let frame = 0
    const sample = (timestamp: number) => {
      timestamps.push(timestamp)
      if (timestamp - timestamps[0] < SAMPLE_MS) {
        frame = requestAnimationFrame(sample)
        return
      }
      setResult({
        layoutMs: firstLayout.current,
        commits: commits.current || null,
        frames: summarizeFrameSamples(timestamps),
      })
    }
    frame = requestAnimationFrame(sample)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <View className="min-h-0 flex-1 gap-3">
      {result ? (
        <View className="gap-1" accessibilityLiveRegion="polite">
          <Text>
            First layout{" "}
            {result.layoutMs === null
              ? "unavailable"
              : `${result.layoutMs.toFixed(1)} ms`}
            {` · React commits ${result.commits ?? "unavailable"}`}
          </Text>
          {result.frames && (
            <Text>
              JS frame gaps {result.frames.medianMs.toFixed(1)} ms median,{" "}
              {result.frames.p95Ms.toFixed(1)} ms p95,{" "}
              {result.frames.maxMs.toFixed(1)} ms max
              {` (${result.frames.count} intervals)`}
            </Text>
          )}
        </View>
      ) : (
        <Text accessibilityLiveRegion="polite">
          Sampling JS frames for five seconds…
        </Text>
      )}
      <View
        className="min-h-0 flex-1"
        onLayout={() => {
          firstLayout.current ??= performance.now() - run.startedAt
        }}
      >
        <React.Profiler
          id={run.scenario}
          onRender={() => {
            commits.current += 1
          }}
        >
          {run.scenario === "200 buttons" ? (
            <ScrollView contentContainerClassName="gap-2">
              {buttonIds.map((id) => (
                <Button key={id}>Button {id}</Button>
              ))}
            </ScrollView>
          ) : run.scenario === "1,000 Kanban cards" ? (
            <Kanban
              className="flex-1"
              fit="fill"
              columns={columns}
              items={boardItems}
              onCardsChange={({ apply }) => setBoardItems(apply)}
            />
          ) : run.scenario === "1,000 files" ? (
            <FileTree nodes={files} viewportHeight={360} />
          ) : run.scenario === "2,000 editor blocks" ? (
            <Editor defaultValue={manuscript} className="flex-1">
              <EditorContent scrollEnabled className="flex-1" />
            </Editor>
          ) : run.scenario === "Deferred media" ? (
            <View className="gap-3">
              <AudioPlayer
                preload="none"
                title="Audio trailer"
                src="https://fabricator.sharphaw.com/media/sintel-trailer.m4a"
              />
              <VideoPlayer
                preload="none"
                title="Video trailer"
                src="https://fabricator.sharphaw.com/media/sintel-trailer.mp4"
              />
            </View>
          ) : (
            <Slider
              defaultValue={50}
              accessibilityLabel="Drag thumb to sample slider performance"
            />
          )}
        </React.Profiler>
      </View>
    </View>
  )
}

export function PerformanceScreen() {
  const [run, setRun] = React.useState<Run | null>(null)
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View className="flex-1 gap-4 bg-background p-4">
        <Text className="text-lg font-semibold">Component performance</Text>
        <View className="flex-row flex-wrap gap-2">
          {scenarios.map((scenario) => (
            <Button
              key={scenario}
              variant="outline"
              onPress={() => setRun({ scenario, startedAt: performance.now() })}
            >
              {scenario}
            </Button>
          ))}
        </View>
        {run && <BenchmarkRun key={run.startedAt} run={run} />}
      </View>
    </SafeAreaView>
  )
}
