import * as React from "react"
import {
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  PhoneIcon,
  PlusIcon,
  Settings2Icon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  Keyboard,
  Linking,
  PanResponder,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native"
import Svg, { Circle } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { useDelayedSave } from "@/registry/fabricator/shared/hooks/use-delayed-save"
import {
  PropertyTypesProvider,
  usePropertyTypes,
} from "@/registry/fabricator/shared/hooks/use-property-types"
import {
  formatPhoneDigits,
  getPhoneFlag,
  PHONE_COUNTRIES,
  type PhoneCountry,
  readPhoneField,
  readPhoneInput,
  toPhoneNumber,
} from "@/registry/fabricator/shared/lib/phone-model"
import {
  clampPropertyLabelWidth,
  formatDuration,
  formatPropertyClock,
  formatPropertyDateValue,
  formatPropertyLink,
  formatPropertyValue,
  getChoiceGroups,
  getNumberControl,
  getNumberRatio,
  getPhoneOptions,
  getPropertyLink,
  getPropertyProgress,
  getPropertyTableType,
  getPropertyValueOptions,
  hasPropertyValue,
  isChoiceProperty,
  isMultiProperty,
  isPropertyOverdue,
  isPropertyShown,
  parsePropertyDay,
  parsePropertyInput,
  PROPERTY_LABEL_WIDTH,
  type PropertyConversionControls,
  readPropertyKeys,
  readPropertyTime,
  stepPropertyLabelWidth,
  suggestPropertyType,
  togglePropertyOption,
  toPropertyDate,
  toPropertyDay,
  validatePropertyValue,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  getCreatableTypes,
  getPropertySwatches,
  getPropertyType,
  getPropertyTypeName,
  groupPropertyTypes,
  type PropertyDefinition,
  type PropertyOption,
  type PropertyTypeDefinition,
  readNumberSetting,
  readSwitchSetting,
  readTextSetting,
  resolveProperty,
} from "@/registry/fabricator/shared/lib/property-types"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import {
  type PropertyFilesAdd,
  PropertyFilesEditor,
  PropertyThumbnails,
} from "@/registry/native/lib/property-files"
import {
  PropertyAvatar,
  PropertyIcon,
  type PropertyIconMap,
  PropertyIconProvider,
  PropertyMark,
  useMutedColor,
} from "@/registry/native/lib/property-marks"
import {
  moveEntry,
  PropertySettings,
  type PropertySettingsProps,
} from "@/registry/native/lib/property-settings"
import { Button } from "@/registry/native/ui/button"
import { Calendar } from "@/registry/native/ui/calendar"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { ColorPicker } from "@/registry/native/ui/color-picker"
import { DatePicker } from "@/registry/native/ui/date-picker"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import { Rating } from "@/registry/native/ui/rating"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { TimeInput } from "@/registry/native/ui/time-input"

// Properties: typed values read and edited as rows, the website's API on native
// parts. A picker that is a popover there is a sheet here.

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
            {property.type === "checkbox" ? "No" : "Empty"}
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
            <PropertyLine variant={variant}>{people[0].label}</PropertyLine>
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
            {formatPropertyDateValue(property, value, today)}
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
            {formatPropertyClock(property, value)}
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
            {formatPropertyValue(property, value)}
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
            {formatPropertyValue(property, value)}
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
            {formatPropertyValue(property, value, types)}
          </PropertyLine>
        </>
      )
  }
}

/** A switch drawn, not pressed: a value that can't be changed here. */
function PropertySwitchMark({ checked }: { checked: boolean }) {
  return (
    <>
      <View
        accessible={false}
        data-checked={checked}
        className="cn-properties-switch shrink-0 flex-row items-center"
      >
        <View data-checked={checked} className="cn-properties-switch-thumb" />
      </View>
      <PropertyLine variant="row">{checked ? "On" : "Off"}</PropertyLine>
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
          Could not open this link.
        </Text>
      )}
    </View>
  )
}

type PropertyEditorProps = {
  property: PropertyDefinition
  value: unknown
  /** A promise that rejects is shown under the row, with its message. */
  onValueChange: (value: unknown) => void | Promise<void>
  /** Makes an option from typed text and returns its value. */
  onOptionCreate?: (property: PropertyDefinition, label: string) => string
  /** Picks and stores files, and returns how to reach them. */
  onFilesAdd?: PropertyFilesAdd
  /** Opens the property's options: the "Edit options" row of its picker. */
  onOptionsEdit?: () => void
  /** The app's own rules: why a value can't be kept. */
  validate?: (property: PropertyDefinition, value: unknown) => string | null
}

type PropertyFieldProps = Omit<PropertyEditorProps, "onValueChange"> & {
  isInvalid: boolean
  /** Whether the value was kept. */
  onSave: (value: unknown) => boolean
}

function PropertyEditor({ property: source, ...props }: PropertyEditorProps) {
  const types = usePropertyTypes()
  const property = resolveProperty(source)
  const { value, onValueChange, validate } = props
  const [error, setError] = React.useState<string | null>(null)
  const definition = types.get(property.type)
  if (property.isReadOnly || definition?.isReadOnly)
    return (
      <View className="cn-properties-inset justify-center">
        <PropertyValue property={property} value={value} />
      </View>
    )

  function save(next: unknown) {
    const problem =
      next === undefined
        ? `Enter a valid ${property.name.toLowerCase()}.`
        : (validatePropertyValue(property, next, types) ??
          validate?.(property, next) ??
          null)
    setError(problem)
    if (problem) return false
    const saving = onValueChange(next)
    if (saving)
      saving.catch((failure: unknown) =>
        setError(
          failure instanceof Error ? failure.message : "Couldn’t save this."
        )
      )
    return true
  }
  return (
    <View data-slot="properties-editor">
      {definition?.renderEditor ? (
        // Rows align to the top, so a shorter custom editor centres on the label here.
        <View className="min-h-(--density-36) justify-center">
          {definition.renderEditor({ property, value, onValueChange: save })}
        </View>
      ) : (
        <PropertyField
          {...props}
          property={property}
          isInvalid={error !== null}
          onSave={save}
        />
      )}
      {error && (
        <Text accessibilityRole="alert" className="cn-properties-error">
          {error}
        </Text>
      )}
    </View>
  )
}

