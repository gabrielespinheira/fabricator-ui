"use client"

// One value, edited where it is read. A value from a set opens a searchable
// list, a date a calendar; text is typed in place and saved on Enter or blur.
// Whatever the type, a value is checked before it is saved, and a save that
// fails says so under the row.
import * as React from "react"

import { useDelayedSave } from "@/registry/bases/__base__/hooks/use-delayed-save"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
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
  getChoiceGroups,
  getNumberControl,
  getNumberRatio,
  getPhoneOptions,
  getPropertyLink,
  getPropertyTableType,
  isChoiceProperty,
  isMultiProperty,
  isPropertyOverdue,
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
  type PropertyDefinition,
  readNumberSetting,
  readSwitchSetting,
  readTextSetting,
  resolveProperty,
} from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ColorPicker } from "@/registry/bases/__base__/ui/color-picker"
import { DatePicker } from "@/registry/bases/__base__/ui/date-picker"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  ControlCalendar,
  ControlCheckbox,
  ControlNumber,
  ControlOptions,
  ControlPopover,
  ControlRangeCalendar,
  ControlSwitch,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  type PropertyFilesAdd,
  PropertyFilesEditor,
} from "@/registry/bases/__base__/ui/property-files"
import {
  PropertyAvatar,
  PropertyMark,
} from "@/registry/bases/__base__/ui/property-icons"
import {
  PropertyMeter,
  PropertyValue,
  useToday,
} from "@/registry/bases/__base__/ui/property-value"
import { Rating } from "@/registry/bases/__base__/ui/rating"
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
}

type PropertyFieldProps = Omit<PropertyEditorProps, "onValueChange"> & {
  errorId: string | undefined
  /** Whether the value was kept. */
  onSave: (value: unknown) => boolean
}

