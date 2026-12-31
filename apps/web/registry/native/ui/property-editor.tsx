import * as React from "react"
import {
  ArrowUpRightIcon,
  CheckIcon,
  PlusIcon,
  Settings2Icon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native"
import { useCSSVariable } from "uniwind"

import { useDelayedSave } from "@/registry/fabricator/shared/hooks/use-delayed-save"
import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/fabricator/shared/hooks/use-property-types"
import { getLocaleDateFormat } from "@/registry/fabricator/shared/lib/date-locale"
import { DEFAULT_LOCALE } from "@/registry/fabricator/shared/lib/locale"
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
  formatDuration,
  formatPropertyValue,
  getNumberControl,
  getPhoneOptions,
  getPropertyLink,
  getPropertyTableType,
  isChoiceProperty,
  isMultiProperty,
  isPropertyOverdue,
  normalizePropertyValue,
  parsePropertyDay,
  parsePropertyInput,
  readPropertyKeys,
  togglePropertyOption,
  toPropertyDate,
  toPropertyDay,
  validatePropertyValue,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  getPropertySwatches,
  type PropertyDefinition,
  readNumberSetting,
  readSwitchSetting,
  readTextSetting,
  resolveProperty,
} from "@/registry/fabricator/shared/lib/property-types"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import {
  type PropertyFilesAdd,
  PropertyFilesEditor,
} from "@/registry/native/lib/property-files"
import {
  getPropertyChoices,
  PropertyMark,
  useMutedColor,
} from "@/registry/native/lib/property-marks"
import { Button } from "@/registry/native/ui/button"
import { Calendar } from "@/registry/native/ui/calendar"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { ColorPicker } from "@/registry/native/ui/color-picker"
import { DatePicker } from "@/registry/native/ui/date-picker"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import { PropertyValue } from "@/registry/native/ui/property-value"
import { Rating } from "@/registry/native/ui/rating"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { TimeInput } from "@/registry/native/ui/time-input"

// A property's value, edited where it is read. A type is an editor, and each
// is a part: an app draws one of its own, or ours with more around it.

type PropertyEditorProps = {
  property: PropertyDefinition
  value: unknown
  /** A promise that rejects is shown under the row, with its message. */
  onValueChange: (value: unknown) => void | Promise<void>
  /** Makes an option from typed text and returns its value. */
  onOptionCreate?: (property: PropertyDefinition, label: string) => string
  /** Picks and stores files, and returns how to reach them. */
  onFilesAdd?: PropertyFilesAdd
  /** The app's own rules: why a value can't be kept. */
  validate?: (property: PropertyDefinition, value: unknown) => string | null
  /** Opens the property's options for editing, from the end of its picker. */
  onOptionsEdit?: (property: PropertyDefinition) => void
  /**
   * Draws the value where it's a button that opens an editor: a choice, a date
   * or a color. `undefined` keeps ours. Typed values are fields of their own.
   */
  renderValue?: (
    property: PropertyDefinition,
    value: unknown
  ) => React.ReactNode
  /**
   * Mounted by a press on the value, such as a table's cell: its sheet is open
   * or its field has the cursor from the start.
   */
  startsOpen?: boolean
  /** The sheet closed, or the field let go with its value kept. */
  onClose?: () => void
  /** An editor of your own, or ours with more around it. */
  children?: React.ReactNode
}

type PropertyEditorController = Pick<
  PropertyEditorProps,
  | "onOptionCreate"
  | "onFilesAdd"
  | "onOptionsEdit"
  | "renderValue"
  | "startsOpen"
  | "onClose"
> & {
  /** With its type's settings in place. */
  property: PropertyDefinition
  /** As it is saved. */
  value: unknown
  /**
   * Checks a value, saves it and says under the field when either fails.
   * Whether it was kept.
   */
  save: (value: unknown) => boolean
  /** Why the last value wasn't kept, or didn't save. */
  error: string | null
  /** The id of that message. */
  errorId: string | undefined
}

const PropertyEditorContext =
  React.createContext<PropertyEditorController | null>(null)

/** The value being edited, and the way to save it, for an editor of your own. */
function usePropertyEditor(): PropertyEditorController {
  const editor = React.use(PropertyEditorContext)
  if (!editor) throw new Error("This part belongs inside a `PropertyEditor`.")
  return editor
}

