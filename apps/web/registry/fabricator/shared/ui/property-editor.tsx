"use client"

// One value, edited where it is read. A value from a set opens a searchable
// list, a date a calendar; text is typed in place and saved on Enter or blur.
// Whatever the type, a value is checked before it is saved, and a save that
// fails says so under the row.
import * as React from "react"

import { useDelayedSave } from "@/registry/bases/__base__/hooks/use-delayed-save"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import { getLocaleDateFormat } from "@/registry/bases/__base__/lib/date-locale"
import {
  defer,
  useDeferred,
  usePreload,
} from "@/registry/bases/__base__/lib/deferred"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { DEFAULT_LOCALE } from "@/registry/bases/__base__/lib/locale"
import {
  formatPhoneDigits,
  getPhoneCaret,
  getPhoneCountry,
  getPhoneFlag,
  PHONE_COUNTRIES,
  type PhoneCountry,
  readPhoneField,
  readPhoneInput,
  removePhoneDigit,
  toPhoneNumber,
} from "@/registry/bases/__base__/lib/phone-model"
import {
  formatDuration,
  getNumberControl,
  getNumberRatio,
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
} from "@/registry/bases/__base__/lib/property-model"
import {
  getPropertySwatches,
  getPropertyType,
  type PropertyDefinition,
  type PropertyTypeMap,
  readNumberSetting,
  readSwitchSetting,
  readTextSetting,
  resolveProperty,
} from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import { DatePicker } from "@/registry/bases/__base__/ui/date-picker"
import { usePreloadCalendar } from "@/registry/bases/__base__/ui/deferred-calendar"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  ControlCalendar,
  ControlCheckbox,
  ControlNumber,
  ControlOptions,
  ControlPanelContext,
  ControlPopover,
  ControlRangeCalendar,
  ControlSwitch,
  ControlValuePopover,
  useValuePopover,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  type PropertyFilesAdd,
  PropertyFilesEditor,
} from "@/registry/bases/__base__/ui/property-files"
import { getPropertyChoices } from "@/registry/bases/__base__/ui/property-icons"
import {
  PropertyMeter,
  PropertyValue,
  useToday,
} from "@/registry/bases/__base__/ui/property-value"
import { Rating } from "@/registry/bases/__base__/ui/rating"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"
import { TimeInput } from "@/registry/bases/__base__/ui/time-input"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type PropertyEditorProps = {
  property: PropertyDefinition
  value: unknown
  /** A promise that rejects is shown under the row, with its message. */
  onValueChange: (value: unknown) => void | Promise<void>
  /** Makes an option from typed text and returns its value. */
  onOptionCreate?: (property: PropertyDefinition, label: string) => string
  /** Stores files and returns how to reach them. */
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
  /** An editor of your own, or ours with more around it. */
  children?: React.ReactNode
}

type PropertyEditorController = Pick<
  PropertyEditorProps,
  "onOptionCreate" | "onFilesAdd" | "onOptionsEdit" | "renderValue"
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
  /** The id of that message, for the field's `aria-describedby`. */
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
      <span className="cn-properties-inset flex">
        {options.renderValue?.(property, value) ?? (
          <PropertyValue property={property} value={value} />
        )}
      </span>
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
      <div data-slot="properties-editor" className="flex min-w-0 flex-col">
        {children ?? <PropertyField />}
        {error && (
          <p id={id} role="alert" className="cn-properties-error">
            {error}
          </p>
        )}
      </div>
    </PropertyEditorContext>
  )
}

/** A day with its time is typed or picked; a range is picked on a calendar. */
function isMomentField(property: PropertyDefinition) {
  return (
    readSwitchSetting(property, "hasTime") &&
    !readSwitchSetting(property, "hasRange")
  )
}

/**
 * What a property's editor opens: a list, a calendar, a color picker, or
 * nothing, when it is a field of its own.
 */