function PropertyField(props: PropertyFieldProps) {
  const { property, value, onSave } = props
  const types = usePropertyTypes()
  if (isChoiceProperty(property, types))
    return <PropertyChoiceEditor {...props} />
  switch (property.type) {
    case "date":
      return <PropertyDateEditor {...props} />
    case "date-time":
      return <PropertyDateTimeEditor {...props} />
    case "time":
      return <PropertyTimeEditor {...props} />
    case "phone":
      return <PropertyPhoneEditor {...props} />
    case "number":
    case "money":
      return <PropertyNumberEditor {...props} />
    case "color":
      return <PropertyColorEditor {...props} />
    case "files":
      return (
        <PropertyFilesEditor
          property={property}
          value={value}
          onValueChange={onSave}
          onFilesAdd={props.onFilesAdd}
        />
      )
    case "checkbox":
    case "switch": {
      const isSwitch =
        property.type === "switch" ||
        readTextSetting(property, "display") === "switch"
      return (
        <View className="cn-properties-inset justify-center">
          {isSwitch ? (
            // The small switch, so it weighs no more than a checkbox.
            <Switch
              size="sm"
              accessibilityLabel={property.name}
              checked={value === true}
              onCheckedChange={onSave}
            />
          ) : (
            <Checkbox
              accessibilityLabel={property.name}
              checked={value === true}
              onCheckedChange={onSave}
            />
          )}
        </View>
      )
    }
    case "rating":
      return (
        <View className="cn-properties-inset justify-center">
          <Rating
            size="sm"
            max={readNumberSetting(property, "steps")}
            accessibilityLabel={property.name}
            value={typeof value === "number" ? value : 0}
            onValueCommitted={(score) => onSave(score || null)}
          />
        </View>
      )
    default:
      return (
        <PropertyTextEditor
          key={`${getInputText(value)}/${JSON.stringify(property.settings ?? {})}`}
          {...props}
        />
      )
  }
}

