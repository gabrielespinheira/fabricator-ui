"use client"

import * as React from "react"

import {
  BookmarkIcon,
  CircleCheckIcon,
  InfoIcon,
  TrashIcon,
} from "@/lib/site-icons"
import { SPINNER_VALUES } from "@/styles/base-fabricator/lib/spinner-model"
import {
  TEXT_MOTION_LAYERS,
  type TextMotionBy,
} from "@/styles/base-fabricator/lib/text-motion-model"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/styles/base-fabricator/ui/alert"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/styles/base-fabricator/ui/avatar"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import { Delta } from "@/styles/base-fabricator/ui/delta"
import { HoldButton } from "@/styles/base-fabricator/ui/hold-button"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Label } from "@/styles/base-fabricator/ui/label"
import { Progress } from "@/styles/base-fabricator/ui/progress"
import { Rating } from "@/styles/base-fabricator/ui/rating"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"
import { TextMotion } from "@/styles/base-fabricator/ui/text-motion"
import { Toggle } from "@/styles/base-fabricator/ui/toggle"

import {
  formatAttributes,
  formatElement,
  formatExample,
  type PlaygroundControl,
  type PlaygroundValues,
} from "../_lib/playground"

// The components whose props the dialog lets people change. Each one renders
// the component from the values and writes the same values as code, so the
// preview and the Code tab never disagree. Code uses the paths the CLI
// writes (`@/components/ui/*`, `@fabricator-ui/icons`).

export type Playground = {
  controls: readonly PlaygroundControl[]
  render: (values: PlaygroundValues) => React.ReactNode
  code: (values: PlaygroundValues) => string
}

class PlaygroundValueError extends Error {
  constructor(name: string, expected: string) {
    super(`The playground value "${name}" is not a ${expected}.`)
    this.name = "PlaygroundValueError"
  }
}

function readString(values: PlaygroundValues, name: string) {
  const value = values[name]
  if (typeof value !== "string") throw new PlaygroundValueError(name, "string")
  return value
}

function readNumber(values: PlaygroundValues, name: string) {
  const value = values[name]
  if (typeof value !== "number") throw new PlaygroundValueError(name, "number")
  return value
}

function readBoolean(values: PlaygroundValues, name: string) {
  const value = values[name]
  if (typeof value !== "boolean") {
    throw new PlaygroundValueError(name, "boolean")
  }
  return value
}

function readOption<const Option extends string>(
  values: PlaygroundValues,
  name: string,
  options: readonly Option[]
): Option {
  const value = values[name]
  const option = options.find((candidate) => candidate === value)
  if (!option) throw new PlaygroundValueError(name, options.join(" | "))
  return option
}

const ui = (name: string) => `@/components/ui/${name}`
const ICONS = "@fabricator-ui/icons"

const BUTTON_VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const
const SIZES = ["sm", "default", "lg"] as const
const disabledControl = {
  type: "boolean",
  name: "disabled",
  label: "Disabled",
  description: "Dims the control and ignores input.",
  defaultValue: false,
} as const

const buttonControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "The look: filled for the main action, quieter for the rest.",
    options: BUTTON_VARIANTS,
    defaultValue: "default",
  },
  {
    type: "select",
    name: "size",
    label: "Size",
    description: "The density: compact, default or spacious.",
    options: SIZES,
    defaultValue: "default",
  },
  disabledControl,
] as const satisfies readonly PlaygroundControl[]

const BADGE_VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "info",
  "success",
  "warning",
  "error",
  "destructive",
  "link",
] as const

const badgeControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "Neutral, or a status colour that always means its status.",
    options: BADGE_VARIANTS,
    defaultValue: "default",
  },
] as const satisfies readonly PlaygroundControl[]

const switchControls = [
  {
    type: "select",
    name: "size",
    label: "Size",
    description: "A smaller track for dense rows.",
    options: ["sm", "default"],
    defaultValue: "default",
  },
  {
    type: "boolean",
    name: "defaultChecked",
    label: "Checked",
    description: "Starts on.",
    defaultValue: false,
  },
  disabledControl,
] as const satisfies readonly PlaygroundControl[]

const checkboxControls = [
  {
    type: "boolean",
    name: "defaultChecked",
    label: "Checked",
    description: "Starts checked.",
    defaultValue: true,
  },
  disabledControl,
] as const satisfies readonly PlaygroundControl[]

