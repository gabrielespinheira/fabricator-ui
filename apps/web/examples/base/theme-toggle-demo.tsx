"use client"

import * as React from "react"
import { useTheme } from "next-themes"

import {
  THEME_TOGGLE_STARTS,
  THEME_TOGGLE_TRANSITIONS,
  type ThemeToggleStart,
  type ThemeToggleTransition,
} from "@/styles/base-fabricator/lib/theme-toggle-model"
import { Label } from "@/styles/base-fabricator/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { ThemeToggle } from "@/styles/base-fabricator/ui/theme-toggle"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const label = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).replaceAll("-", " ")

const STARTS = THEME_TOGGLE_STARTS.map((value) => ({
  value,
  label: value === "trigger" ? "From the button" : label(value),
}))

export function ThemeToggleDemo() {
  const { resolvedTheme, setTheme } = useTheme()
  const theme =
    resolvedTheme === "dark" || resolvedTheme === "light"
      ? resolvedTheme
      : undefined
  const [transition, setTransition] =
    React.useState<ThemeToggleTransition>("circle")
  const [blur, setBlur] = React.useState(false)
  const [start, setStart] = React.useState<ThemeToggleStart>("trigger")
  const blurId = React.useId()
  return (
    <div className="flex w-full flex-col items-center gap-(--density-gap-32) py-8 text-foreground">
      <ThemeToggle
        theme={theme}
        onThemeChange={setTheme}
        transition={transition}
        blur={blur}
        start={start}
        size="icon-lg"
        buttonVariant="outline"
      />
      <div className="flex w-full max-w-lg flex-col items-center gap-(--density-gap-16)">
        <ToggleGroup
          aria-label="Transition"
          size="sm"
          className="flex-wrap justify-center"
          value={[transition]}
          onValueChange={(next) => {
            const match = THEME_TOGGLE_TRANSITIONS.find(
              (value) => value === next[0]
            )
            if (match) setTransition(match)
          }}
        >
          {THEME_TOGGLE_TRANSITIONS.map((value) => (
            <ToggleGroupItem key={value} value={value}>
              {label(value)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap items-center justify-center gap-x-(--density-gap-24) gap-y-(--density-gap-12)">
          <div className="flex items-center gap-(--density-gap-8)">
            <Switch
              id={blurId}
              checked={blur}
              onCheckedChange={setBlur}
              disabled={transition === "none"}
            />
            <Label htmlFor={blurId}>Blur</Label>
          </div>
          <Select
            items={STARTS}
            value={start}
            onValueChange={(value) => {
              const match = THEME_TOGGLE_STARTS.find((item) => item === value)
              if (match) setStart(match)
            }}
          >
            <SelectTrigger size="sm" aria-label="Origin" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {STARTS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )
}