function PropertyTrigger({
  property,
  value,
  onPress,
}: Pick<PropertyFieldProps, "property" | "value"> & { onPress: () => void }) {
  const types = usePropertyTypes()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${property.name}: ${formatPropertyValue(property, value, types) || "Empty"}`}
      className="cn-properties-trigger justify-center"
      onPress={onPress}
    >
      <PropertyValue property={property} value={value} />
    </Pressable>
  )
}

function PropertyChoiceEditor({
  property,
  value,
  onSave,
  onOptionCreate,
  onOptionsEdit,
}: PropertyFieldProps) {
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const selected = readPropertyKeys(value)
  const isMultiple = isMultiProperty(property)
  const label = name.trim()
  const canCreate =
    !!onOptionCreate && readSwitchSetting(property, "canCreateOptions")
  const choices = (property.options ?? []).filter(
    (option) =>
      (!option.isArchived || selected.includes(option.value)) &&
      option.label.toLowerCase().includes(label.toLowerCase())
  )
  if (!canCreate)
    return (
      <>
        <PropertyTrigger
          property={property}
          value={value}
          onPress={() => setOpen(true)}
        />
        <ControlSheet
          open={open}
          onOpenChange={setOpen}
          label={property.name}
          groups={[
            ...getChoiceGroups(choices).map((group) => ({
              id: group.id,
              label: group.name ?? undefined,
              items: group.options.map((option) => ({
                type: "check" as const,
                id: option.value,
                label: option.label,
                icon:
                  property.type === "person" ? (
                    <PropertyAvatar person={option} />
                  ) : (
                    <PropertyMark mark={option} />
                  ),
                isChecked: selected.includes(option.value),
                staysOpen: isMultiple,
                onSelect: () => {
                  onSave(togglePropertyOption(property, value, option.value))
                },
              })),
            })),
            ...(onOptionsEdit
              ? [
                  {
                    id: "edit",
                    label: undefined,
                    items: [
                      {
                        id: "edit-options",
                        label: "Edit options",
                        icon: <Settings2Icon />,
                        onSelect: onOptionsEdit,
                      },
                    ],
                  },
                ]
              : []),
          ]}
        />
      </>
    )
  const select = (key: string) => {
    const isKept = onSave(togglePropertyOption(property, value, key))
    setName("")
    if (isKept && !isMultiple) setOpen(false)
  }
  const isNew =
    label !== "" &&
    !choices.some(
      (option) => option.label.toLowerCase() === label.toLowerCase()
    )
  return (
    <>
      <PropertyTrigger
        property={property}
        value={value}
        onPress={() => setOpen(true)}
      />
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <View className="cn-properties-sheet">
            <DrawerTitle>{property.name}</DrawerTitle>
            <Input
              accessibilityLabel={`Search ${property.name}`}
              placeholder="Search or create"
              value={name}
              onChangeText={setName}
            />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="max-h-80"
            >
              {choices.map((option) => (
                <Button
                  key={option.value}
                  variant="ghost"
                  accessibilityState={{
                    selected: selected.includes(option.value),
                  }}
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => select(option.value)}
                >
                  <PropertyMark mark={option} />
                  <Text className="cn-properties-sheet-text flex-1">
                    {option.label}
                  </Text>
                  {selected.includes(option.value) && <CheckIcon />}
                </Button>
              ))}
              {isNew && (
                <Button
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => select(onOptionCreate(property, label))}
                >
                  <PlusIcon />
                  Create “{label}”
                </Button>
              )}
              {onOptionsEdit && (
                <Button
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => {
                    setOpen(false)
                    onOptionsEdit()
                  }}
                >
                  <Settings2Icon />
                  Edit options
                </Button>
              )}
            </ScrollView>
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

/** "14:30" of a saved time; empty for a day. */
function readTime(value: string | null | undefined) {
  return value?.match(/T(\d{2}:\d{2})/)?.[1]
}

function withTime(day: Date, time: string | undefined) {
  return time ? `${toPropertyDay(day)}T${time}` : toPropertyDay(day)
}

function PropertyDateEditor({ property, value, onSave }: PropertyFieldProps) {
  const [open, setOpen] = React.useState(false)
  const date = toPropertyDate(value)
  const start = date && parsePropertyDay(date.start)
  const end = date?.end ? parsePropertyDay(date.end) : null
  const hasTime = readSwitchSetting(property, "hasTime")
  const hasRange = readSwitchSetting(property, "hasRange")
  const cycle = readNumberSetting(property, "hourCycle")
  const hourCycle = cycle === 12 || cycle === 24 ? cycle : undefined
  const startTime = readTime(date?.start)
  const endTime = readTime(date?.end)

  function write(
    from: Date,
    to: Date | null,
    times = { start: startTime, end: endTime }
  ) {
    const first = withTime(from, hasTime ? times.start : undefined)
    return onSave(
      hasRange && to
        ? { start: first, end: withTime(to, hasTime ? times.end : undefined) }
        : first
    )
  }

  return (
    <>
      <PropertyTrigger
        property={property}
        value={value}
        onPress={() => setOpen(true)}
      />
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <View className="cn-properties-sheet">
            <DrawerTitle>{property.name}</DrawerTitle>
            {hasRange ? (
              <Calendar
                mode="range"
                className="cn-properties-calendar self-center"
                selected={{ from: start ?? undefined, to: end ?? undefined }}
                defaultMonth={start ?? undefined}
                onSelect={(next) => {
                  if (next?.from) write(next.from, next.to ?? null)
                }}
              />
            ) : (
              <Calendar
                mode="single"
                required
                className="cn-properties-calendar self-center"
                selected={start ?? undefined}
                defaultMonth={start ?? undefined}
                onSelect={(next: Date | undefined) => {
                  if (next && write(next, null) && !hasTime) setOpen(false)
                }}
              />
            )}
            {hasTime && start && (
              <View className="cn-properties-form-row flex-row">
                <TimeInput
                  accessibilityLabel={`${property.name} time`}
                  className="flex-1"
                  hourCycle={hourCycle}
                  value={startTime ?? ""}
                  onValueChange={(time) =>
                    write(start, end, { start: time, end: endTime })
                  }
                />
                {hasRange && end && (
                  <TimeInput
                    accessibilityLabel={`${property.name} end time`}
                    className="flex-1"
                    hourCycle={hourCycle}
                    value={endTime ?? ""}
                    onValueChange={(time) =>
                      write(start, end, { start: startTime, end: time })
                    }
                  />
                )}
              </View>
            )}
            {/* Actions stack under the calendar, one per row, as on the
                web. */}
            {date && !property.required && (
              <View className="cn-properties-date-actions flex-col">
                <Button
                  size="sm"
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => {
                    if (onSave(null)) setOpen(false)
                  }}
                >
                  Clear
                </Button>
              </View>
            )}
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

const dateFormats: Record<string, string> = {
  short: "MMM d",
  long: "MMMM d, yyyy",
  numeric: "M/d/yyyy",
  iso: "yyyy-MM-dd",
}

function readHourCycle(property: PropertyDefinition) {
  const cycle = readNumberSetting(property, "hourCycle")
  return cycle === 12 || cycle === 24 ? cycle : undefined
}

/** A day and its time, in the Date Picker's date and time mode. */
function PropertyDateTimeEditor({
  property,
  value,
  isInvalid,
  onSave,
}: PropertyFieldProps) {
  const date = toPropertyDate(value)
  const day = date ? parsePropertyDay(date.start) : null
  const isOverdue =
    readSwitchSetting(property, "isDue") && isPropertyOverdue(value, new Date())
  return (
    <View
      data-overdue={isOverdue}
      className="cn-properties-date-picker min-w-0 flex-row"
    >
      <DatePicker
        hasTime
        accessibilityLabel={property.name}
        aria-invalid={isInvalid || undefined}
        placeholder="Empty"
        className="flex-1"
        format={
          dateFormats[readTextSetting(property, "dateFormat")] ?? "MMM d, yyyy"
        }
        hourCycle={readHourCycle(property)}
        value={day ?? undefined}
        onValueChange={(next) =>
          onSave(
            next
              ? `${toPropertyDay(next)}T${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`
              : null
          )
        }
      />
    </View>
  )
}

/** A time of day, typed or picked from the Time Input's wheel. */
function PropertyTimeEditor({
  property,
  value,
  isInvalid,
  onSave,
}: PropertyFieldProps) {
  const saved = typeof value === "string" ? value : ""
  return (
    <TimeInput
      accessibilityLabel={property.name}
      aria-invalid={isInvalid || undefined}
      placeholder="Empty"
      className="cn-properties-time"
      hourCycle={readHourCycle(property)}
      step={readNumberSetting(property, "step")}
      value={saved}
      onValueChange={(time) => {
        if ((time ?? "") !== saved) onSave(time ?? null)
      }}
    />
  )
}

const phoneCountries = [...PHONE_COUNTRIES].sort((left, right) =>
  left.name.localeCompare(right.name)
)

/**
 * A phone number: the flag and dial code open a sheet of countries, and the
 * number is grouped the country's way as it is typed. It is saved as E.164
 * when typing ends.
 */
function PropertyPhoneEditor({
  property,
  value,
  isInvalid,
  onSave,
}: PropertyFieldProps) {
  const muted = useMutedColor()
  const stored = readPhoneField(value, getPhoneOptions(property).defaultCountry)
  const [country, setCountry] = React.useState(stored.country)
  const [text, setText] = React.useState(stored.text)
  const [seen, setSeen] = React.useState(value)
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  if (seen !== value) {
    setSeen(value)
    setCountry(stored.country)
    setText(stored.text)
  }
  const link = getPropertyLink("phone", value)

  function commit(
    next: PhoneCountry | null,
    digits = readPhoneInput(text, country).digits
  ) {
    const number = digits ? toPhoneNumber(next, digits) : null
    if (number === (typeof value === "string" ? value : null) && !isInvalid)
      return
    onSave(number)
  }

  function choose(next: PhoneCountry | null) {
    const digits = readPhoneInput(text, country).digits
    // Another country keeps the dial code in the field.
    const moved = next ? digits : `${country?.dial ?? ""}${digits}`
    setOpen(false)
    setSearch("")
    setCountry(next)
    setText(
      next
        ? formatPhoneDigits(moved, next.pattern)
        : readPhoneInput(`+${moved}`, null).text
    )
    if (moved) commit(next, moved)
  }

  const query = search.trim().toLowerCase().replace(/^\+/, "")
  const found = phoneCountries.filter(
    (entry) =>
      !query ||
      entry.name.toLowerCase().includes(query) ||
      entry.dial.startsWith(query) ||
      entry.code.toLowerCase() === query
  )
  const label = country
    ? `${country.name}, +${country.dial}`
    : "Another country"

  return (
    <View
      data-slot="properties-phone"
      className="cn-properties-phone flex-row items-center"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Country: ${label}`}
        className="cn-properties-phone-country flex-row items-center"
        onPress={() => {
          // The number pad would cover the list of countries.
          Keyboard.dismiss()
          setOpen(true)
        }}
      >
        <Text className="cn-properties-flag">
          {country ? getPhoneFlag(country.code) : "🌐"}
        </Text>
        <Text className="cn-properties-phone-dial">
          +{country ? country.dial : ""}
        </Text>
      </Pressable>
      <TextInput
        accessibilityLabel={property.name}
        aria-invalid={isInvalid || undefined}
        value={text}
        placeholder={
          country ? formatPhoneDigits(country.example, country.pattern) : "+"
        }
        placeholderTextColorClassName="accent-muted-foreground"
        selectionColorClassName="accent-primary"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        className="cn-properties-input cn-properties-phone-input flex-1"
        onChangeText={(raw) => {
          const next = readPhoneInput(raw, country)
          setCountry(next.country)
          setText(next.text)
        }}
        onEndEditing={() => commit(country)}
      />
      {link && <PropertyOpen property={property} link={link} color={muted} />}
      <Drawer
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setSearch("")
        }}
      >
        <DrawerContent>
          <View className="cn-properties-sheet">
            <DrawerTitle>Country</DrawerTitle>
            <Input
              accessibilityLabel="Search countries"
              placeholder="Search countries"
              autoCapitalize="none"
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="max-h-96"
            >
              {found.map((entry) => (
                <Button
                  key={entry.code}
                  variant="ghost"
                  accessibilityState={{ selected: entry === country }}
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => choose(entry)}
                >
                  <Text className="cn-properties-flag">
                    {getPhoneFlag(entry.code)}
                  </Text>
                  <Text className="cn-properties-sheet-text flex-1">
                    {entry.name}
                  </Text>
                  <Text className="cn-properties-kind">+{entry.dial}</Text>
                  {entry === country && <CheckIcon />}
                </Button>
              ))}
              <Button
                variant="ghost"
                accessibilityState={{ selected: country === null }}
                className="cn-properties-sheet-row justify-start"
                onPress={() => choose(null)}
              >
                <Text className="cn-properties-flag">🌐</Text>
                <Text className="cn-properties-sheet-text flex-1">
                  Another country
                </Text>
                {country === null && <CheckIcon />}
              </Button>
            </ScrollView>
          </View>
        </DrawerContent>
      </Drawer>
    </View>
  )
}

