import type * as React from "react"
import { type ViewStyle } from "react-native"

import { Tabs, TabsList, TabsTrigger } from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"

/**
 * One choice of a few: Fabricator's tab track, as the panel's tabs use it. It's
 * library's Tabs, so its selection slides and a finger can drag along it.
 */
export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  fill = false,
  style,
}: {
  label: string
  options: readonly {
    value: Value
    label: string
    /** Drawn in place of the label, which stays its accessible name. */
    icon?: React.ReactNode
    disabled?: boolean
  }[]
  value: Value | null
  onChange: (value: Value) => void
  disabled?: boolean
  /** Equal widths across the space it has, with smaller labels so they fit. */
  fill?: boolean
  style?: ViewStyle
}) {
  return (
    <Tabs
      value={value ?? ""}
      onValueChange={(next) => {
        const picked = options.find((option) => option.value === next)
        if (picked) onChange(picked.value)
      }}
    >
      <TabsList
        accessibilityLabel={label}
        className="self-stretch"
        style={style}
      >
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            disabled={disabled || option.disabled}
            accessibilityLabel={`${label}: ${option.label}`}
            className={fill ? "flex-1 px-0" : undefined}
          >
            {option.icon ??
              (fill ? (
                <Text variant="sm" tone="inherit" lines={1}>
                  {option.label}
                </Text>
              ) : (
                option.label
              ))}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