function getPropertyPanelLayout(
  property: PropertyDefinition,
  types?: PropertyTypeMap
) {
  if (getPropertyType(property.type, types).renderEditor) return "field"
  if (isChoiceProperty(property, types)) return "picker"
  if (property.type === "date" && !isMomentField(property)) return "calendar"
  return property.type === "color" ? "color" : "field"
}

/** The editor of the property's own type. */
function PropertyField() {
  const { property, value, save } = usePropertyEditor()
  const types = usePropertyTypes()
  const renderEditor = types.get(property.type)?.renderEditor
  if (renderEditor)
    return renderEditor({ property, value, onValueChange: save })
  if (isChoiceProperty(property, types)) return <PropertyChoiceEditor />
  switch (property.type) {
    case "date":
      return isMomentField(property) ? (
        <PropertyDateTimeEditor />
      ) : (
        <PropertyDateEditor />
      )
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
  const Control =
    property.type === "switch" ||
    readTextSetting(property, "display") === "switch"
      ? ControlSwitch
      : ControlCheckbox
  return (
    <span className="cn-properties-inset flex">
      <Control
        label={property.name}
        checked={value === true}
        onCheckedChange={save}
      />
    </span>
  )
}

/** A score out of the property's own steps. */
function PropertyRatingEditor() {
  const { property, value, save } = usePropertyEditor()
  return (
    <span className="cn-properties-inset flex">
      <Rating
        size="sm"
        max={readNumberSetting(property, "steps")}
        aria-label={property.name}
        value={typeof value === "number" ? value : 0}
        onValueCommitted={(score) => save(score || null)}
      />
    </span>
  )
}

/** The value as its own button, with its property's name for screen readers. */
function PropertyTriggerText({
  property,
  value,
}: {
  property: PropertyDefinition
  value: unknown
}) {
  const { renderValue } = usePropertyEditor()
  return (
    <>
      <span className="sr-only">{property.name}: </span>
      {renderValue?.(property, value) ?? (
        <PropertyValue property={property} value={value} />
      )}
    </>
  )
}

function PropertyChoiceEditor() {
  const {
    property,
    value,
    save: onSave,
    onOptionCreate,
    onOptionsEdit,
  } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = useValuePopover()
  const selected = readPropertyKeys(value)
  const isMultiple = isMultiProperty(property)
  const canCreate =
    !!onOptionCreate && readSwitchSetting(property, "canCreateOptions")
  function select(key: string) {
    if (onSave(togglePropertyOption(property, value, key)) && !isMultiple)
      setOpen(false)
  }
  return (
    <ControlValuePopover
      label={property.name}
      open={open}
      onOpenChange={setOpen}
      layout="picker"
      trigger={<PropertyTriggerText property={property} value={value} />}
    >
      <ControlOptions
        label={property.name}
        placeholder={labels.searchIn(property.name)}
        selected={selected}
        options={getPropertyChoices(property, selected, labels)}
        onSelect={select}
        onCreate={
          canCreate
            ? (label) => select(onOptionCreate(property, label))
            : undefined
        }
        action={
          onOptionsEdit
            ? {
                label: labels.editOptions,
                icon: (
                  <IconPlaceholder
                    lucide="Settings2Icon"
                    tabler="IconAdjustmentsHorizontal"
                    hugeicons="Settings05Icon"
                    phosphor="SlidersHorizontalIcon"
                    remixicon="RiEqualizerLine"
                  />
                ),
                onSelect: () => {
                  setOpen(false)
                  onOptionsEdit(property)
                },
              }
            : undefined
        }
      />
    </ControlValuePopover>
  )
}

/** "14:30" of a saved time; empty for a day. */
function readTime(value: string | null | undefined) {
  return value?.match(/T(\d{2}:\d{2})/)?.[1]
}

function withTime(day: Date, time: string | undefined) {
  return time ? `${toPropertyDay(day)}T${time}` : toPropertyDay(day)
}

function PropertyDateEditor() {
  const { property, value, save: onSave } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = useValuePopover()
  usePreloadCalendar()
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
    <ControlValuePopover
      label={property.name}
      open={open}
      onOpenChange={setOpen}
      layout="calendar"
      trigger={<PropertyTriggerText property={property} value={value} />}
    >
      {hasRange ? (
        <ControlRangeCalendar
          label={property.name}
          start={start}
          end={end}
          onSelect={(from, to) => write(from, to)}
        />
      ) : (
        <ControlCalendar
          label={property.name}
          value={start}
          onSelect={(next) => {
            if (write(next, null) && !hasTime) setOpen(false)
          }}
        />
      )}
      {hasTime && start && (
        <div className="cn-properties-times flex items-center">
          <TimeInput
            aria-label={labels.time(property.name)}
            hourCycle={hourCycle}
            value={startTime ?? ""}
            onValueChange={(time) =>
              write(start, end, { start: time, end: endTime })
            }
          />
          {hasRange && end && (
            <TimeInput
              aria-label={labels.endTime(property.name)}
              hourCycle={hourCycle}
              value={endTime ?? ""}
              onValueChange={(time) =>
                write(start, end, { start: startTime, end: time })
              }
            />
          )}
        </div>
      )}
      {/* Actions stack under the calendar, one per row, so they never
          widen it. */}
      {date && !property.required && (
        <div className="cn-properties-date-actions flex flex-col">
          <Button
            variant="ghost"
            size="sm"
            className="cn-properties-clear"
            onClick={() => {
              if (onSave(null)) setOpen(false)
            }}
          >
            {labels.clear}
          </Button>
        </div>
      )}
    </ControlValuePopover>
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
  const { property, value, errorId, save: onSave } = usePropertyEditor()
  const { labels, locale } = usePropertyFormat()
  const now = useToday()
  const id = React.useId()
  const date = toPropertyDate(value)
  const day = date ? parsePropertyDay(date.start) : null
  const isOverdue =
    readSwitchSetting(property, "isDue") && isPropertyOverdue(value, now)
  return (
    <div
      data-overdue={isOverdue || undefined}
      className="cn-properties-date-picker flex min-w-0"
    >
      {/* The name reads as the label, then the date it shows. */}
      <span id={`${id}-name`} hidden>
        {property.name}
      </span>
      <DatePicker
        hasTime
        id={id}
        aria-labelledby={`${id}-name ${id}`}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        placeholder={labels.empty}
        format={getDatePattern(readTextSetting(property, "dateFormat"), locale)}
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
    </div>
  )
}

/** A time of day, typed or picked from the Time Input's wheel. */
function PropertyTimeEditor() {
  const { property, value, errorId, save: onSave } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const saved = typeof value === "string" ? value : ""
  return (
    <TimeInput
      className="cn-properties-time"
      aria-label={property.name}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
      placeholder={labels.empty}
      data-escape="undo"
      hourCycle={readHourCycle(property)}
      step={readNumberSetting(property, "step")}
      value={saved}
      onValueChange={(time) => {
        if ((time ?? "") !== saved) onSave(time ?? null)
      }}
    />
  )
}

/**
 * A phone number: the country's flag and dial code open a list of countries,
 * and the number is grouped the country's way as it is typed. It is saved as
 * E.164 on Enter or on leaving the field.
 */
function PropertyPhoneEditor() {
  const { property, value, errorId, save: onSave } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const stored = readPhoneField(value, getPhoneOptions(property).defaultCountry)
  const [country, setCountry] = React.useState(stored.country)
  const [text, setText] = React.useState(stored.text)
  const [seen, setSeen] = React.useState(value)
  const [open, setOpen] = React.useState(false)
  const input = React.useRef<HTMLInputElement>(null)
  const caret = React.useRef<number | null>(null)
  const isEscaping = React.useRef(false)
  if (seen !== value) {
    setSeen(value)
    setCountry(stored.country)
    setText(stored.text)
  }
  React.useLayoutEffect(() => {
    if (caret.current === null || !input.current) return
    input.current.setSelectionRange(caret.current, caret.current)
    caret.current = null
  })
  const link = getPropertyLink("phone", value)

  function show(raw: string, caretDigits: number, from: PhoneCountry | null) {
    const next = readPhoneInput(raw, from)
    const switched = next.country !== from
    setCountry(next.country)
    setText(next.text)
    caret.current = switched
      ? next.text.length
      : getPhoneCaret(next.text, caretDigits)
  }

  function commit(
    next = country,
    digits = readPhoneInput(text, country).digits
  ) {
    const number = digits ? toPhoneNumber(next, digits) : null
    if (number === (typeof value === "string" ? value : null) && !errorId)
      return
    onSave(number)
  }

  function revert() {
    setCountry(stored.country)
    setText(stored.text)
    if (errorId) onSave(value ?? null)
  }

  const label = country
    ? `${country.name}, +${country.dial}`
    : labels.anotherCountry

  return (
    <div
      data-slot="properties-phone"
      data-empty={text ? undefined : ""}
      className="cn-properties-phone relative flex min-w-0 items-center"
    >
      <ControlPopover
        label={labels.country}
        triggerLabel={labels.countryIs(label)}
        open={open}
        onOpenChange={setOpen}
        isRaised
        layout="picker"
        className="cn-properties-phone-country"
        trigger={
          <>
            <span aria-hidden="true" className="cn-properties-flag">
              {country ? getPhoneFlag(country.code) : "🌐"}
            </span>
            <span className="tabular-nums">+{country ? country.dial : ""}</span>
          </>
        }
      >
        <ControlOptions
          label={labels.country}
          placeholder={labels.searchCountries}
          selected={[country?.code ?? "other"]}
          options={[
            ...[...PHONE_COUNTRIES]
              .sort((left, right) => left.name.localeCompare(right.name))
              .map((entry) => ({
                value: entry.code,
                label: entry.name,
                detail: `+${entry.dial}`,
                keywords: `+${entry.dial} ${entry.dial}`,
                icon: (
                  <span aria-hidden="true" className="cn-properties-flag">
                    {getPhoneFlag(entry.code)}
                  </span>
                ),
              })),
            {
              value: "other",
              label: labels.anotherCountry,
              detail: "+",
              icon: (
                <span aria-hidden="true" className="cn-properties-flag">
                  🌐
                </span>
              ),
            },
          ]}
          onSelect={(code) => {
            const next = getPhoneCountry(code) ?? null
            const digits = readPhoneInput(text, country).digits
            const moved = next
              ? digits
              : // Another country keeps the dial code in the field.
                `${country?.dial ?? ""}${digits}`
            setOpen(false)
            setCountry(next)
            setText(
              next
                ? formatPhoneDigits(moved, next.pattern)
                : readPhoneInput(`+${moved}`, null).text
            )
            if (moved) commit(next, moved)
            requestAnimationFrame(() => input.current?.focus())
          }}
        />
      </ControlPopover>
      <Input
        ref={input}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        aria-label={property.name}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        data-escape="undo"
        data-link={link ? "" : undefined}
        placeholder={
          country ? formatPhoneDigits(country.example, country.pattern) : "+"
        }
        value={text}
        className="cn-properties-input cn-properties-phone-input"
        onChange={(event) => {
          const field = event.currentTarget
          const before = field.value.slice(
            0,
            field.selectionStart ?? field.value.length
          )
          show(field.value, before.replace(/\D/g, "").length, country)
        }}
        onKeyDown={(event) => {
          if (isImeComposing(event.nativeEvent)) return
          const field = event.currentTarget
          if (
            event.key === "Backspace" &&
            field.selectionStart === field.selectionEnd
          ) {
            const removed = removePhoneDigit(
              field.value,
              field.selectionStart ?? 0
            )
            if (removed) {
              event.preventDefault()
              show(removed.text, removed.caretDigits, country)
            }
          }
          if (event.key === "Escape") {
            event.stopPropagation()
            isEscaping.current = true
            field.blur()
          }
          if (event.key === "Enter") {
            event.preventDefault()
            field.blur()
          }
        }}
        onBlur={() => {
          if (isEscaping.current) {
            isEscaping.current = false
            revert()
            return
          }
          commit()
        }}
      />
      {link && <PropertyOpenLink property={property} link={link} />}
    </div>
  )
}

const colorPickerFile = defer(
  () => import("@/registry/bases/__base__/ui/color-picker")
)

/** A color, picked anywhere or from the ones the property offers. */
function PropertyColorEditor() {
  const { property, value, save: onSave } = usePropertyEditor()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = useValuePopover()
  // In a table's cell the panel around it is open already, and it's asked for
  // as it's drawn.
  const isInPanel = React.use(ControlPanelContext) !== null
  usePreload(colorPickerFile)
  const picker = useDeferred(colorPickerFile, open || isInPanel)
  const saved = typeof value === "string" && value ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, flush, schedule } = useDelayedSave(onSave)
  return (
    <ControlValuePopover
      label={property.name}
      open={open && picker !== null}
      onOpenChange={(next) => {
        if (!next) flush()
        setOpen(next)
      }}
      layout="color"
      trigger={<PropertyTriggerText property={property} value={draft} />}
    >
      <div className="cn-properties-color flex flex-col">
        {picker ? (
          <picker.ColorPicker
            value={draft ?? undefined}
            swatches={getPropertySwatches(property)}
            onValueChange={(_, { hex }) => {
              setDraft(hex)
              schedule(hex)
            }}
          />
        ) : (
          <Skeleton className="cn-properties-color-loading" />
        )}
        {draft && !property.required && (
          <Button
            variant="ghost"
            size="sm"
            className="cn-properties-color-clear"
            onClick={() => {
              cancel()
              if (!onSave(null)) return
              setDraft(null)
              setOpen(false)
            }}
          >
            {labels.clear}
          </Button>
        )}
      </div>
    </ControlValuePopover>
  )
}