/** A color, picked anywhere or from the ones the property offers. */
function PropertyColorEditor({ property, value, onSave }: PropertyFieldProps) {
  const [open, setOpen] = React.useState(false)
  const saved = typeof value === "string" && value ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, flush, schedule } = useDelayedSave(onSave)
  return (
    <>
      <PropertyTrigger
        property={property}
        value={draft}
        onPress={() => setOpen(true)}
      />
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (!next) flush()
          setOpen(next)
        }}
      >
        <DrawerContent>
          <View className="cn-properties-sheet">
            <DrawerTitle>{property.name}</DrawerTitle>
            <ColorPicker
              hideEyedropper
              value={draft ?? undefined}
              swatches={getPropertySwatches(property)}
              onValueChange={(_, { hex }) => {
                setDraft(hex)
                schedule(hex)
              }}
            />
            {draft !== null && !property.required && (
              <Button
                variant="ghost"
                onPress={() => {
                  cancel()
                  if (!onSave(null)) return
                  setDraft(null)
                  setOpen(false)
                }}
              >
                Clear
              </Button>
            )}
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

/** A number with its steppers. A run of steps is one save. */
function PropertyNumberEditor({
  property,
  value,
  isInvalid,
  onSave,
}: PropertyFieldProps) {
  const saved = typeof value === "number" ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, schedule } = useDelayedSave(onSave)
  function commit(next: number | null) {
    setDraft(next)
    if (next === saved && !isInvalid) cancel()
    else schedule(next)
  }
  const { suffix, ...control } = getNumberControl(property)
  const [isEditing, setIsEditing] = React.useState(false)
  const negativeColor = useCSSVariable("--color-destructive-text")
  const isNegative = property.type === "money" && draft !== null && draft < 0
  // At rest a number reads as text with its unit, as every other value does;
  // a press turns it into the field, focused, with its steppers, where the
  // website shows them on hover.
  if (!isEditing) {
    return (
      <PropertyTrigger
        property={property}
        value={draft}
        onPress={() => setIsEditing(true)}
      />
    )
  }
  return (
    <View className="flex-row items-center">
      <Input
        type="number"
        {...control}
        autoFocus
        locale="en-US"
        value={draft}
        onValueChange={commit}
        steppers="end"
        onBlur={() => setIsEditing(false)}
        decrementLabel={`Decrease ${property.name}`}
        incrementLabel={`Increase ${property.name}`}
        endAddon={suffix !== "" ? <Text>{suffix}</Text> : undefined}
        accessibilityLabel={property.name}
        aria-invalid={isInvalid || undefined}
        placeholder="Empty"
        // Money owed reads red, as on the website.
        style={
          isNegative && typeof negativeColor === "string"
            ? { color: negativeColor }
            : undefined
        }
        className="cn-properties-number-group flex-1"
      />
    </View>
  )
}

