import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { PhoneIcon, TimerIcon, XIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import Svg, { Circle } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { Avatar, AvatarFallback } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  MorphIsland,
  MorphIslandContent,
} from "@/registry/native/ui/morph-island"
import { Text } from "@/registry/native/ui/text"

const STATES = ["idle", "timer", "upload", "call"] as const
type IslandState = (typeof STATES)[number]
const STORY: IslandState[] = ["timer", "upload", "call", "idle"]
const STEP_MS = 2800
const RING = 2 * Math.PI * 13

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
}

function UploadRing({ uploaded }: { uploaded: number }) {
  const [track, fill] = useCSSVariable(["--foreground", "--success"])
  return (
    <Svg
      width={32}
      height={32}
      viewBox="0 0 32 32"
      style={{ transform: [{ rotate: "-90deg" }] }}
    >
      <Circle
        cx={16}
        cy={16}
        r={13}
        fill="none"
        strokeWidth={3.5}
        stroke={String(track ?? "")}
        strokeOpacity={0.15}
      />
      <Circle
        cx={16}
        cy={16}
        r={13}
        fill="none"
        strokeWidth={3.5}
        strokeLinecap="round"
        stroke={String(fill ?? "")}
        strokeDasharray={[RING, RING]}
        strokeDashoffset={RING * (1 - uploaded / 100)}
      />
    </Svg>
  )
}

function MorphIslandExample() {
  const [state, setState] = React.useState<IslandState>("idle")
  const [isPlaying, setIsPlaying] = React.useState(true)
  const [secondsLeft, setSecondsLeft] = React.useState(299)
  const [uploaded, setUploaded] = React.useState(0)
  const warning = useCSSVariable("--warning-text")

  // A little story on loop until someone picks a state.
  React.useEffect(() => {
    if (!isPlaying) return
    let step = 0
    const timer = setInterval(() => {
      setState(STORY[step % STORY.length])
      step += 1
    }, STEP_MS)
    return () => clearInterval(timer)
  }, [isPlaying])

  React.useEffect(() => {
    if (state === "timer") setSecondsLeft(299)
    if (state === "upload") setUploaded(0)
    if (state !== "timer" && state !== "upload") return
    const tick = setInterval(
      () => {
        if (state === "timer") setSecondsLeft((value) => Math.max(0, value - 1))
        else setUploaded((value) => Math.min(100, value + 4))
      },
      state === "timer" ? 1000 : 96
    )
    return () => clearInterval(tick)
  }, [state])

  const pick = (next: IslandState) => {
    setIsPlaying(false)
    setState(next)
  }

  return (
    <ExampleWrapper>
      <Example title="Live activities">
        <View className="items-center gap-8 self-stretch py-4">
          <View className="h-24 items-center justify-center">
            <MorphIsland value={state}>
              <MorphIslandContent value="idle" />
              <MorphIslandContent
                value="timer"
                className="w-56 justify-between"
              >
                <View className="flex-row items-center gap-2">
                  <TimerIcon color={String(warning ?? "")} size={16} />
                  <Text className="font-medium text-warning-text">Focus</Text>
                </View>
                <Text className="font-semibold text-warning-text tabular-nums">
                  {formatTime(secondsLeft)}
                </Text>
              </MorphIslandContent>
              <MorphIslandContent value="upload" className="w-72">
                <UploadRing uploaded={uploaded} />
                <View className="min-w-0 flex-1">
                  <Text className="font-medium">Uploading</Text>
                  <Text className="text-xs text-muted-foreground">
                    motion-kit.zip
                  </Text>
                </View>
                <Text className="font-semibold text-success-text tabular-nums">
                  {uploaded}%
                </Text>
              </MorphIslandContent>
              <MorphIslandContent value="call" className="w-84 py-4">
                <Avatar className="size-12">
                  <AvatarFallback>MC</AvatarFallback>
                </Avatar>
                <View className="min-w-0 flex-1">
                  <Text className="text-base font-semibold">Maya Collins</Text>
                  <Text className="text-xs text-muted-foreground">
                    Incoming call
                  </Text>
                </View>
                <Button
                  variant="secondary"
                  size="icon-lg"
                  className="rounded-full"
                  accessibilityLabel="Decline"
                  onPress={() => pick("idle")}
                >
                  <XIcon />
                </Button>
                <Button
                  size="icon-lg"
                  className="rounded-full bg-success"
                  accessibilityLabel="Accept"
                  onPress={() => pick("idle")}
                >
                  <PhoneIcon color="white" />
                </Button>
              </MorphIslandContent>
            </MorphIsland>
          </View>
          <View
            role="group"
            accessibilityLabel="Island state"
            className="flex-row gap-1"
          >
            {STATES.map((item) => (
              <Button
                key={item}
                size="sm"
                variant={state === item ? "secondary" : "ghost"}
                aria-pressed={state === item}
                onPress={() => pick(item)}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </Button>
            ))}
          </View>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { MorphIslandExample }