const sliderControls = [
  {
    type: "number",
    name: "defaultValue",
    label: "Value",
    description: "Where the thumb starts, as a one-value array.",
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 50,
  },
  {
    type: "number",
    name: "step",
    label: "Step",
    description: "How far one move goes.",
    min: 1,
    max: 25,
    step: 1,
    defaultValue: 1,
  },
  disabledControl,
] as const satisfies readonly PlaygroundControl[]

const progressControls = [
  {
    type: "number",
    name: "value",
    label: "Value",
    description: "How much is done, from 0 to 100.",
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 66,
    unit: "%",
    isAlwaysWritten: true,
  },
] as const satisfies readonly PlaygroundControl[]

const toggleControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "Plain, or with an outline.",
    options: ["default", "outline"],
    defaultValue: "default",
  },
  {
    type: "select",
    name: "size",
    label: "Size",
    description: "The density: compact, default or spacious.",
    options: SIZES,
    defaultValue: "default",
  },
  disabledControl,
] as const satisfies readonly PlaygroundControl[]

const TABS_VARIANTS = ["default", "subtle", "line"] as const

const tabsControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "On TabsList: a track, no track, or an underline.",
    options: TABS_VARIANTS,
    defaultValue: "default",
  },
] as const satisfies readonly PlaygroundControl[]

const ALERT_VARIANTS = [
  "default",
  "info",
  "success",
  "warning",
  "error",
  "destructive",
] as const

const alertControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "Neutral, or a status.",
    options: ALERT_VARIANTS,
    defaultValue: "info",
    isAlwaysWritten: true,
  },
  {
    type: "select",
    name: "contrast",
    label: "Contrast",
    description: "Low colours the icon; high washes the alert in its status.",
    options: ["low", "high"],
    defaultValue: "low",
  },
] as const satisfies readonly PlaygroundControl[]

const spinnerControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "The pattern the dots draw.",
    options: SPINNER_VALUES,
    defaultValue: "orbit",
  },
  {
    type: "number",
    name: "speed",
    label: "Speed",
    description: "A multiplier on the pattern's tempo.",
    min: 0.25,
    max: 3,
    step: 0.25,
    defaultValue: 1,
    unit: "×",
  },
  {
    type: "boolean",
    name: "animated",
    label: "Animated",
    description: "Off holds the pattern still.",
    defaultValue: true,
  },
] as const satisfies readonly PlaygroundControl[]

const RATING_VARIANTS = [
  "default",
  "primary",
  "info",
  "success",
  "warning",
  "error",
] as const

const ratingControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "The colour of a filled star.",
    options: RATING_VARIANTS,
    defaultValue: "default",
  },
  {
    type: "select",
    name: "size",
    label: "Size",
    description: "The star size.",
    options: SIZES,
    defaultValue: "default",
  },
  {
    type: "number",
    name: "max",
    label: "Stars",
    description: "How many stars.",
    min: 3,
    max: 10,
    step: 1,
    defaultValue: 5,
  },
  {
    type: "boolean",
    name: "readOnly",
    label: "Read only",
    description: "Shows a score that can't be changed.",
    defaultValue: false,
  },
] as const satisfies readonly PlaygroundControl[]

const deltaControls = [
  {
    type: "number",
    name: "change",
    label: "Change",
    description: "The change since the last period; null says there's none.",
    min: -25,
    max: 25,
    step: 0.1,
    defaultValue: 12.4,
    isAlwaysWritten: true,
  },
  {
    type: "boolean",
    name: "isGoodWhenUp",
    label: "Good when up",
    description: "Off for numbers that should fall, such as churn.",
    defaultValue: true,
  },
  {
    type: "select",
    name: "unit",
    label: "Unit",
    description: "Percent, or points for a rate.",
    options: ["%", "pt"],
    defaultValue: "%",
  },
] as const satisfies readonly PlaygroundControl[]

const TEXT_MOTION_EFFECTS = [...TEXT_MOTION_LAYERS, "type"] as const
const TEXT_MOTION_PIECES = [
  "character",
  "word",
  "line",
] as const satisfies readonly TextMotionBy[]
const TEXT_MOTION_LOOPS = ["none", "shimmer", "wave"] as const

const textMotionControls = [
  {
    type: "select",
    name: "effect",
    label: "Effect",
    description: "An entrance layer, or type, which plays alone.",
    options: TEXT_MOTION_EFFECTS,
    defaultValue: "blur",
    isAlwaysWritten: true,
  },
  {
    type: "select",
    name: "by",
    label: "By",
    description: "What plays as one piece.",
    options: TEXT_MOTION_PIECES,
    defaultValue: "word",
  },
  {
    type: "select",
    name: "loop",
    label: "Loop",
    description: "A loop that runs after the entrance.",
    options: TEXT_MOTION_LOOPS,
    defaultValue: "none",
  },
] as const satisfies readonly PlaygroundControl[]