function getInputText(value: unknown) {
  if (Array.isArray(value))
    return value.filter((entry) => typeof entry === "string").join(", ")
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : ""
}

const keyboards: Record<
  string,
  React.ComponentProps<typeof TextInput>["keyboardType"]
> = { email: "email-address", phone: "phone-pad", url: "url" }

function PropertyTextEditor({
  property,
  value,
  isInvalid,
  onSave,
}: PropertyFieldProps) {
  const types = usePropertyTypes()
  const muted = useMutedColor()
  const raw = getInputText(value)
  const rest =
    property.type === "duration" && typeof value === "number"
      ? formatDuration(value)
      : raw
  const [text, setText] = React.useState(rest)
  const link = getPropertyLink(property.type, value)
  const isMultiline =
    property.type === "text" && readSwitchSetting(property, "isMultiline")
  function commit(entered: string) {
    if (entered === raw || entered === rest) {
      setText(rest)
      if (isInvalid) onSave(value ?? null)
      return
    }
    onSave(parsePropertyInput(property, entered, types))
  }
  return (
    <View className="flex-row items-center">
      {/* No frame at rest: a value is text until it is edited. */}
      <TextInput
        accessibilityLabel={property.name}
        aria-invalid={isInvalid || undefined}
        value={text}
        placeholder="Empty"
        placeholderTextColorClassName="accent-muted-foreground"
        selectionColorClassName="accent-primary"
        multiline={isMultiline}
        keyboardType={
          getPropertyTableType(property.type, types) === "number" &&
          property.type !== "duration"
            ? "decimal-pad"
            : (keyboards[property.type] ?? "default")
        }
        autoCapitalize={property.type === "text" ? "sentences" : "none"}
        className={cn(
          "cn-properties-input flex-1",
          isMultiline &&
            "h-auto min-h-(--density-36) -translate-y-px py-(--density-8) leading-(--type-base-leading)"
        )}
        onChangeText={setText}
        onEndEditing={(event) => commit(event.nativeEvent.text)}
      />
      {link && <PropertyOpen property={property} link={link} color={muted} />}
    </View>
  )
}

function PropertyOpen({
  property,
  link,
  color,
}: {
  property: PropertyDefinition
  link: string
  color?: string
}) {
  const [hasFailed, setHasFailed] = React.useState(false)
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={`Open ${property.name.toLowerCase()}`}
      accessibilityHint={hasFailed ? "Could not open this link." : undefined}
      onPress={() => {
        void Linking.openURL(link).then(
          () => setHasFailed(false),
          () => setHasFailed(true)
        )
      }}
    >
      <ArrowUpRightIcon color={color} />
    </Button>
  )
}

type PropertyListProps = React.ComponentProps<typeof View> & {
  properties: readonly PropertyDefinition[]
  getValue: (propertyId: string) => unknown
  onValueChange?: (propertyId: string, value: unknown) => void | Promise<void>
  /** Opens a property's settings from its label, where it can also be moved. */
  onPropertiesChange?: (properties: PropertyDefinition[]) => void
  /** Lets a property's type change, with a preview of what its values become. */
  conversion?: PropertyConversionControls
  /**
   * Whether cards show a property, for "Show on card" in its settings. One it
   * answers undefined for has no such setting.
   */
  isOnCard?: (property: PropertyDefinition) => boolean | undefined
  onCardChange?: (propertyId: string, isOnCard: boolean) => void
  /** Makes an option from typed text and returns its value. */
  onOptionCreate?: PropertyEditorProps["onOptionCreate"]
  /** Picks and stores files, and returns how to reach them. */
  onFilesAdd?: PropertyEditorProps["onFilesAdd"]
  /** The app's own rules: why a value can't be kept. */
  validate?: PropertyEditorProps["validate"]
  renderValue?: (
    property: PropertyDefinition,
    value: unknown
  ) => React.ReactNode
  renderEditor?: (
    property: PropertyDefinition,
    value: unknown,
    onChange: (value: unknown) => void
  ) => React.ReactNode
  /** The label column's width in points. Left out, it is the default. */
  labelWidth?: number
  defaultLabelWidth?: number
  /** Every change while the divider is dragged or adjusted. */
  onLabelWidthChange?: (width: number) => void
  /** Whether people can resize the label column. On by default. */
  isLabelResizable?: boolean
}

