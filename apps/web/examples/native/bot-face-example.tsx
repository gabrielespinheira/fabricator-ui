import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  BotFace,
  type BotFaceActions,
  type BotFaceColor,
  type BotFaceEnergy,
  type BotFaceEyes,
  type BotFaceGesture,
  type BotFaceShape,
  type BotFaceState,
} from "@/registry/native/ui/bot-face"
import { Button } from "@/registry/native/ui/button"
import { ColorPickerPopover } from "@/registry/native/ui/color-picker"
import { Text } from "@/registry/native/ui/text"

const shapes = [
  "circle",
  "blob",
  "square",
  "star",
  "clover",
  "heart",
  "flower",
  "droplet",
  "pill",
  "triangle",
  "pentagon",
  "burst",
  "hexagon",
  "squircle",
] as const
const paletteColors = [
  "neutral",
  "gray",
  "blue",
  "indigo",
  "violet",
  "pink",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
] as const
const eyeStyles: { value: BotFaceEyes; label: string }[] = [
  { value: "slant", label: "Slanted" },
  { value: "dots", label: "Dots" },
  { value: "square", label: "Squares" },
  { value: "pill", label: "Pills" },
  { value: "round", label: "Round" },
]
const energies: { value: BotFaceEnergy; label: string }[] = [
  { value: "calm", label: "Calm" },
  { value: "default", label: "Default" },
  { value: "playful", label: "Playful" },
]
type State = { value: BotFaceState; label: string }
const work: State[] = [
  { value: "idle", label: "Idle" },
  { value: "listening", label: "Listening" },
  { value: "thinking", label: "Thinking" },
  { value: "searching", label: "Searching" },
  { value: "reading", label: "Reading" },
  { value: "writing", label: "Writing" },
  { value: "working", label: "Working" },
  { value: "speaking", label: "Speaking" },
  { value: "waiting", label: "Waiting" },
  { value: "questioning", label: "Questioning" },
  { value: "awaiting-permission", label: "Awaiting permission" },
  { value: "error", label: "Error" },
  { value: "sleeping", label: "Sleeping" },
]
const feelings: State[] = [
  { value: "happy", label: "Happy" },
  { value: "celebrating", label: "Celebrating" },
  { value: "love", label: "Love" },
  { value: "laughing", label: "Laughing" },
  { value: "proud", label: "Proud" },
  { value: "surprised", label: "Surprised" },
  { value: "confused", label: "Confused" },
  { value: "skeptical", label: "Skeptical" },
  { value: "bored", label: "Bored" },
  { value: "shy", label: "Shy" },
  { value: "sad", label: "Sad" },
  { value: "scared", label: "Scared" },
  { value: "angry", label: "Angry" },
]
const gestures: { value: BotFaceGesture; label: string }[] = [
  { value: "greet", label: "Greet" },
  { value: "nod", label: "Nod" },
  { value: "shake", label: "Shake" },
  { value: "wink", label: "Wink" },
  { value: "blink", label: "Blink" },
  { value: "hop", label: "Hop" },
  { value: "spin", label: "Spin" },
  { value: "wiggle", label: "Wiggle" },
  { value: "squish", label: "Squish" },
  { value: "startle", label: "Startle" },
  { value: "dizzy", label: "Dizzy" },
]
const small = { width: 24, height: 24 }

function Option({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <View className="gap-2 self-stretch">
      <Text className="text-center type-xs text-muted-foreground">{title}</Text>
      <View className="flex-row flex-wrap justify-center gap-1">
        {children}
      </View>
    </View>
  )
}