function PropertyEditor({
  property: source,
  value,
  onValueChange,
  validate,
  children,
  ...options
}: PropertyEditorProps) {
  const types = usePropertyTypes()
  const format = usePropertyFormat()
  const id = React.useId()
  const property = resolveProperty(source)
  const [error, setError] = React.useState<string | null>(null)
  const definition = types.get(property.type)
  if (property.isReadOnly || definition?.isReadOnly)
    return (
      <View className="cn-properties-inset justify-center">
        {options.renderValue?.(property, value) ?? (
          <PropertyValue property={property} value={value} />
        )}
      </View>
    )

  function save(edited: unknown) {
    const next =
      edited === undefined
        ? undefined
        : normalizePropertyValue(property, edited, value, types)
    const problem =
      next === undefined
        ? format.labels.invalid(property.name)
        : (validatePropertyValue(property, next, types, format) ??
          validate?.(property, next) ??
          null)
    setError(problem)
    if (problem) return false
    const saving = onValueChange(next)
    // An app's handler may return anything, such as what a setter gives back.
    if (saving instanceof Promise)
      saving.catch((failure: unknown) =>
        setError(
          failure instanceof Error ? failure.message : format.labels.saveFailed
        )
      )
    return true
  }
  const editor: PropertyEditorController = {
    ...options,
    property,
    value,
    save,
    error,
    errorId: error ? id : undefined,
  }
  return (
    <PropertyEditorContext value={editor}>
      <View data-slot="properties-editor">
        {children ??
          (definition?.renderEditor ? (
            // Rows align to the top, so a shorter custom editor centres on the label here.
            <View className="min-h-(--density-36) justify-center">
              {definition.renderEditor({
                property,
                value,
                onValueChange: save,
              })}
            </View>
          ) : (
            <PropertyField />
          ))}
        {error && (
          <Text
            nativeID={id}
            accessibilityRole="alert"
            className="cn-properties-error"
          >
            {error}
          </Text>
        )}
      </View>
    </PropertyEditorContext>
  )
}

/** Whether an editor's sheet is open, from the start when a press mounted it. */
function useEditorOpen() {
  const { startsOpen = false, onClose } = usePropertyEditor()
  const [open, setOpen] = React.useState(startsOpen)
  return [
    open,
    (next: boolean) => {
      setOpen(next)
      if (!next) onClose?.()
    },
  ] as const
}

/** The editor of the property's own type. */
function PropertyField() {
  const { property } = usePropertyEditor()
  if (isChoiceProperty(property, usePropertyTypes()))
    return <PropertyChoiceEditor />
  switch (property.type) {
    case "date":
      return <PropertyDateEditor />
    case "date-time":
      return <PropertyDateTimeEditor />
    case "time":
      return <PropertyTimeEditor />
    case "phone":
      return <PropertyPhoneEditor />
    case "number":
    case "money":
      return <PropertyNumberEditor />
    case "color":
      return <PropertyColorEditor />
    case "files":
      return <PropertyFileEditor />
    case "checkbox":
    case "switch":
      return <PropertyToggleEditor />
    case "rating":
      return <PropertyRatingEditor />
    default:
      return <PropertyTextEditor />
  }
}

/** Files and pictures: added, previewed, reordered and removed. */
function PropertyFileEditor() {
  const { property, value, save, onFilesAdd } = usePropertyEditor()
  return (
    <PropertyFilesEditor
      property={property}
      value={value}
      onValueChange={save}
      onFilesAdd={onFilesAdd}
    />
  )
}

/** Yes or no, as a checkbox or a switch. */
function PropertyToggleEditor() {
  const { property, value, save } = usePropertyEditor()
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
          onCheckedChange={save}
        />
      ) : (
        <Checkbox
          accessibilityLabel={property.name}
          checked={value === true}
          onCheckedChange={save}
        />
      )}
    </View>
  )
}

/** A score out of the property's own steps. */
function PropertyRatingEditor() {
  const { property, value, save } = usePropertyEditor()
  return (
    <View className="cn-properties-inset justify-center">
      <Rating
        size="sm"
        max={readNumberSetting(property, "steps")}
        accessibilityLabel={property.name}
        value={typeof value === "number" ? value : 0}
        onValueCommitted={(score) => save(score || null)}
      />
    </View>
  )
}