/** What every row of a list needs to place and resize its label column. */
type PropertyColumns = {
  width: number | undefined
  isResizable: boolean
  isActive: boolean
  /** The width laid out, for a drag that starts from the default. */
  measure: (width: number) => void
  begin: () => void
  drag: (dx: number) => void
  end: () => void
  step: (key: string) => void
  listWidth: number
  laidOut: number
}

const PropertyColumnsContext = React.createContext<PropertyColumns | null>(null)

function PropertyList({
  properties,
  getValue,
  onValueChange,
  onPropertiesChange,
  conversion,
  isOnCard,
  onCardChange,
  onOptionCreate,
  onFilesAdd,
  validate,
  renderValue,
  renderEditor,
  labelWidth: labelWidthProp,
  defaultLabelWidth,
  onLabelWidthChange,
  isLabelResizable = true,
  className,
  children,
  onLayout,
  ...props
}: PropertyListProps) {
  const types = usePropertyTypes()
  const [ownLabelWidth, setOwnLabelWidth] = React.useState(defaultLabelWidth)
  const labelWidth = labelWidthProp ?? ownLabelWidth
  const [listWidth, setListWidth] = React.useState(0)
  const [laidOut, setLaidOut] = React.useState(0)
  const [isActive, setIsActive] = React.useState(false)
  const dragStart = React.useRef(0)
  function resize(width: number) {
    setOwnLabelWidth(width)
    onLabelWidthChange?.(width)
  }
  const current = labelWidth ?? laidOut
  const columns: PropertyColumns = {
    width:
      labelWidth === undefined || !listWidth
        ? labelWidth
        : clampPropertyLabelWidth(labelWidth, listWidth),
    isResizable: isLabelResizable,
    isActive,
    measure: setLaidOut,
    begin: () => {
      dragStart.current = current
      setIsActive(true)
    },
    drag: (dx) =>
      resize(clampPropertyLabelWidth(dragStart.current + dx, listWidth)),
    end: () => setIsActive(false),
    step: (key) => {
      const next = stepPropertyLabelWidth(current, key, listWidth)
      if (next !== null) resize(next)
    },
    listWidth,
    laidOut: current,
  }
  const [isAllShown, setIsAllShown] = React.useState(false)
  const [settingsId, setSettingsId] = React.useState<string | null>(null)
  const [settingsPanel, setSettingsPanel] = React.useState<"options">()
  function openSettings(id: string, panel?: "options") {
    setSettingsPanel(panel)
    setSettingsId(id)
  }
  // Hiding a property from its own settings keeps the row until they close.
  const shown = properties.filter(
    (property) =>
      property.id === settingsId ||
      isPropertyShown(property, getValue(property.id), types)
  )
  const rows = isAllShown ? properties : shown
  const hiddenCount = properties.length - shown.length

  function drawValue(property: PropertyDefinition) {
    const value = getValue(property.id)
    const edit =
      onValueChange && !property.isReadOnly
        ? (next: unknown) => onValueChange(property.id, next)
        : undefined
    if (!edit)
      return (
        renderValue?.(property, value) ?? (
          <View className="cn-properties-inset justify-center">
            <PropertyValue property={property} value={value} />
          </View>
        )
      )
    return (
      renderEditor?.(property, value, (next) => void edit(next)) ?? (
        <PropertyEditor
          property={property}
          value={value}
          onValueChange={edit}
          onOptionCreate={onOptionCreate}
          onFilesAdd={onFilesAdd}
          onOptionsEdit={
            onPropertiesChange
              ? () => openSettings(property.id, "options")
              : undefined
          }
          validate={validate}
        />
      )
    )
  }

  return (
    <View
      data-slot="properties"
      className={cn("cn-properties w-full flex-col", className)}
      onLayout={(event) => {
        setListWidth(event.nativeEvent.layout.width)
        onLayout?.(event)
      }}
      {...props}
    >
      <PropertyColumnsContext value={columns}>
        {rows.map((property, index) => (
          <PropertyRow
            key={property.id}
            property={property}
            isFirst={index === 0}
            onSettings={
              onPropertiesChange ? () => openSettings(property.id) : undefined
            }
          >
            {drawValue(property)}
          </PropertyRow>
        ))}
      </PropertyColumnsContext>
      {children}
      {!isAllShown && hiddenCount > 0 && (
        <Button
          variant="ghost"
          className="cn-properties-add self-start"
          onPress={() => setIsAllShown(true)}
        >
          <ChevronDownIcon />
          {`${hiddenCount} more ${hiddenCount === 1 ? "property" : "properties"}`}
        </Button>
      )}
      {onPropertiesChange && (
        <PropertySettingsSheet
          properties={properties}
          rows={rows}
          openId={settingsId}
          initialPanel={settingsPanel}
          onClose={() => setSettingsId(null)}
          conversion={conversion}
          isOnCard={isOnCard}
          onCardChange={onCardChange}
          onPropertiesChange={onPropertiesChange}
        />
      )}
    </View>
  )
}

/**
 * The divider between labels and values: a strip in the gap of every row,
 * dragged sideways, lit together while it moves. The first row's strip is the
 * adjustable control screen readers reach.
 */