/** A number with its steppers. A run of steps is one save. */
function PropertyNumberEditor() {
  const { property, value, errorId, save: onSave } = usePropertyEditor()
  const saved = typeof value === "number" ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  // Starts the field over, which is the one way to drop what is typed in it.
  const [revision, setRevision] = React.useState(0)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, flush, schedule } = useDelayedSave(onSave)

  return (
    <div
      onBlur={(event) => {
        // Leaving the field ends the run of steps.
        if (!event.currentTarget.contains(event.relatedTarget)) flush()
      }}
      data-negative={
        (property.type === "money" && draft !== null && draft < 0) || undefined
      }
      className="cn-properties-money flex w-full min-w-0 items-center"
    >
      <ControlNumber
        key={revision}
        {...getNumberControl(property)}
        label={property.name}
        value={draft}
        isInvalid={!!errorId}
        describedBy={errorId}
        onValueChange={setDraft}
        onValueCommit={(next) => {
          if (next === saved && !errorId) cancel()
          else schedule(next)
        }}
        onEscape={() => {
          cancel()
          setDraft(saved)
          setRevision(revision + 1)
          if (errorId) onSave(saved)
        }}
      />
      {draft !== null && (
        <span className="cn-properties-meter">
          <PropertyMeter
            display={readTextSetting(property, "display")}
            ratio={getNumberRatio(property, draft)}
          />
        </span>
      )}
    </div>
  )
}