/** The value as its own button, with its property's name for screen readers. */
function PropertyTrigger({
  property,
  value,
  onPress,
}: Pick<PropertyEditorProps, "property" | "value"> & { onPress: () => void }) {
  const { renderValue } = usePropertyEditor()
  const types = usePropertyTypes()
  const format = usePropertyFormat()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${property.name}: ${formatPropertyValue(property, value, types, format) || format.labels.empty}`}
      className="cn-properties-trigger justify-center"
      onPress={onPress}
    >
      {renderValue?.(property, value) ?? (
        <PropertyValue property={property} value={value} />
      )}
    </Pressable>
  )
}

function PropertyChoiceEditor() {
  const { property, value, save, onOptionCreate, onOptionsEdit } =
    usePropertyEditor()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = useEditorOpen()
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
            ...getPropertyChoices({
              property,
              selected,
              labels,
              staysOpen: isMultiple,
              onSelect: (key) =>
                save(togglePropertyOption(property, value, key)),
            }),
            ...(onOptionsEdit
              ? [
                  {
                    id: "edit",
                    label: undefined,
                    items: [
                      {
                        id: "edit-options",
                        label: labels.editOptions,
                        icon: <Settings2Icon />,
                        onSelect: () => onOptionsEdit(property),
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
    const isKept = save(togglePropertyOption(property, value, key))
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
              accessibilityLabel={labels.searchIn(property.name)}
              placeholder={labels.searchIn(property.name)}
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
                  {labels.create(label)}
                </Button>
              )}
              {onOptionsEdit && (
                <Button
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => {
                    setOpen(false)
                    onOptionsEdit(property)
                  }}
                >
                  <Settings2Icon />
                  {labels.editOptions}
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

/** A day or a range of them, with times where the property has them. */
function PropertyDateEditor() {
  const { property, value, save } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = useEditorOpen()
  const date = toPropertyDate(value)
  const start = date && parsePropertyDay(date.start)
  const end = date?.end ? parsePropertyDay(date.end) : null
  const hasTime = readSwitchSetting(property, "hasTime")
  const hasRange = readSwitchSetting(property, "hasRange")
  const hourCycle = readHourCycle(property)
  const startTime = readTime(date?.start)
  const endTime = readTime(date?.end)

  function write(
    from: Date,
    to: Date | null,
    times = { start: startTime, end: endTime }
  ) {
    const first = withTime(from, hasTime ? times.start : undefined)
    return save(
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
                  accessibilityLabel={labels.time(property.name)}
                  className="flex-1"
                  hourCycle={hourCycle}
                  value={startTime ?? ""}
                  onValueChange={(time) =>
                    write(start, end, { start: time, end: endTime })
                  }
                />
                {hasRange && end && (
                  <TimeInput
                    accessibilityLabel={labels.endTime(property.name)}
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
                    if (save(null)) setOpen(false)
                  }}
                >
                  {labels.clear}
                </Button>
              </View>
            )}
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

const datePatterns: Record<string, string> = {
  short: "MMM d",
  long: "MMMM d, yyyy",
  numeric: "M/d/yyyy",
}

const dateShapes: Record<string, Intl.DateTimeFormatOptions> = {
  short: { month: "short", day: "numeric" },
  long: { dateStyle: "long" },
  numeric: { dateStyle: "short" },
}

/** How the field writes and reads its date, in the reader's order. */
function getDatePattern(name: string, locale: string) {
  if (name === "iso") return "yyyy-MM-dd"
  return locale === DEFAULT_LOCALE
    ? (datePatterns[name] ?? "MMM d, yyyy")
    : getLocaleDateFormat(locale, dateShapes[name] ?? "day")
}

function readHourCycle(property: PropertyDefinition) {
  const cycle = readNumberSetting(property, "hourCycle")
  return cycle === 12 || cycle === 24 ? cycle : undefined
}

/** A day and its time, in the Date Picker's date and time mode. */
function PropertyDateTimeEditor() {
  const { property, value, error, save } = usePropertyEditor()
  const { labels, locale } = usePropertyFormat()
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
        aria-invalid={error !== null || undefined}
        placeholder={labels.empty}
        className="flex-1"
        format={getDatePattern(readTextSetting(property, "dateFormat"), locale)}
        hourCycle={readHourCycle(property)}
        value={day ?? undefined}
        onValueChange={(next) =>
          save(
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
function PropertyTimeEditor() {
  const { property, value, error, save } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const saved = typeof value === "string" ? value : ""
  return (
    <TimeInput
      accessibilityLabel={property.name}
      aria-invalid={error !== null || undefined}
      placeholder={labels.empty}
      className="cn-properties-time"
      hourCycle={readHourCycle(property)}
      step={readNumberSetting(property, "step")}
      value={saved}
      onValueChange={(time) => {
        if ((time ?? "") !== saved) save(time ?? null)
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
function PropertyPhoneEditor() {
  const { property, value, error, save } = usePropertyEditor()
  const { labels } = usePropertyFormat()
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
    if (number === (typeof value === "string" ? value : null) && error === null)
      return
    save(number)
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
    : labels.anotherCountry

  return (
    <View
      data-slot="properties-phone"
      className="cn-properties-phone flex-row items-center"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={labels.countryIs(label)}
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
        aria-invalid={error !== null || undefined}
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
            <DrawerTitle>{labels.country}</DrawerTitle>
            <Input
              accessibilityLabel={labels.searchCountries}
              placeholder={labels.searchCountries}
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
                  {labels.anotherCountry}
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
function PropertyColorEditor() {
  const { property, value, save } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = useEditorOpen()
  const saved = typeof value === "string" && value ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, flush, schedule } = useDelayedSave(save)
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
                  if (!save(null)) return
                  setDraft(null)
                  setOpen(false)
                }}
              >
                {labels.clear}
              </Button>
            )}
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

/** A number with its steppers. A run of steps is one save. */
function PropertyNumberEditor() {
  const { property, value, error, save, startsOpen, onClose } =
    usePropertyEditor()
  const { labels, locale } = usePropertyFormat()
  const saved = typeof value === "number" ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, schedule } = useDelayedSave(save)
  function commit(next: number | null) {
    setDraft(next)
    if (next === saved && error === null) cancel()
    else schedule(next)
  }
  const { suffix, ...control } = getNumberControl(property)
  const [isEditing, setIsEditing] = React.useState(startsOpen ?? false)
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
        locale={locale}
        value={draft}
        onValueChange={commit}
        steppers="end"
        onBlur={() => {
          setIsEditing(false)
          onClose?.()
        }}
        decrementLabel={labels.decrease(property.name)}
        incrementLabel={labels.increase(property.name)}
        endAddon={suffix !== "" ? <Text>{suffix}</Text> : undefined}
        accessibilityLabel={property.name}
        aria-invalid={error !== null || undefined}
        placeholder={labels.empty}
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
> = {
  email: "email-address",
  phone: "phone-pad",
  url: "url",
}

/** Text, a number of minutes, an address or a link, typed in place. */
function PropertyTextEditor() {
  const { property, value } = usePropertyEditor()
  // Its text is the field's own, so a new value starts it over.
  const settings = JSON.stringify(property.settings ?? {})
  return <PropertyTextField key={`${getInputText(value)}/${settings}`} />
}

function PropertyTextField() {
  const { property, value, error, save, startsOpen, onClose } =
    usePropertyEditor()
  const types = usePropertyTypes()
  const format = usePropertyFormat()
  const muted = useMutedColor()
  const raw = getInputText(value)
  const rest =
    property.type === "duration" && typeof value === "number"
      ? formatDuration(value, format)
      : raw
  const [text, setText] = React.useState(rest)
  const link = getPropertyLink(property.type, value)
  const isMultiline =
    property.type === "text" && readSwitchSetting(property, "isMultiline")
  function commit(entered: string) {
    if (entered === raw || entered === rest) {
      setText(rest)
      if (error !== null) save(value ?? null)
      onClose?.()
      return
    }
    if (save(parsePropertyInput(property, entered, types))) onClose?.()
  }
  return (
    <View className="flex-row items-center">
      {/* No frame at rest: a value is text until it is edited. */}
      <TextInput
        accessibilityLabel={property.name}
        aria-invalid={error !== null || undefined}
        autoFocus={startsOpen}
        value={text}
        placeholder={format.labels.empty}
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
  const { labels } = usePropertyFormat()
  const [hasFailed, setHasFailed] = React.useState(false)
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={
        link.startsWith("tel:")
          ? labels.call(property.name)
          : labels.open(property.name)
      }
      accessibilityHint={hasFailed ? labels.linkFailed : undefined}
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

export {
  PropertyChoiceEditor,
  PropertyColorEditor,
  PropertyDateEditor,
  PropertyDateTimeEditor,
  PropertyEditor,
  PropertyField,
  PropertyFileEditor,
  PropertyNumberEditor,
  PropertyPhoneEditor,
  PropertyRatingEditor,
  PropertyTextEditor,
  PropertyTimeEditor,
  PropertyToggleEditor,
  usePropertyEditor,
  type PropertyEditorController,
  type PropertyEditorProps,
}