function PropertyLabelResizer({ isFirst }: { isFirst: boolean }) {
  const columns = React.use(PropertyColumnsContext)
  const latest = React.useRef(columns)
  latest.current = columns
  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => latest.current?.begin(),
        onPanResponderMove: (_, gesture) => latest.current?.drag(gesture.dx),
        onPanResponderRelease: () => latest.current?.end(),
        onPanResponderTerminate: () => latest.current?.end(),
      }),
    []
  )
  if (!columns?.isResizable) return null
  return (
    <View
      data-slot="properties-resize"
      className="cn-properties-resize-cell"
      pointerEvents="box-none"
    >
      <View
        {...responder.panHandlers}
        data-active={columns.isActive || undefined}
        accessible={isFirst}
        importantForAccessibility={isFirst ? "yes" : "no-hide-descendants"}
        accessibilityRole="adjustable"
        accessibilityLabel="Label width"
        accessibilityValue={{
          min: PROPERTY_LABEL_WIDTH.min,
          max: Math.max(
            PROPERTY_LABEL_WIDTH.min,
            columns.listWidth - PROPERTY_LABEL_WIDTH.valueMin
          ),
          now: Math.round(columns.laidOut),
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) =>
          columns.step(
            event.nativeEvent.actionName === "increment"
              ? "ArrowRight"
              : "ArrowLeft"
          )
        }
        className="cn-properties-resize absolute items-center"
      >
        <View
          data-active={columns.isActive || undefined}
          className="cn-properties-resize-bar"
        />
      </View>
    </View>
  )
}

