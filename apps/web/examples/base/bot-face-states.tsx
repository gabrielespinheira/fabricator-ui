"use client"

import * as React from "react"

import {
  BotFace,
  type BotFaceActions,
  type BotFaceColor,
  type BotFaceEnergy,
  type BotFaceEyes,
  type BotFaceGesture,
  type BotFaceShape,
  type BotFaceState,
} from "@/styles/base-fabricator/ui/bot-face"
import { Button } from "@/styles/base-fabricator/ui/button"
import { ColorPickerPopover } from "@/styles/base-fabricator/ui/color-picker"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/styles/base-fabricator/ui/syntax-highlight"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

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

type Look = {
  shape: BotFaceShape
  color: BotFaceColor
  eyes: BotFaceEyes
}

function Option({
  title,
  label,
  className,
  children,
}: {
  title: string
  label: string
  className: string
  children: React.ReactNode
}) {
  return (
    <div className="flex w-full flex-col gap-(--density-gap-8)">
      <span className="type-xs font-medium text-muted-foreground">{title}</span>
      <div role="group" aria-label={label} className={className}>
        {children}
      </div>
    </div>
  )
}

function StateButton({
  state,
  look,
  isSelected,
  onSelect,
}: {
  state: State
  look: Look
  isSelected: boolean
  onSelect: (state: BotFaceState) => void
}) {
  const [isHovered, setHovered] = React.useState(false)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon"
            className="w-full"
            variant={isSelected ? "secondary" : "ghost"}
            aria-label={state.label}
            aria-pressed={isSelected}
            onClick={() => onSelect(state.value)}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
          />
        }
      >
        <BotFace
          {...look}
          state={state.value}
          animated={isHovered}
          followPointer={false}
          style={small}
        />
      </TooltipTrigger>
      <TooltipContent>{state.label}</TooltipContent>
    </Tooltip>
  )
}

export function BotFaceStates() {
  const [shape, setShape] = React.useState<BotFaceShape>("squircle")
  const [color, setColor] = React.useState<BotFaceColor>("violet")
  const [customColor, setCustomColor] = React.useState<`#${string}`>("#8b5cf6")
  const [eyes, setEyes] = React.useState<BotFaceEyes>("slant")
  const [energy, setEnergy] = React.useState<BotFaceEnergy>("default")
  const [state, setState] = React.useState<BotFaceState>("idle")
  const face = React.useRef<BotFaceActions>(null)
  const look = { shape, color, eyes }
  const configuration = [
    'import { BotFace } from "@/components/ui/bot-face"',
    "",
    "<BotFace",
    `  shape="${shape}"`,
    `  color="${color}"`,
    `  eyes="${eyes}"`,
    `  state="${state}"`,
    ...(energy === "default" ? [] : [`  energy="${energy}"`]),
    '  size="xl"',
    "/>",
  ].join("\n")

  return (
    <div
      data-testid="bot-face-playground"
      className="flex w-full max-w-3xl flex-col items-center gap-(--density-gap-32) p-4 sm:p-6"
    >
      <div className="flex flex-col items-center gap-(--density-gap-24) pt-6">
        <BotFace
          data-testid="bot-face-preview"
          {...look}
          state={state}
          energy={energy}
          size="xl"
          actionsRef={face}
        />
        <p role="status" className="type-sm text-muted-foreground">
          {[...work, ...feelings].find((item) => item.value === state)?.label}
        </p>
      </div>
      <div className="grid w-full gap-(--density-gap-32) sm:grid-cols-2">
        <section
          aria-label="Appearance"
          data-testid="bot-face-appearance-controls"
          className="flex min-w-0 flex-col gap-(--density-gap-20)"
        >
          <p className="type-sm font-medium">Appearance</p>
          <Option
            title="Shape"
            label="Face shape"
            className="grid grid-cols-7 gap-(--density-gap-4)"
          >
            {shapes.map((value) => (
              <Button
                key={value}
                size="icon"
                className="w-full"
                variant={shape === value ? "secondary" : "ghost"}
                aria-label={`Use ${value} shape`}
                aria-pressed={shape === value}
                onClick={() => setShape(value)}
              >
                <BotFace
                  {...look}
                  shape={value}
                  animated={false}
                  style={small}
                />
              </Button>
            ))}
          </Option>
          <div className="flex flex-col gap-(--density-gap-8)">
            <Option
              title="Color"
              label="Face color"
              className="grid grid-cols-6 gap-(--density-gap-4)"
            >
              {paletteColors.map((value) => (
                <Button
                  key={value}
                  size="icon"
                  className="w-full"
                  variant={color === value ? "secondary" : "ghost"}
                  aria-label={`Use ${value} color`}
                  aria-pressed={color === value}
                  onClick={() => setColor(value)}
                >
                  <BotFace
                    {...look}
                    color={value}
                    animated={false}
                    style={small}
                  />
                </Button>
              ))}
            </Option>
            <ColorPickerPopover
              triggerLabel="Custom"
              triggerClassName="w-full justify-between"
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
          </div>
          <Option
            title="Eyes"
            label="Eye style"
            className="grid grid-cols-5 gap-(--density-gap-4)"
          >
            {eyeStyles.map(({ value, label }) => (
              <Button
                key={value}
                size="icon"
                className="w-full"
                variant={eyes === value ? "secondary" : "ghost"}
                aria-label={label}
                aria-pressed={eyes === value}
                onClick={() => setEyes(value)}
              >
                <BotFace
                  {...look}
                  eyes={value}
                  animated={false}
                  style={small}
                />
              </Button>
            ))}
          </Option>
          <Option
            title="Energy"
            label="Energy"
            className="grid grid-cols-3 gap-(--density-gap-4)"
          >
            {energies.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={energy === value ? "secondary" : "ghost"}
                aria-pressed={energy === value}
                onClick={() => setEnergy(value)}
              >
                {label}
              </Button>
            ))}
          </Option>
        </section>
        <section
          aria-label="Agent state"
          data-testid="bot-face-state-controls"
          className="flex min-w-0 flex-col gap-(--density-gap-20) max-sm:order-first sm:border-l sm:pl-6"
        >
          <p className="type-sm font-medium">Agent state</p>
          <Option
            title="Work"
            label="Work"
            className="grid grid-cols-7 gap-(--density-gap-4)"
          >
            {work.map((item) => (
              <StateButton
                key={item.value}
                state={item}
                look={look}
                isSelected={state === item.value}
                onSelect={setState}
              />
            ))}
          </Option>
          <Option
            title="Feelings"
            label="Feelings"
            className="grid grid-cols-7 gap-(--density-gap-4)"
          >
            {feelings.map((item) => (
              <StateButton
                key={item.value}
                state={item}
                look={look}
                isSelected={state === item.value}
                onSelect={setState}
              />
            ))}
          </Option>
          <Option
            title="Gestures"
            label="Gestures"
            className="flex flex-wrap gap-(--density-gap-4)"
          >
            {gestures.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant="outline"
                onClick={() => face.current?.play(value)}
              >
                {label}
              </Button>
            ))}
          </Option>
        </section>
      </div>
      <SyntaxHighlight
        code={configuration}
        language="tsx"
        data-testid="bot-face-configuration"
        className="w-full"
      >
        <SyntaxHighlightHeader>
          <SyntaxHighlightIcon />
          <SyntaxHighlightTitle>Configuration</SyntaxHighlightTitle>
          <SyntaxHighlightCopy />
        </SyntaxHighlightHeader>
        <SyntaxHighlightContent aria-label="Configuration" />
      </SyntaxHighlight>
    </div>
  )
}