function getInputText(value: unknown) {
  if (Array.isArray(value))
    return value.filter((entry) => typeof entry === "string").join(", ")
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : ""
}

/** Text, a number of minutes, an address or a link, typed in place. */
function PropertyTextEditor() {
  const { property, value } = usePropertyEditor()
  // Its text is the field's own, so a new value starts it over.
  const settings = JSON.stringify(property.settings ?? {})
  return <PropertyTextField key={`${getInputText(value)}/${settings}`} />
}

function PropertyTextField() {
  const { property, value, errorId, save: onSave } = usePropertyEditor()
  const format = usePropertyFormat()
  const types = usePropertyTypes()
  const raw = getInputText(value)
  const text =
    property.type === "duration" && typeof value === "number"
      ? formatDuration(value, format)
      : raw
  const link = getPropertyLink(property.type, value)
  const isEscaping = React.useRef(false)

  function commit(input: HTMLInputElement | HTMLTextAreaElement) {
    const isCancelled = isEscaping.current
    isEscaping.current = false
    if (isCancelled || input.value === text || input.value === raw) {
      input.value = text
      if (errorId) onSave(value ?? null)
      return
    }
    onSave(parsePropertyInput(property, input.value, types))
  }
  const field = {
    "aria-label": property.name,
    "aria-invalid": errorId ? true : undefined,
    "aria-describedby": errorId,
    "data-escape": "undo",
    defaultValue: text,
    placeholder: format.labels.empty,
    onKeyDown: (
      event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      if (isImeComposing(event.nativeEvent)) return
      if (event.key === "Escape") {
        event.stopPropagation()
        isEscaping.current = true
        event.currentTarget.blur()
      }
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault()
        event.currentTarget.blur()
      }
    },
  }
  return (
    <div className="relative flex min-w-0 items-center">
      {property.type === "text" &&
      readSwitchSetting(property, "isMultiline") ? (
        <Textarea
          {...field}
          rows={1}
          className="cn-properties-textarea field-sizing-content resize-none"
          onBlur={(event) => commit(event.target)}
        />
      ) : (
        <Input
          {...field}
          inputMode={
            getPropertyTableType(property.type, types) === "number" &&
            property.type !== "duration"
              ? "decimal"
              : property.type === "email"
                ? "email"
                : property.type === "phone"
                  ? "tel"
                  : property.type === "url"
                    ? "url"
                    : undefined
          }
          data-link={link ? "" : undefined}
          className="cn-properties-input"
          onBlur={(event) => commit(event.target)}
        />
      )}
      {link && <PropertyOpenLink property={property} link={link} />}
    </div>
  )
}