function PropertyRow({
  property,
  isFirst = false,
  onSettings,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  property: PropertyDefinition
  /** The first row's divider is the one screen readers adjust. */
  isFirst?: boolean
  onSettings?: () => void
}) {
  const columns = React.use(PropertyColumnsContext)
  const glyph = useGlyphSize()
  const label = (
    <>
      <View
        data-slot="properties-label-icon"
        className="cn-properties-label-icon"
      >
        <PropertyIcon property={property} size={glyph} />
      </View>
      <Text
        data-slot="properties-label-text"
        numberOfLines={1}
        className="cn-properties-label-text shrink"
      >
        {property.name}
      </Text>
    </>
  )
  return (
    <View
      data-slot="properties-row"
      className={cn("cn-properties-row flex-row items-start", className)}
      {...props}
    >
      <View
        data-slot="properties-label-column"
        className="cn-properties-label-column"
        style={
          columns?.width === undefined ? undefined : { width: columns.width }
        }
        onLayout={
          isFirst
            ? (event) => columns?.measure(event.nativeEvent.layout.width)
            : undefined
        }
      >
        {onSettings ? (
          <Pressable
            data-slot="properties-label"
            accessibilityRole="button"
            accessibilityLabel={`${property.name} settings`}
            accessibilityHint={property.description}
            className="cn-properties-label cn-properties-label-cell cn-properties-label-trigger flex-row items-center"
            onPress={onSettings}
          >
            {label}
          </Pressable>
        ) : (
          <View
            data-slot="properties-label"
            className="cn-properties-label flex-row items-center"
          >
            {label}
          </View>
        )}
      </View>
      <PropertyLabelResizer isFirst={isFirst} />
      <View className="min-w-0 flex-1">{children}</View>
    </View>
  )
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** A property like another, beside it, with an ID of its own. */
function duplicateProperty(
  properties: readonly PropertyDefinition[],
  property: PropertyDefinition
) {
  const index = properties.findIndex(({ id }) => id === property.id)
  return [
    ...properties.slice(0, index + 1),
    {
      ...property,
      id: createId(),
      name: `${property.name} copy`,
      isSystem: undefined,
    },
    ...properties.slice(index + 1),
  ]
}

/** The settings of one property of a list, in a sheet. */
function PropertySettingsSheet({
  properties,
  rows,
  openId,
  initialPanel,
  onClose,
  conversion,
  isOnCard,
  onCardChange,
  onPropertiesChange,
}: {
  properties: readonly PropertyDefinition[]
  /** The rows on screen, which is what "up" and "down" mean. */
  rows: readonly PropertyDefinition[]
  openId: string | null
  initialPanel?: PropertySettingsProps["initialPanel"]
  onClose: () => void
  conversion?: PropertyConversionControls
  isOnCard?: PropertyListProps["isOnCard"]
  onCardChange?: PropertyListProps["onCardChange"]
  onPropertiesChange: (properties: PropertyDefinition[]) => void
}) {
  const property = properties.find(({ id }) => id === openId)
  const place = rows.findIndex(({ id }) => id === openId)
  const indexOf = (id: string | undefined) =>
    properties.findIndex((entry) => entry.id === id)
  const moveTo = (target: PropertyDefinition | undefined) =>
    target && property
      ? () =>
          onPropertiesChange(
            moveEntry(properties, indexOf(property.id), indexOf(target.id))
          )
      : undefined
  return (
    <Drawer
      open={!!property}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerContent>
        {property && (
          <PropertySettings
            key={property.id}
            property={property}
            initialPanel={initialPanel}
            conversion={conversion}
            isOnCard={isOnCard?.(property)}
            onCardChange={
              onCardChange && ((isShown) => onCardChange(property.id, isShown))
            }
            onChange={(next) =>
              onPropertiesChange(
                properties.map((entry) => (entry.id === next.id ? next : entry))
              )
            }
            onMoveUp={moveTo(rows[place - 1])}
            onMoveDown={moveTo(rows[place + 1])}
            onDuplicate={() => {
              onClose()
              const next = duplicateProperty(properties, property)
              onPropertiesChange(next)
              const copy = next.find((entry) => !properties.includes(entry))
              if (copy && isOnCard?.(property)) onCardChange?.(copy.id, true)
            }}
            onRemove={() => {
              onClose()
              onPropertiesChange(
                properties.filter(({ id }) => id !== property.id)
              )
            }}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

/** Names a new property and picks its type, suggesting one from the name. */
function PropertyAdd({
  onPropertyAdd,
  label = "Add a property",
}: {
  onPropertyAdd: (property: PropertyDefinition) => void
  label?: string
}) {
  const types = usePropertyTypes()
  const glyph = useGlyphSize()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const text = name.trim()
  const suggested = text
    ? getPropertyType(suggestPropertyType(text), types)
    : null
  function add({ type, create }: PropertyTypeDefinition) {
    onPropertyAdd({
      ...create,
      id: createId(),
      name: text || getPropertyTypeName(type, types),
      type,
    })
    setName("")
    setOpen(false)
  }
  const groups = [
    ...(suggested
      ? [{ id: "suggested", name: "Suggested", items: [suggested] }]
      : []),
    ...groupPropertyTypes(
      getCreatableTypes(types).filter(({ type }) => type !== suggested?.type)
    ),
  ]
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="cn-properties-add self-start"
        onPress={() => setOpen(true)}
      >
        <PlusIcon size={glyph} />
        {label}
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <View className="cn-properties-sheet">
            <DrawerTitle>{label}</DrawerTitle>
            <Input
              accessibilityLabel="Property name"
              placeholder="Property name"
              value={name}
              onChangeText={setName}
            />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="cn-properties-types max-h-96"
            >
              {groups.map((group) => (
                <View key={group.id}>
                  <Text className="cn-properties-type-heading">
                    {group.name}
                  </Text>
                  {group.items.map((definition) => (
                    <Button
                      key={definition.type}
                      variant="ghost"
                      className="cn-properties-sheet-row justify-start"
                      onPress={() => add(definition)}
                    >
                      <PropertyIcon property={{ type: definition.type }} />
                      <Text
                        numberOfLines={1}
                        className="cn-properties-sheet-text flex-1"
                      >
                        {definition.name}
                      </Text>
                      {definition.description && (
                        <Text className="cn-properties-kind">
                          {definition.description}
                        </Text>
                      )}
                    </Button>
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

type PropertyManagerProps = {
  properties: readonly PropertyDefinition[]
  onPropertiesChange: (properties: PropertyDefinition[]) => void
  conversion?: PropertyConversionControls
  /** Which properties show, with an eye per row to change it. */
  visibleIds?: readonly string[]
  onVisibleIdsChange?: (ids: string[]) => void
  className?: string
}

function PropertyManager({
  properties,
  onPropertiesChange,
  conversion,
  visibleIds,
  onVisibleIdsChange,
  className,
}: PropertyManagerProps) {
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const types = usePropertyTypes()
  const glyph = useGlyphSize()
  return (
    <View
      data-slot="properties-manager"
      accessibilityLabel="Manage properties"
      className={cn("cn-properties-manager w-full flex-col", className)}
    >
      {properties.map((property) => {
        const isVisible = visibleIds?.includes(property.id)
        return (
          <View
            key={property.id}
            data-slot="properties-manager-row"
            className="cn-properties-manager-row flex-row items-center"
          >
            <Button
              variant="ghost"
              size="sm"
              accessibilityLabel={`Edit ${property.name}`}
              className="cn-properties-manager-trigger flex-1 justify-start"
              onPress={() => setEditingId(property.id)}
            >
              <PropertyIcon property={property} size={glyph} />
              <Text
                numberOfLines={1}
                className="cn-properties-sheet-text flex-1"
              >
                {property.name}
              </Text>
              <Text className="cn-properties-kind">
                {getPropertyTypeName(property.type, types)}
              </Text>
            </Button>
            {visibleIds && onVisibleIdsChange && (
              <Button
                variant="ghost"
                size="icon-sm"
                accessibilityLabel={`Show ${property.name}`}
                accessibilityState={{ selected: isVisible }}
                onPress={() =>
                  onVisibleIdsChange(
                    isVisible
                      ? visibleIds.filter((id) => id !== property.id)
                      : [...visibleIds, property.id]
                  )
                }
              >
                {isVisible ? <EyeIcon /> : <EyeOffIcon />}
              </Button>
            )}
          </View>
        )
      })}
      <PropertyAdd
        onPropertyAdd={(property) =>
          onPropertiesChange([...properties, property])
        }
      />
      <PropertySettingsSheet
        properties={properties}
        rows={properties}
        openId={editingId}
        onClose={() => setEditingId(null)}
        conversion={conversion}
        isOnCard={
          visibleIds && ((property) => visibleIds.includes(property.id))
        }
        onCardChange={
          visibleIds &&
          onVisibleIdsChange &&
          ((id, isShown) =>
            onVisibleIdsChange(
              isShown
                ? [...visibleIds, id]
                : visibleIds.filter((entry) => entry !== id)
            ))
        }
        onPropertiesChange={onPropertiesChange}
      />
    </View>
  )
}

export {
  PropertyAdd,
  PropertyAvatar,
  PropertyEditor,
  PropertyIcon,
  PropertyIconProvider,
  PropertyList,
  PropertyManager,
  PropertyMark,
  PropertyRow,
  PropertySettings,
  PropertyTypesProvider,
  PropertyValue,
  usePropertyTypes,
  type PropertyEditorProps,
  type PropertyFilesAdd,
  type PropertyIconMap,
  type PropertyListProps,
  type PropertyManagerProps,
  type PropertySettingsProps,
  type PropertyValueProps,
}
export {
  getPropertyCover,
  getPropertyDefaults,
  validatePropertyValue,
  type PropertyConversion,
  type PropertyConversionControls,
  type PropertyFile,
  type PropertyFilter,
  type PropertyFilterGroup,
  type PropertySort,
} from "@/registry/fabricator/shared/lib/property-model"
export {
  definePropertyType,
  type PropertyDefinition,
  type PropertyEditorRenderProps,
  type PropertyOption,
  type PropertyRenderProps,
  type PropertySettingField,
  type PropertyTypeDefinition,
} from "@/registry/fabricator/shared/lib/property-types"