const holdButtonControls = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "Destructive for actions that can't be undone.",
    options: ["default", "destructive"],
    defaultValue: "destructive",
    isAlwaysWritten: true,
  },
  {
    type: "select",
    name: "size",
    label: "Size",
    description: "The density: compact, default or spacious.",
    options: SIZES,
    defaultValue: "default",
  },
  {
    type: "number",
    name: "duration",
    label: "Duration",
    description: "How long to hold, in milliseconds.",
    min: 300,
    max: 3000,
    step: 100,
    defaultValue: 1200,
    unit: "ms",
  },
] as const satisfies readonly PlaygroundControl[]

const avatarControls = [
  {
    type: "select",
    name: "size",
    label: "Size",
    description: "Small, default or large.",
    options: SIZES,
    defaultValue: "default",
  },
] as const satisfies readonly PlaygroundControl[]

const inputControls = [
  {
    type: "select",
    name: "type",
    label: "Type",
    description: "The kind of value, which sets the keyboard on phones.",
    options: ["text", "email", "password"],
    defaultValue: "email",
    isAlwaysWritten: true,
  },
  {
    type: "text",
    name: "placeholder",
    label: "Placeholder",
    description: "An example of what to write.",
    defaultValue: "you@example.com",
    isAlwaysWritten: true,
  },
  disabledControl,
] as const satisfies readonly PlaygroundControl[]

function HoldButtonPreview({
  variant,
  size,
  duration,
}: {
  variant: "default" | "destructive"
  size: (typeof SIZES)[number]
  duration: number
}) {
  const [isDone, setIsDone] = React.useState(false)
  return (
    <div className="flex flex-col items-center gap-3">
      <HoldButton
        variant={variant}
        size={size}
        duration={duration}
        onHoldComplete={() => setIsDone(true)}
      >
        <TrashIcon />
        Delete project
      </HoldButton>
      <p className="text-[13px] text-muted-foreground">
        {isDone ? "Project deleted" : "Press and hold"}
      </p>
    </div>
  )
}