function BotFaceExample() {
  const [shape, setShape] = React.useState<BotFaceShape>("squircle")
  const [color, setColor] = React.useState<BotFaceColor>("violet")
  const [customColor, setCustomColor] = React.useState<`#${string}`>("#8b5cf6")
  const [eyes, setEyes] = React.useState<BotFaceEyes>("slant")
  const [energy, setEnergy] = React.useState<BotFaceEnergy>("default")
  const [state, setState] = React.useState<State>(work[0]!)
  const actions = React.useRef<BotFaceActions>(null)
  const renderState = (option: State) => (
    <Button
      key={option.value}
      size="icon"
      variant={state.value === option.value ? "secondary" : "ghost"}
      aria-label={option.label}
      aria-pressed={state.value === option.value}
      onPress={() => setState(option)}
    >
      <BotFace
        state={option.value}
        shape={shape}
        color={color}
        eyes={eyes}
        animated={false}
        style={small}
      />
    </Button>
  )
  return (
    <ExampleWrapper>
      <Example title="Agent states" className="items-center gap-6">
        <View className="items-center gap-6 pt-6">
          <BotFace
            actionsRef={actions}
            state={state.value}
            shape={shape}
            size="xl"
            eyes={eyes}
            color={color}
            energy={energy}
          />
          <Text className="type-sm text-muted-foreground">{state.label}</Text>
        </View>
        <Option title="Gestures">
          {gestures.map(({ value, label }) => (
            <Button
              key={value}
              size="sm"
              variant="outline"
              onPress={() => actions.current?.play(value)}
            >
              {label}
            </Button>
          ))}
        </Option>
        <Option title="Work">{work.map(renderState)}</Option>
        <Option title="Feelings">{feelings.map(renderState)}</Option>
        <Option title="Energy">
          {energies.map(({ value, label }) => (
            <Button
              key={value}
              size="sm"
              variant={energy === value ? "secondary" : "ghost"}
              aria-pressed={energy === value}
              onPress={() => setEnergy(value)}
            >
              {label}
            </Button>
          ))}
        </Option>
        <Option title="Shape">
          {shapes.map((value) => (
            <Button
              key={value}
              size="icon"
              variant={shape === value ? "secondary" : "ghost"}
              aria-label={`Use ${value} shape`}
              aria-pressed={shape === value}
              onPress={() => setShape(value)}
            >
              <BotFace
                shape={value}
                color={color}
                eyes={eyes}
                animated={false}
                style={small}
              />
            </Button>
          ))}
        </Option>
        <Option title="Color">
          {paletteColors.map((value) => (
            <Button
              key={value}
              size="icon"
              variant={color === value ? "secondary" : "ghost"}
              aria-label={`Use ${value} color`}
              aria-pressed={color === value}
              onPress={() => setColor(value)}
            >
              <BotFace
                shape={shape}
                color={value}
                eyes={eyes}
                animated={false}
                style={small}
              />
            </Button>
          ))}
        </Option>
        <ColorPickerPopover
          triggerLabel="Custom"
          value={customColor}
          onOpenChange={(isOpen) => {
            if (isOpen) setColor(customColor)
          }}
          onValueChange={(_, parsed) => {
            const next = `#${parsed.hex.slice(1)}` as const
            setCustomColor(next)
            setColor(next)
          }}
        />
        <Option title="Eyes">
          {eyeStyles.map(({ value, label }) => (
            <Button
              key={value}
              size="icon"
              variant={eyes === value ? "secondary" : "ghost"}
              aria-label={label}
              aria-pressed={eyes === value}
              onPress={() => setEyes(value)}
            >
              <BotFace
                shape={shape}
                color={color}
                eyes={value}
                animated={false}
                style={small}
              />
            </Button>
          ))}
        </Option>
      </Example>
      <Example
        title="Sizes"
        className="flex-row flex-wrap items-center justify-center gap-6"
      >
        <BotFace size="sm" color="violet" />
        <BotFace color="info" shape="circle" />
        <BotFace size="lg" color="success" shape="flower" />
        <BotFace size="xl" color="orange" shape="blob" />
      </Example>
      <Example
        title="Status colors"
        className="flex-row flex-wrap items-center gap-6"
      >
        <BotFace color="primary" aria-label="Assistant ready" />
        <BotFace
          color="warning"
          state="awaiting-permission"
          aria-label="Waiting for permission"
        />
        <BotFace
          color="destructive"
          state="error"
          aria-label="Assistant error"
        />
      </Example>
      <Example title="Eye styles" className="flex-row flex-wrap gap-4">
        <BotFace eyes="slant" color="violet" />
        <BotFace eyes="dots" color="teal" shape="pill" />
        <BotFace eyes="square" color="orange" shape="hexagon" />
        <BotFace eyes="pill" color="blue" shape="circle" />
        <BotFace eyes="round" color="pink" shape="blob" />
      </Example>
    </ExampleWrapper>
  )
}
export { BotFaceExample }
