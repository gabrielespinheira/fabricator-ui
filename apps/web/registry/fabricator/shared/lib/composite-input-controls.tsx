"use client"

// The controls built into Input's editors: the calling code, the password
// reveal, the number steps and the textarea grip.
import * as React from "react"
import { cn } from "cn"

import { useMessages } from "@/registry/bases/__base__/lib/composite-context"
import {
  getResizeKeyValue,
  resizeWithin,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  ownTouch,
  usePointer,
} from "@/registry/bases/__base__/lib/composite-pointer"
import { InputGroupButton } from "@/registry/bases/__base__/ui/input-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export type Country = {
  /** The calling code, such as `+351`. */
  code: string
  label: string
  /** Groups its digits. Defaults to the field's own `mask`. */
  mask?: string
  /** Tells apart two countries with one code. Without it, the code does. */
  id?: string
}

export type PhoneOptions = {
  /** Groups the digits, one for each `#`. */
  mask?: string
  countryCodes?: readonly Country[]
  /** The `id` or `code` of the chosen country. */
  countryCode?: string
  defaultCountryCode?: string
  countryCodeName?: string
  /** From the picker, or from a whole number typed or pasted. */
  onCountryCodeChange?: (code: string) => void
}

export function getCountryId({ id, code }: Country) {
  return id ?? code
}

export function CountryPicker({
  countries = [],
  country,
  name,
  onChange,
  disabled,
  readOnly,
  form,
}: {
  countries?: readonly Country[]
  country: Country
  name?: string
  onChange: (id: string) => void
} & Pick<React.ComponentProps<"input">, "disabled" | "readOnly" | "form">) {
  const messages = useMessages()
  const current = getCountryId(country)
  return (
    <span
      data-slot="composite-country-picker"
      className="relative flex h-(--density-24) items-center gap-(--density-4) rounded-(--radius-addon) tabular-nums has-focus-visible:ring-1 has-focus-visible:ring-ring"
    >
      <span
        // The list below reads it out when there is one.
        aria-hidden={!readOnly || undefined}
        dir="ltr"
      >
        {country.code}
      </span>
      {readOnly ? (
        <input
          type="hidden"
          name={name}
          value={current}
          form={form}
          disabled={disabled}
        />
      ) : (
        <>
          <IconPlaceholder
            lucide="ChevronDownIcon"
            tabler="IconChevronDown"
            hugeicons="ArrowDown01Icon"
            phosphor="CaretDownIcon"
            remixicon="RiArrowDownSLine"
            aria-hidden="true"
            className="size-(--density-icon-14) [stroke-width:var(--density-icon-stroke-14)]"
          />
          <select
            aria-label={messages.countryCode}
            className="absolute inset-0 size-full cursor-pointer text-base opacity-0 disabled:cursor-not-allowed"
            value={current}
            name={name}
            disabled={disabled}
            form={form}
            onChange={(event) => onChange(event.currentTarget.value)}
          >
            {countries.map((option) => {
              const id = getCountryId(option)
              return (
                <option
                  key={id}
                  value={id}
                  ref={(node) => {
                    // A native form reset otherwise selects the first option
                    // even when React keeps the current controlled value.
                    if (node) node.defaultSelected = id === current
                  }}
                >
                  {option.label} ({option.code})
                </option>
              )
            })}
          </select>
        </>
      )}
    </span>
  )
}

// Touch gets a larger target without moving the field's text.
const touchTarget = cn("pointer-coarse:size-9")

export function PasswordToggle({
  visible,
  disabled,
  toggle,
}: {
  visible: boolean
  disabled?: boolean
  toggle: () => void
}) {
  const messages = useMessages()
  return (
    <InputGroupButton
      size="icon-xs"
      className={touchTarget}
      aria-label={visible ? messages.hidePassword : messages.showPassword}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={toggle}
    >
      {visible ? (
        <IconPlaceholder
          lucide="EyeOffIcon"
          tabler="IconEyeClosed"
          hugeicons="ViewOffIcon"
          phosphor="EyeSlashIcon"
          remixicon="RiEyeOffLine"
        />
      ) : (
        <IconPlaceholder
          lucide="EyeIcon"
          tabler="IconEye"
          hugeicons="EyeIcon"
          phosphor="EyeIcon"
          remixicon="RiEyeLine"
        />
      )}
    </InputGroupButton>
  )
}

function stepNumber(field: HTMLInputElement | null, direction: number) {
  if (!field || field.matches(":disabled") || field.readOnly) return
  // A held button stops at the limit instead of overshooting.
  if (
    field.value &&
    ((direction < 0 && field.min && field.valueAsNumber <= Number(field.min)) ||
      (direction > 0 && field.max && field.valueAsNumber >= Number(field.max)))
  )
    return
  const previous = field.value
  if (field.step === "any") {
    // The DOM step methods throw for "any". Keep the fractional part.
    field.valueAsNumber = resizeWithin(
      (field.valueAsNumber || 0) + direction,
      field.min ? Number(field.min) : -Infinity,
      field.max ? Number(field.max) : Infinity
    )
  } else {
    field.stepUp(direction)
  }
  // Use the same change path for native stepping, typing and button presses.
  if (field.value !== previous)
    field.dispatchEvent(new Event("input", { bubbles: true }))
}