function PropertyEditor({ property: source, ...props }: PropertyEditorProps) {
  const types = usePropertyTypes()
  const id = React.useId()
  const property = resolveProperty(source)
  const { value, onValueChange, validate } = props
  const [error, setError] = React.useState<string | null>(null)
  const definition = types.get(property.type)
  if (property.isReadOnly || definition?.isReadOnly)
    return (
      <span className="cn-properties-inset flex">
        <PropertyValue property={property} value={value} />
      </span>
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
  const field: PropertyFieldProps = {
    ...props,
    property,
    errorId: error ? id : undefined,
    onSave: save,
  }
  return (
    <div data-slot="properties-editor" className="flex min-w-0 flex-col">
      {definition?.renderEditor ? (
        definition.renderEditor({ property, value, onValueChange: save })
      ) : (
        <PropertyField {...field} />
      )}
      {error && (
        <p id={id} role="alert" className="cn-properties-error">
          {error}
        </p>
      )}
    </div>
  )
}

function PropertyField(props: PropertyFieldProps) {
  const { property, value, onSave } = props
  if (isChoiceProperty(property, usePropertyTypes()))
    return <PropertyChoiceEditor {...props} />
  switch (property.type) {
    case "date":
      return readSwitchSetting(property, "hasTime") &&
        !readSwitchSetting(property, "hasRange") ? (
        <PropertyDateTimeEditor {...props} />
      ) : (
        <PropertyDateEditor {...props} />
      )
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
            onCheckedChange={onSave}
          />
        </span>
      )
    }
    case "rating":
      return (
        <span className="cn-properties-inset flex">
          <Rating
            size="sm"
            max={readNumberSetting(property, "steps")}
            aria-label={property.name}
            value={typeof value === "number" ? value : 0}
            onValueCommitted={(score) => onSave(score || null)}
          />
        </span>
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

/** The value as its own button, with its property's name for screen readers. */
function PropertyTriggerText({
  property,
  value,
}: Pick<PropertyFieldProps, "property" | "value">) {
  return (
    <>
      <span className="sr-only">{property.name}: </span>
      <PropertyValue property={property} value={value} />
    </>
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
  const selected = readPropertyKeys(value)
  const isMultiple = isMultiProperty(property)
  const canCreate =
    !!onOptionCreate && readSwitchSetting(property, "canCreateOptions")
  function select(key: string) {
    if (onSave(togglePropertyOption(property, value, key)) && !isMultiple)
      setOpen(false)
  }
  return (
    <ControlPopover
      label={property.name}
      triggerLabel={null}
      open={open}
      onOpenChange={setOpen}
      isRaised
      className="cn-properties-trigger"
      layout="picker"
      trigger={<PropertyTriggerText property={property} value={value} />}
    >
      <ControlOptions
        label={property.name}
        placeholder={`Search ${property.name.toLowerCase()}…`}
        selected={selected}
        options={getChoices(property, selected)}
        onSelect={select}
        onCreate={
          canCreate
            ? (label) => select(onOptionCreate(property, label))
            : undefined
        }
        action={
          onOptionsEdit
            ? {
                label: "Edit options",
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
    </ControlPopover>
  )
}

/** The options a picker offers: archived ones only where a value still uses them. */
function getChoices(property: PropertyDefinition, selected: readonly string[]) {
  const offered = (property.options ?? []).filter(
    ({ value, isArchived }) => !isArchived || selected.includes(value)
  )
  return getChoiceGroups(offered).flatMap(({ name, options }) =>
    options.map((option) => ({
      value: option.value,
      label: option.label,
      group: name ?? undefined,
      icon:
        property.type === "person" ? (
          <PropertyAvatar person={option} />
        ) : (
          <PropertyMark mark={option} />
        ),
    }))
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
    <ControlPopover
      label={property.name}
      triggerLabel={null}
      open={open}
      onOpenChange={setOpen}
      isRaised
      className="cn-properties-trigger"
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
            aria-label={`${property.name} time`}
            hourCycle={hourCycle}
            value={startTime ?? ""}
            onValueChange={(time) =>
              write(start, end, { start: time, end: endTime })
            }
          />
          {hasRange && end && (
            <TimeInput
              aria-label={`${property.name} end time`}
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
            Clear
          </Button>
        </div>
      )}
    </ControlPopover>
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
  errorId,
  onSave,
}: PropertyFieldProps) {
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
        placeholder="Empty"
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
    </div>
  )
}

/** A time of day, typed or picked from the Time Input's wheel. */
function PropertyTimeEditor({
  property,
  value,
  errorId,
  onSave,
}: PropertyFieldProps) {
  const saved = typeof value === "string" ? value : ""
  return (
    <TimeInput
      className="cn-properties-time"
      aria-label={property.name}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
      placeholder="Empty"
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
function PropertyPhoneEditor({
  property,
  value,
  errorId,
  onSave,
}: PropertyFieldProps) {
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
    : "Another country"

  return (
    <div
      data-slot="properties-phone"
      data-empty={text ? undefined : ""}
      className="cn-properties-phone relative flex min-w-0 items-center"
    >
      <ControlPopover
        label="Country"
        triggerLabel={`Country: ${label}`}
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
          label="Country"
          placeholder="Search countries…"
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
              label: "Another country",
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
    <ControlPopover
      label={property.name}
      triggerLabel={null}
      open={open}
      onOpenChange={(next) => {
        if (!next) flush()
        setOpen(next)
      }}
      isRaised
      className="cn-properties-trigger"
      layout="color"
      trigger={<PropertyTriggerText property={property} value={draft} />}
    >
      <div className="cn-properties-color flex flex-col">
        <ColorPicker
          value={draft ?? undefined}
          swatches={getPropertySwatches(property)}
          onValueChange={(_, { hex }) => {
            setDraft(hex)
            schedule(hex)
          }}
        />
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
            Clear
          </Button>
        )}
      </div>
    </ControlPopover>
  )
}

/** A number with its steppers. A run of steps is one save. */
function PropertyNumberEditor({
  property,
  value,
  errorId,
  onSave,
}: PropertyFieldProps) {
  const saved = typeof value === "number" ? value : null
  const [draft, setDraft] = React.useState(saved)
  const [seen, setSeen] = React.useState(saved)
  // Starts the field over, which is the one way to drop what is typed in it.
  const [revision, setRevision] = React.useState(0)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(saved)
  }
  const { cancel, schedule } = useDelayedSave(onSave)

  return (
    <div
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

function PropertyTextEditor({
  property,
  value,
  errorId,
  onSave,
}: PropertyFieldProps) {
  const types = usePropertyTypes()
  const raw = getInputText(value)
  const text =
    property.type === "duration" && typeof value === "number"
      ? formatDuration(value)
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
    placeholder: "Empty",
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
}: {
  property: PropertyDefinition
  link: string
}) {
  const isCall = link.startsWith("tel:")
  return (
    <a
      href={link}
      target={/^https?:/.test(link) ? "_blank" : undefined}
      rel="noreferrer"
      aria-label={
        isCall
          ? `Call ${property.name.toLowerCase()}`
          : `Open ${property.name.toLowerCase()}`
      }
      data-slot="properties-open"
      className="cn-properties-open absolute inset-y-0 my-auto"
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

export { getChoices, PropertyEditor, type PropertyEditorProps }
