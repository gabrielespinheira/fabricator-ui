"use client"

import * as React from "react"

import { Segmented, SettingRow } from "@/components/fabricator/site-settings"
import { Input } from "@/styles/base-fabricator/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Switch } from "@/styles/base-fabricator/ui/switch"

import {
  formatNumberValue,
  roundToStep,
  type NumberControl,
  type PlaygroundControl,
  type PlaygroundValue,
  type PlaygroundValues,
  type SelectControl,
} from "../_lib/playground"

// A row per prop, the way the site settings draw theirs: the name, then the
// control made for its kind of value. Up to three short options are a
// segmented control; more open a menu.

const MAX_SEGMENTS = 3

export function PlaygroundControls({
  controls,
  values,
  onValueChange,
}: {
  controls: readonly PlaygroundControl[]
  values: PlaygroundValues
  onValueChange: (name: string, value: PlaygroundValue) => void
}) {
  const id = React.useId()

  return (
    <div className="flex flex-col">
      {controls.map((control) => {
        const controlId = `${id}-${control.name}`
        const value = values[control.name] ?? control.defaultValue
        const change = (next: PlaygroundValue) =>
          onValueChange(control.name, next)

        switch (control.type) {
          case "boolean":
            return (
              <SettingRow
                key={control.name}
                label={control.label}
                htmlFor={controlId}
              >
                <Switch
                  id={controlId}
                  size="sm"
                  checked={value === true}
                  onCheckedChange={change}
                />
              </SettingRow>
            )
          case "number":
            return (
              <NumberRow
                key={control.name}
                id={controlId}
                control={control}
                value={typeof value === "number" ? value : control.defaultValue}
                onValueChange={change}
              />
            )
          case "text":
            return (
              <SettingRow
                key={control.name}
                label={control.label}
                htmlFor={controlId}
              >
                <Input
                  id={controlId}
                  value={String(value)}
                  onChange={(event) => change(event.target.value)}
                  className="h-8 w-40 text-[13px]"
                />
              </SettingRow>
            )
          case "select":
            return (
              <SettingRow key={control.name} label={control.label}>
                <OptionControl
                  control={control}
                  value={String(value)}
                  onValueChange={change}
                />
              </SettingRow>
            )
        }
      })}
    </div>
  )
}

function OptionControl({
  control,
  value,
  onValueChange,
}: {
  control: SelectControl
  value: string
  onValueChange: (value: string) => void
}) {
  const options = control.options.map((option) => ({
    value: option,
    label: option,
  }))

  if (control.options.length <= MAX_SEGMENTS) {
    return (
      <Segmented
        label={control.label}
        value={value}
        onValueChange={onValueChange}
        options={options}
      />
    )
  }

  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next)
      }}
    >
      <SelectTrigger
        aria-label={control.label}
        size="sm"
        className="-me-2 gap-1.5 text-[13px] ring-0 hover:bg-hover"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" className="max-h-72 min-w-36">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function NumberRow({
  id,
  control,
  value,
  onValueChange,
}: {
  id: string
  control: NumberControl
  value: number
  onValueChange: (value: number) => void
}) {
  const label = formatNumberValue(control, value)

  return (
    <SettingRow label={control.label}>
      <div className="flex w-44 items-center gap-3">
        <Slider
          id={id}
          aria-label={control.label}
          aria-valuetext={label}
          min={control.min}
          max={control.max}
          step={control.step}
          value={[value]}
          onValueChange={(next) => {
            const [first] = [next].flat()
            if (first !== undefined) onValueChange(roundToStep(control, first))
          }}
          className="flex-1"
        />
        <span className="w-12 text-end text-[13px] text-foreground tabular-nums">
          {label}
        </span>
      </div>
    </SettingRow>
  )
}