// Holding a step button repeats after a pause, like a native spinner.
function useRepeat(step: () => void) {
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const hasRepeated = React.useRef(false)
  const stop = React.useCallback(() => clearTimeout(timer.current), [])
  React.useEffect(() => stop, [stop])
  return {
    onPointerDown(event: React.PointerEvent) {
      if (event.button !== 0) return
      hasRepeated.current = false
      stop()
      const tick = (delay: number) => {
        timer.current = setTimeout(() => {
          hasRepeated.current = true
          step()
          tick(60)
        }, delay)
      }
      tick(400)
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick() {
      // The release after a hold already stepped.
      if (hasRepeated.current) hasRepeated.current = false
      else step()
    },
  }
}

export function NumberSteps({
  input,
  disabled,
  atMin,
  atMax,
}: {
  input: React.RefObject<HTMLInputElement | null>
  disabled?: boolean
  atMin: boolean
  atMax: boolean
}) {
  const messages = useMessages()
  const less = useRepeat(() => stepNumber(input.current, -1))
  const more = useRepeat(() => stepNumber(input.current, 1))
  const step = cn(
    "aria-disabled:cursor-default aria-disabled:opacity-50",
    touchTarget
  )
  return (
    <>
      <InputGroupButton
        size="icon-xs"
        aria-label={messages.decrease}
        disabled={disabled}
        aria-disabled={atMin || undefined}
        className={step}
        {...less}
      >
        <IconPlaceholder
          lucide="MinusIcon"
          tabler="IconMinus"
          hugeicons="MinusSignIcon"
          phosphor="MinusIcon"
          remixicon="RiSubtractLine"
        />
      </InputGroupButton>
      <InputGroupButton
        size="icon-xs"
        aria-label={messages.increase}
        disabled={disabled}
        aria-disabled={atMax || undefined}
        className={step}
        {...more}
      >
        <IconPlaceholder
          lucide="PlusIcon"
          tabler="IconPlus"
          hugeicons="PlusSignIcon"
          phosphor="PlusIcon"
          remixicon="RiAddLine"
        />
      </InputGroupButton>
    </>
  )
}

/** Resizes the textarea beside it. Its values are written as the box changes. */
export function TextareaGrip({ label }: { label: string }) {
  const messages = useMessages()
  const grip = React.useRef<HTMLDivElement>(null)
  const start = React.useRef({ height: 0, style: "" })
  function getField() {
    return grip.current?.parentElement?.querySelector("textarea")
  }
  function getBounds(field: HTMLTextAreaElement) {
    const style = getComputedStyle(field)
    return {
      min: parseFloat(style.minHeight) || 0,
      max: Math.max(
        field.offsetHeight,
        field.ownerDocument.documentElement.clientHeight
      ),
      step: Math.round(parseFloat(style.lineHeight)) || 1,
    }
  }
  function resize(field: HTMLTextAreaElement, height: number) {
    const { min, max } = getBounds(field)
    field.style.height = resizeWithin(height, min, max) + "px"
  }
  React.useEffect(() => {
    const field = getField()
    if (!field) return
    const observer = new ResizeObserver(() => {
      const { min, max } = getBounds(field)
      const values = {
        "aria-valuenow": field.offsetHeight,
        "aria-valuemin": min,
        "aria-valuemax": max,
        "aria-valuetext": field.offsetHeight + " px",
      }
      for (const [name, value] of Object.entries(values))
        grip.current?.setAttribute(name, String(value))
    })
    observer.observe(field)
    return () => observer.disconnect()
  }, [])
  const onPointerDown = usePointer({
    onStart() {
      const field = getField()
      if (field)
        start.current = {
          height: field.offsetHeight,
          style: field.style.height,
        }
    },
    onMove({ delta }) {
      const field = getField()
      if (field) resize(field, start.current.height + delta.y)
    },
    onEnd({ delta }) {
      const field = getField()
      if (field) resize(field, start.current.height + delta.y)
    },
    onCancel() {
      const field = getField()
      if (field) field.style.height = start.current.style
    },
  })
  return (
    <div
      ref={grip}
      role="separator"
      data-slot="composite-textarea-grip"
      aria-label={messages.resizeField(label)}
      aria-orientation="horizontal"
      // The box reports its height right after it mounts.
      aria-valuenow={0}
      tabIndex={0}
      {...ownTouch("y")}
      onPointerDown={onPointerDown}
      onKeyDown={(event) => {
        const field = getField()
        if (!field) return
        const next = getResizeKeyValue(event.key, field.offsetHeight, {
          ...getBounds(field),
          axis: "y",
        })
        if (next === undefined) return
        event.preventDefault()
        resize(field, next)
      }}
      onDoubleClick={() => getField()?.style.removeProperty("height")}
      className={cn(
        "absolute end-0 bottom-0 grid size-[max(1.5rem,var(--density-24))] cursor-ns-resize touch-none place-items-center rounded-(--radius-addon) text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring rtl:-scale-x-100 pointer-coarse:size-9",
        // Borders, which contrast themes keep.
        "before:absolute before:w-(--density-10) before:-rotate-45 before:border-t before:border-current after:absolute after:w-(--density-6) after:translate-x-0.5 after:translate-y-0.5 after:-rotate-45 after:border-t after:border-current"
      )}
    />
  )
}
