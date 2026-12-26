"use client"

import { cn } from "cn"

import { type LessonValues } from "@/lib/composite"
import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectEmpty,
  MultiSelectInput,
  MultiSelectItem,
  MultiSelectList,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/styles/base-fabricator/ui/multi-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

type Choice = LessonValues[string]
const labels: Record<string, string> = {
  link: "Render as link",
  relativeTo: "Relative to",
  initialTab: "Initial tab",
  as: "Element",
  set: "Icon set",
  effect: "Effects",
  allowed: "File type",
  pinned: "Pin first item",
  bounded: "Limit movement",
  fadeSize: "Fade length",
  snap: "Snap to stops",
  initials: "Use initials",
  extended: "Long document",
  enter: "Entrance",
  locked: "Lock destination",
  strokeWidth: "Stroke",
  by: "Split by",

  destructive: "Show delete",
  hideLabel: "Hide label",
}
function getChoiceLabel(key: string, value: Choice) {
  if (key === "as" && /^h[1-6]$/.test(String(value)))
    return "Heading " + String(value).slice(1)
  if (key === "as" && value === "p") return "Paragraph"
  if (key === "type" && value === "textarea") return "Textarea"
  if (key === "allowed") return value === "image/*" ? "Images" : "PDF"
  if (key === "axis")
    return value === "x"
      ? "Horizontal"
      : value === "y"
        ? "Vertical"
        : value === "grid"
          ? "Grid"
          : "Both"
  if (key === "position")
    return String(value)
      .replace("-", " ")
      .replace(/^./, (c) => c.toUpperCase())
  if (key === "strength" && typeof value === "number")
    return Math.round(value * 100) + "%"
  if (key === "ratio") return String(value).replace("/", ":")
  if (
    (key === "size" && typeof value === "number") ||
    key === "gap" ||
    key === "blur" ||
    key === "fadeSize" ||
    key === "threshold"
  )
    return `${String(value)} px`
  const text = String(value)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function LessonControls({
  options,
  values,
  onChange,
  stacked = false,
}: {
  options: Record<string, readonly Choice[]>
  values: LessonValues
  onChange: (values: LessonValues) => void
  stacked?: boolean
}) {
  return (
    <div
      className={cn(
        "flex gap-4 text-sm",
        stacked ? "max-w-sm flex-col" : "flex-wrap items-center"
      )}
    >
      {Object.entries(options).map(([name, choices]) => {
        if (name === "strokeWidth" && values.set === "solid") return null
        if (name === "fadeSize" && values.fade === false) return null
        if (
          (name === "allowed" || name === "multiple") &&
          values.mode &&
          values.mode !== "files"
        )
          return null
        const value = values[name] ?? choices[0]
        const label =
          labels[name] ?? name.charAt(0).toUpperCase() + name.slice(1)
        const items = choices
          .toSorted((a, b) =>
            typeof a === "number" && typeof b === "number" ? a - b : 0
          )
          .map((choice) => ({
            label: getChoiceLabel(name, choice),
            value: String(choice),
          }))
        function change(next: Choice) {
          onChange({ ...values, [name]: next })
        }
        function select(next: string | null) {
          const choice = choices.find((option) => String(option) === next)
          if (choice !== undefined) change(choice)
        }
        const compact =
          name !== "relativeTo" &&
          items.length <= 3 &&
          items.every((item) => item.label.length <= (stacked ? 8 : 6))
        return (
          <div
            key={name}
            className={cn(
              "flex min-w-0 items-center gap-3",
              stacked && "justify-between"
            )}
          >
            <span className="shrink-0 text-muted-foreground">{label}</span>
            {name === "effect" ? (
              <MultiSelect
                items={choices.filter((choice) => typeof choice === "string")}
                value={Array.isArray(value) ? value : [String(value)]}
                onValueChange={change}
              >
                <MultiSelectTrigger className="w-52 max-w-full">
                  <MultiSelectValue>
                    {(effect: string) => getChoiceLabel(name, effect)}
                  </MultiSelectValue>
                  <MultiSelectInput
                    aria-label={label}
                    placeholder="Add effect"
                  />
                </MultiSelectTrigger>
                <MultiSelectContent>
                  <MultiSelectEmpty>No matching effects</MultiSelectEmpty>
                  <MultiSelectList>
                    {(item: string) => (
                      <MultiSelectItem key={item} value={item}>
                        {getChoiceLabel(name, item)}
                      </MultiSelectItem>
                    )}
                  </MultiSelectList>
                </MultiSelectContent>
              </MultiSelect>
            ) : typeof value === "boolean" ? (
              <Switch
                aria-label={label}
                checked={value}
                onCheckedChange={change}
              />
            ) : name === "level" &&
              typeof value === "number" &&
              choices.length === 9 ? (
              <div className="flex w-52 max-w-[70%] items-center gap-3">
                <Slider
                  thumbAlignment="edge-client-only"
                  aria-label={label}
                  value={[value]}
                  onValueChange={(next) =>
                    change(typeof next === "number" ? next : next[0])
                  }
                  min={0}
                  max={8}
                  step={1}
                  showSteps
                />
                <span className="w-4 text-end tabular-nums">{value}</span>
              </div>
            ) : compact ? (
              <Tabs
                className="min-w-0"
                value={String(value)}
                onValueChange={select}
              >
                <TabsList aria-label={label} activateOnFocus>
                  {items.map((item) => (
                    <TabsTrigger key={item.value} value={item.value}>
                      {item.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            ) : (
              <Select
                items={items}
                value={String(value)}
                onValueChange={select}
              >
                <SelectTrigger
                  aria-label={label}
                  size="sm"
                  className={stacked ? "w-36" : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )
      })}
    </div>
  )
}