export const PLAYGROUNDS: Record<string, Playground> = {
  button: {
    controls: buttonControls,
    render: (values) => (
      <Button
        variant={readOption(values, "variant", BUTTON_VARIANTS)}
        size={readOption(values, "size", SIZES)}
        disabled={readBoolean(values, "disabled")}
      >
        Save changes
      </Button>
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("button")]: ["Button"] },
        name: "ButtonExample",
        body: formatElement(
          "Button",
          formatAttributes(buttonControls, values),
          "Save changes"
        ),
      }),
  },
  badge: {
    controls: badgeControls,
    render: (values) => (
      <Badge variant={readOption(values, "variant", BADGE_VARIANTS)}>
        Badge
      </Badge>
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("badge")]: ["Badge"] },
        name: "BadgeExample",
        body: formatElement(
          "Badge",
          formatAttributes(badgeControls, values),
          "Badge"
        ),
      }),
  },
  switch: {
    controls: switchControls,
    render: (values) => (
      <div className="flex items-center gap-2">
        <Switch
          // Checked is where it starts, so a change starts it again.
          key={String(readBoolean(values, "defaultChecked"))}
          id="playground-switch"
          size={readOption(values, "size", ["sm", "default"])}
          defaultChecked={readBoolean(values, "defaultChecked")}
          disabled={readBoolean(values, "disabled")}
        />
        <Label htmlFor="playground-switch">Airplane mode</Label>
      </div>
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("label")]: ["Label"], [ui("switch")]: ["Switch"] },
        name: "SwitchExample",
        body: formatElement(
          "div",
          ['className="flex items-center gap-2"'],
          [
            formatElement("Switch", [
              'id="airplane-mode"',
              ...formatAttributes(switchControls, values),
            ]),
            '<Label htmlFor="airplane-mode">Airplane mode</Label>',
          ].join("\n")
        ),
      }),
  },
  checkbox: {
    controls: checkboxControls,
    render: (values) => (
      <div className="flex items-center gap-2">
        <Checkbox
          key={String(readBoolean(values, "defaultChecked"))}
          id="playground-checkbox"
          defaultChecked={readBoolean(values, "defaultChecked")}
          disabled={readBoolean(values, "disabled")}
        />
        <Label htmlFor="playground-checkbox">Accept terms and conditions</Label>
      </div>
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("checkbox")]: ["Checkbox"], [ui("label")]: ["Label"] },
        name: "CheckboxExample",
        body: formatElement(
          "div",
          ['className="flex items-center gap-2"'],
          [
            formatElement("Checkbox", [
              'id="terms"',
              ...formatAttributes(checkboxControls, values),
            ]),
            '<Label htmlFor="terms">Accept terms and conditions</Label>',
          ].join("\n")
        ),
      }),
  },
  slider: {
    controls: sliderControls,
    render: (values) => (
      <Slider
        key={readNumber(values, "defaultValue")}
        defaultValue={[readNumber(values, "defaultValue")]}
        max={100}
        step={readNumber(values, "step")}
        disabled={readBoolean(values, "disabled")}
        aria-label="Volume"
        className="w-full max-w-xs"
      />
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("slider")]: ["Slider"] },
        name: "SliderExample",
        body: formatElement("Slider", [
          `defaultValue={[${readNumber(values, "defaultValue")}]}`,
          "max={100}",
          ...formatAttributes(sliderControls.slice(1), values),
          'aria-label="Volume"',
          'className="w-full max-w-xs"',
        ]),
      }),
  },
  progress: {
    controls: progressControls,
    render: (values) => (
      <Progress
        value={readNumber(values, "value")}
        aria-label="Upload"
        className="w-full max-w-xs"
      />
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("progress")]: ["Progress"] },
        name: "ProgressExample",
        body: formatElement("Progress", [
          ...formatAttributes(progressControls, values),
          'aria-label="Upload"',
          'className="w-full max-w-xs"',
        ]),
      }),
  },
  toggle: {
    controls: toggleControls,
    render: (values) => (
      <Toggle
        aria-label="Bookmark"
        variant={readOption(values, "variant", ["default", "outline"])}
        size={readOption(values, "size", SIZES)}
        disabled={readBoolean(values, "disabled")}
      >
        <BookmarkIcon className="group-aria-pressed/toggle:fill-foreground" />
        Bookmark
      </Toggle>
    ),
    code: (values) =>
      formatExample({
        imports: { [ICONS]: ["BookmarkIcon"], [ui("toggle")]: ["Toggle"] },
        name: "ToggleExample",
        body: formatElement(
          "Toggle",
          [
            'aria-label="Bookmark"',
            ...formatAttributes(toggleControls, values),
          ],
          '<BookmarkIcon className="group-aria-pressed/toggle:fill-foreground" />\nBookmark'
        ),
      }),
  },
  tabs: {
    controls: tabsControls,
    render: (values) => (
      <Tabs defaultValue="overview">
        <TabsList variant={readOption(values, "variant", TABS_VARIANTS)}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>
      </Tabs>
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("tabs")]: ["Tabs", "TabsList", "TabsTrigger"] },
        name: "TabsExample",
        body: formatElement(
          "Tabs",
          ['defaultValue="overview"'],
          formatElement(
            "TabsList",
            formatAttributes(tabsControls, values),
            [
              '<TabsTrigger value="overview">Overview</TabsTrigger>',
              '<TabsTrigger value="analytics">Analytics</TabsTrigger>',
              '<TabsTrigger value="reports">Reports</TabsTrigger>',
            ].join("\n")
          )
        ),
      }),
  },
  alert: {
    controls: alertControls,
    render: (values) => {
      const variant = readOption(values, "variant", ALERT_VARIANTS)
      const Icon = variant === "success" ? CircleCheckIcon : InfoIcon
      return (
        <Alert
          variant={variant}
          contrast={readOption(values, "contrast", ["low", "high"])}
          className="max-w-md"
        >
          <Icon />
          <AlertTitle>Your export is ready</AlertTitle>
          <AlertDescription>
            The CSV of 1,284 invoices has been sent to your email.
          </AlertDescription>
        </Alert>
      )
    },
    code: (values) => {
      const icon =
        readString(values, "variant") === "success"
          ? "CircleCheckIcon"
          : "InfoIcon"
      return formatExample({
        imports: {
          [ICONS]: [icon],
          [ui("alert")]: ["Alert", "AlertDescription", "AlertTitle"],
        },
        name: "AlertExample",
        body: formatElement(
          "Alert",
          formatAttributes(alertControls, values),
          [
            `<${icon} />`,
            "<AlertTitle>Your export is ready</AlertTitle>",
            "<AlertDescription>",
            "  The CSV of 1,284 invoices has been sent to your email.",
            "</AlertDescription>",
          ].join("\n")
        ),
      })
    },
  },
  spinner: {
    controls: spinnerControls,
    render: (values) => (
      <Spinner
        variant={readOption(values, "variant", SPINNER_VALUES)}
        speed={readNumber(values, "speed")}
        animated={readBoolean(values, "animated")}
        aria-label="Loading"
        className="size-10"
      />
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("spinner")]: ["Spinner"] },
        name: "SpinnerExample",
        body: formatElement("Spinner", [
          ...formatAttributes(spinnerControls, values),
          'aria-label="Loading"',
          'className="size-10"',
        ]),
      }),
  },
  rating: {
    controls: ratingControls,
    render: (values) => (
      <Rating
        defaultValue={3.5}
        step={0.5}
        variant={readOption(values, "variant", RATING_VARIANTS)}
        size={readOption(values, "size", SIZES)}
        max={readNumber(values, "max")}
        readOnly={readBoolean(values, "readOnly")}
        aria-label="Your rating"
      />
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("rating")]: ["Rating"] },
        name: "RatingExample",
        body: formatElement("Rating", [
          "defaultValue={3.5}",
          "step={0.5}",
          ...formatAttributes(ratingControls, values),
          'aria-label="Your rating"',
        ]),
      }),
  },
  delta: {
    controls: deltaControls,
    render: (values) => (
      <Delta
        change={readNumber(values, "change")}
        isGoodWhenUp={readBoolean(values, "isGoodWhenUp")}
        unit={readOption(values, "unit", ["%", "pt"])}
      />
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("delta")]: ["Delta"] },
        name: "DeltaExample",
        body: formatElement("Delta", [
          ...formatAttributes(deltaControls, values),
        ]),
      }),
  },
  "text-motion": {
    controls: textMotionControls,
    render: (values) => {
      const loop = readOption(values, "loop", TEXT_MOTION_LOOPS)
      return (
        <p
          // Any change plays the text again.
          key={JSON.stringify(values)}
          className="max-w-md text-center text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-balance"
        >
          <TextMotion
            effect={readOption(values, "effect", TEXT_MOTION_EFFECTS)}
            by={readOption(values, "by", TEXT_MOTION_PIECES)}
            loop={loop === "none" ? undefined : loop}
          >
            Interfaces that move with intent
          </TextMotion>
        </p>
      )
    },
    code: (values) =>
      formatExample({
        imports: { [ui("text-motion")]: ["TextMotion"] },
        name: "TextMotionExample",
        body: formatElement(
          "TextMotion",
          formatAttributes(textMotionControls, values),
          "Interfaces that move with intent"
        ),
      }),
  },
  "hold-button": {
    controls: holdButtonControls,
    render: (values) => (
      <HoldButtonPreview
        variant={readOption(values, "variant", ["default", "destructive"])}
        size={readOption(values, "size", SIZES)}
        duration={readNumber(values, "duration")}
      />
    ),
    code: (values) =>
      formatExample({
        imports: {
          [ICONS]: ["TrashIcon"],
          [ui("hold-button")]: ["HoldButton"],
        },
        name: "HoldButtonExample",
        body: formatElement(
          "HoldButton",
          [
            ...formatAttributes(holdButtonControls, values),
            "onHoldComplete={() => deleteProject()}",
          ],
          "<TrashIcon />\nDelete project"
        ),
      }),
  },
  avatar: {
    controls: avatarControls,
    render: (values) => (
      <Avatar size={readOption(values, "size", SIZES)}>
        <AvatarImage
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <AvatarFallback>GE</AvatarFallback>
      </Avatar>
    ),
    code: (values) =>
      formatExample({
        imports: {
          [ui("avatar")]: ["Avatar", "AvatarFallback", "AvatarImage"],
        },
        name: "AvatarExample",
        body: formatElement(
          "Avatar",
          formatAttributes(avatarControls, values),
          [
            "<AvatarImage",
            '  src="https://github.com/gabrielespinheira.png"',
            '  alt="Gabriel Espinheira"',
            "/>",
            "<AvatarFallback>GE</AvatarFallback>",
          ].join("\n")
        ),
      }),
  },
  input: {
    controls: inputControls,
    render: (values) => (
      <Input
        type={readOption(values, "type", ["text", "email", "password"])}
        placeholder={readString(values, "placeholder")}
        disabled={readBoolean(values, "disabled")}
        aria-label="Email"
        className="max-w-xs"
      />
    ),
    code: (values) =>
      formatExample({
        imports: { [ui("input")]: ["Input"] },
        name: "InputExample",
        body: formatElement("Input", [
          ...formatAttributes(inputControls, values),
          'aria-label="Email"',
        ]),
      }),
  },
}