/** Opens a link value: an address, a mail or a call. */
function PropertyOpenLink({
  property,
  link,
  className,
}: {
  property: PropertyDefinition
  link: string
  className?: string
}) {
  const { labels } = usePropertyFormat()
  const isCall = link.startsWith("tel:")
  return (
    <a
      href={link}
      target={/^https?:/.test(link) ? "_blank" : undefined}
      rel="noreferrer"
      aria-label={
        isCall ? labels.call(property.name) : labels.open(property.name)
      }
      data-slot="properties-open"
      className={className ?? "cn-properties-open absolute inset-y-0 my-auto"}
    >
      {isCall ? (
        <IconPlaceholder
          lucide="PhoneIcon"
          tabler="IconPhone"
          hugeicons="Call02Icon"
          phosphor="PhoneIcon"
          remixicon="RiPhoneLine"
        />
      ) : (
        <IconPlaceholder
          lucide="ArrowUpRightIcon"
          tabler="IconArrowUpRight"
          hugeicons="ArrowUpRightIcon"
          phosphor="ArrowUpRightIcon"
          remixicon="RiArrowRightUpLine"
        />
      )}
    </a>
  )
}

export {
  getPropertyChoices as getChoices,
  getPropertyPanelLayout,
  PropertyChoiceEditor,
  PropertyColorEditor,
  PropertyDateEditor,
  PropertyDateTimeEditor,
  PropertyEditor,
  PropertyField,
  PropertyFileEditor,
  PropertyNumberEditor,
  PropertyOpenLink,
  PropertyPhoneEditor,
  PropertyRatingEditor,
  PropertyTextEditor,
  PropertyTimeEditor,
  PropertyToggleEditor,
  usePropertyEditor,
  type PropertyEditorController,
  type PropertyEditorProps,
}
