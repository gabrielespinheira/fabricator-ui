import * as React from "react"
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Linking, View } from "react-native"
import Svg, { Circle } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/fabricator/shared/hooks/use-property-types"
import {
  formatPropertyClock,
  formatPropertyDateValue,
  formatPropertyLink,
  formatPropertyValue,
  getNumberRatio,
  getPropertyLink,
  getPropertyProgress,
  getPropertyValueOptions,
  hasPropertyValue,
  isPropertyOverdue,
  readPropertyTime,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  type PropertyDefinition,
  type PropertyOption,
  readNumberSetting,
  readSwitchSetting,
  readTextSetting,
  resolveProperty,
} from "@/registry/fabricator/shared/lib/property-types"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import { PropertyThumbnails } from "@/registry/native/lib/property-files"
import {
  PropertyAvatar,
  PropertyIcon,
  PropertyMark,
  useMutedColor,
} from "@/registry/native/lib/property-marks"
import { Rating } from "@/registry/native/ui/rating"
import { Text } from "@/registry/native/ui/text"

// A property's value as text and marks, the website's on native parts.

type PropertyValueProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  property: PropertyDefinition
  value: unknown
  /** `card` is compact and draws nothing for an empty value. */
  variant?: "row" | "card"
}

function PropertyValue({
  property: source,
  value,
  variant = "row",
  className,
  ...props
}: PropertyValueProps) {
  const types = usePropertyTypes()
  const { labels } = usePropertyFormat()
  const property = resolveProperty(source)
  const own = types.get(property.type)?.renderValue
  const isEmpty = !hasPropertyValue(property, value, types)
  if (isEmpty && variant === "card") return null
  return (
    <View
      data-slot="properties-value"
      data-variant={variant}
      className={cn(
        "cn-properties-value shrink flex-row items-center",
        className
      )}
      {...props}
    >
      {isEmpty ? (
        property.type === "switch" ? (
          <PropertySwitchMark checked={false} />
        ) : (
          <Text className="cn-properties-empty">
            {property.type === "checkbox" ? labels.no : labels.empty}
          </Text>
        )
      ) : own ? (
        own({ property, value, variant })
      ) : (
        <PropertyContent property={property} value={value} variant={variant} />
      )}
    </View>
  )
}

function PropertyLine({
  variant,
  children,
}: {
  variant: "row" | "card"
  children: React.ReactNode
}) {
  return (
    <Text
      numberOfLines={1}
      data-variant={variant}
      className="cn-properties-value-text shrink"
    >
      {children}
    </Text>
  )
}

// Every glyph in a row is one size, the label's icon and the value's alike,
// as on the website: the density's 14 step, 18pt beside a phone's 15pt text.
function useGlyphSize() {
  return parseNumber(useCSSVariable("--density-icon-14"), 14)
}

function PropertyContent({
  property,
  value,
  variant,
}: {
  property: PropertyDefinition
  value: unknown
  variant: "row" | "card"
}) {
  const muted = useMutedColor()
  const mark = useMarkIcon()
  const types = usePropertyTypes()
  const format = usePropertyFormat()
  const glyph = useGlyphSize()
  switch (property.type) {
    case "person":
    case "created-by":
    case "edited-by": {
      const people = getPropertyValueOptions(property, value)
      return (
        <>
          {people.slice(0, 3).map((person) => (
            <PropertyAvatar key={person.value} person={person} />
          ))}
          {variant === "row" && people.length === 1 && (
            <PropertyLine variant={variant}>{people[0]!.label}</PropertyLine>
          )}
        </>
      )
    }
    case "status":
    case "select":
    case "multi-select":
    case "relation":
      return (
        <PropertyChoice
          options={getPropertyValueOptions(property, value)}
          isPlain={property.type === "status"}
          variant={variant}
        />
      )
    case "date":
    case "date-time":
    case "created-time":
    case "edited-time": {
      const today = new Date()
      return (
        <>
          <CalendarIcon
            {...(variant === "card" ? mark : { size: glyph })}
            color={muted}
          />
          <Text
            numberOfLines={1}
            data-variant={variant}
            data-overdue={
              (property.type === "date" || property.type === "date-time") &&
              readSwitchSetting(property, "isDue") &&
              isPropertyOverdue(value, today)
            }
            className="cn-properties-date-text"
          >
            {formatPropertyDateValue(property, value, today, format)}
          </Text>
        </>
      )
    }
    case "progress": {
      const progress = getPropertyProgress(value)
      return progress ? (
        <>
          <PropertyMeter
            display={readTextSetting(property, "display")}
            ratio={progress.ratio}
            isComplete={progress.ratio === 1}
          />
          <PropertyLine variant={variant}>
            {progress.done}/{progress.total}
          </PropertyLine>
        </>
      ) : null
    }
    case "checkbox":
      return (
        <>
          <CheckIcon size={glyph} color={muted} />
          {variant === "card" && (
            <PropertyLine variant={variant}>{property.name}</PropertyLine>
          )}
        </>
      )
    case "switch":
      return variant === "card" ? (
        <>
          <PropertyIcon property={property} size={14} />
          <PropertyLine variant={variant}>{property.name}</PropertyLine>
        </>
      ) : (
        <PropertySwitchMark checked />
      )
    case "time":
      return readPropertyTime(value) ? (
        <>
          <ClockIcon
            {...(variant === "card" ? mark : { size: glyph })}
            color={muted}
          />
          <Text
            numberOfLines={1}
            data-variant={variant}
            className="cn-properties-date-text"
          >
            {formatPropertyClock(property, value, format)}
          </Text>
        </>
      ) : null
    case "money":
      return typeof value === "number" ? (
        <>
          {variant === "card" && <PropertyIcon property={property} size={14} />}
          <Text
            numberOfLines={1}
            data-variant={variant}
            data-negative={value < 0}
            className="cn-properties-value-text cn-properties-money shrink"
          >
            {formatPropertyValue(property, value, types, format)}
          </Text>
        </>
      ) : null
    case "rating":
      return typeof value === "number" ? (
        <Rating
          readOnly
          size="sm"
          max={readNumberSetting(property, "steps")}
          value={value}
          accessibilityLabel={property.name}
        />
      ) : null
    case "files":
      return (
        <PropertyThumbnails
          property={property}
          value={value}
          variant={variant}
        />
      )
    case "color":
      return typeof value === "string" ? (
        <>
          <View
            className="cn-properties-swatch"
            style={{ backgroundColor: value }}
          />
          <PropertyLine variant={variant}>{value.toUpperCase()}</PropertyLine>
        </>
      ) : null
    case "number":
      return typeof value === "number" ? (
        <>
          {property.icon && variant === "card" && (
            <PropertyIcon property={property} size={14} />
          )}
          <PropertyMeter
            display={readTextSetting(property, "display")}
            ratio={getNumberRatio(property, value)}
          />
          <PropertyLine variant={variant}>
            {formatPropertyValue(property, value, types, format)}
          </PropertyLine>
        </>
      ) : null
    case "url":
    case "email":
    case "phone":
    case "location":
      return (
        <PropertyLink property={property} value={value} variant={variant} />
      )
    default:
      return (
        <>
          {property.icon && variant === "card" && (
            <PropertyIcon property={property} size={14} />
          )}
          <PropertyLine variant={variant}>
            {formatPropertyValue(property, value, types, format)}
          </PropertyLine>
        </>
      )
  }
}

/** A switch drawn, not pressed: a value that can't be changed here. */
function PropertySwitchMark({ checked }: { checked: boolean }) {
  const { labels } = usePropertyFormat()
  return (
    <>
      <View
        accessible={false}
        data-checked={checked}
        className="cn-properties-switch shrink-0 flex-row items-center"
      >
        <View data-checked={checked} className="cn-properties-switch-thumb" />
      </View>
      <PropertyLine variant="row">
        {checked ? labels.on : labels.off}
      </PropertyLine>
    </>
  )
}

function PropertyChoice({
  options,
  isPlain,
  variant,
}: {
  options: readonly PropertyOption[]
  isPlain: boolean
  variant: "row" | "card"
}) {
  const isGlyph = options.every(({ icon }) => icon?.startsWith("priority-"))
  if (isPlain || isGlyph)
    return options.map((option) => (
      <View
        key={option.value}
        accessibilityLabel={option.label}
        className="cn-properties-option shrink flex-row items-center"
      >
        <PropertyMark mark={option} />
        {!(variant === "card" && isGlyph) && (
          <PropertyLine variant={variant}>{option.label}</PropertyLine>
        )}
      </View>
    ))
  const shown = variant === "card" ? options.slice(0, 3) : options
  return (
    <View className="cn-properties-chips shrink flex-row flex-wrap items-center">
      {shown.map((option) => (
        <View
          key={option.value}
          data-slot="properties-chip"
          className="cn-properties-chip flex-row items-center"
        >
          <PropertyMark mark={option} />
          <Text numberOfLines={1} className="cn-properties-chip-text shrink">
            {option.label}
          </Text>
        </View>
      ))}
      {options.length > shown.length && (
        <Text className="cn-properties-chip-text">
          +{options.length - shown.length}
        </Text>
      )}
    </View>
  )
}

/** How full a value is, drawn. The text beside it says the number. */
function PropertyMeter({
  display,
  ratio,
  isComplete = false,
}: {
  display: string
  ratio: number
  isComplete?: boolean
}) {
  const muted = useMutedColor()
  const toMark = usePaletteMark()
  const color = isComplete ? toMark("success") : muted
  if (display === "bar")
    return (
      <View className="cn-properties-bar overflow-hidden">
        <View
          className="cn-properties-bar-fill h-full"
          style={{ width: `${ratio * 100}%` }}
        />
      </View>
    )
  if (display !== "ring") return null
  const length = 2 * Math.PI * 5.5
  return (
    <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
      <Circle
        cx="7"
        cy="7"
        r="5.5"
        stroke={color}
        strokeWidth="2"
        opacity="0.25"
      />
      {ratio > 0 && (
        <Circle
          cx="7"
          cy="7"
          r="5.5"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${ratio * length} ${length}`}
          rotation={-90}
          origin="7, 7"
        />
      )}
    </Svg>
  )
}

function PropertyLink({
  property,
  value,
  variant,
}: Required<Pick<PropertyValueProps, "property" | "value" | "variant">>) {
  const { labels } = usePropertyFormat()
  const [hasFailed, setHasFailed] = React.useState(false)
  const link = getPropertyLink(property.type, value)
  const text = formatPropertyLink(property, value)
  if (!link || variant === "card")
    return <PropertyLine variant={variant}>{text}</PropertyLine>
  return (
    <View className="shrink">
      <Text
        numberOfLines={1}
        accessibilityRole="link"
        className="cn-properties-link"
        onPress={() => {
          void Linking.openURL(link).then(
            () => setHasFailed(false),
            () => setHasFailed(true)
          )
        }}
      >
        {text}
      </Text>
      {hasFailed && (
        <Text accessibilityRole="alert" className="cn-properties-error">
          {labels.linkFailed}
        </Text>
      )}
    </View>
  )
}

export { PropertyMeter, PropertyValue, useGlyphSize, type PropertyValueProps }
