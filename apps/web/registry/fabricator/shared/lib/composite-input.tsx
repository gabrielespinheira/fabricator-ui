"use client"

import * as React from "react"
import { cn } from "cn"

import { useMessages } from "@/registry/bases/__base__/lib/composite-context"
import {
  getResizeKeyValue,
  resizeWithin,
} from "@/registry/bases/__base__/lib/composite-model"
import { usePointer } from "@/registry/bases/__base__/lib/composite-pointer"
import { InputGroupButton } from "@/registry/bases/__base__/ui/input-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export type PhoneOptions = {
  mask?: string
  countryCodes?: readonly { code: string; label: string; mask?: string }[]
  countryCode?: string
  defaultCountryCode?: string
  countryCodeName?: string
  onCountryCodeChange?: (code: string) => void
}

export function CountryPicker({
  countryCodes,
  countryCode,
  countryCodeName,
  onCountryCodeChange,
  disabled,
  readOnly,
  form,
}: PhoneOptions &
  Pick<React.ComponentProps<"input">, "disabled" | "readOnly" | "form">) {
  const messages = useMessages()
  return (
    <span className="relative flex h-(--density-24) items-center gap-(--density-4) rounded-(--radius-control) tabular-nums has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <span aria-hidden="true" dir="ltr">
        {countryCode}
      </span>
      {readOnly ? (
        <input
          type="hidden"
          name={countryCodeName}
          value={countryCode}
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
            value={countryCode}
            name={countryCodeName}
            disabled={disabled}
            form={form}
            onChange={(event) =>
              onCountryCodeChange?.(event.currentTarget.value)
            }
          >
            {countryCodes?.map(({ code, label }) => (
              <option
                key={code}
                value={code}
                ref={(option) => {
                  // A native form reset otherwise selects the first option
                  // even when React keeps the current controlled value.
                  if (option) option.defaultSelected = code === countryCode
                }}
              >
                {label} ({code})
              </option>
            ))}
          </select>
        </>
      )}
    </span>
  )
}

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
      className={target}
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

function stepNumber(
  field: HTMLInputElement | null,
  direction: number,
  bounded = false
) {
  if (!field || field.matches(":disabled") || field.readOnly) return
  // A held button stops at the limit instead of overshooting.
  if (
    bounded &&
    field.value &&
    ((direction < 0 && field.min && field.valueAsNumber <= Number(field.min)) ||
      (direction > 0 && field.max && field.valueAsNumber >= Number(field.max)))
  )
    return
  const previous = field.value
  if (field.step === "any") {
    // The DOM step methods throw for "any". Keep the fractional part.
    const next = (field.valueAsNumber || 0) + direction
    field.valueAsNumber = resizeWithin(
      next,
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

// Touch gets a larger target without moving the field's text.
const target = cn("pointer-coarse:size-9")

// Holding a step button repeats after a pause, like a native spinner.
function useRepeat(step: () => void) {
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const repeated = React.useRef(false)
  const stop = React.useCallback(() => clearTimeout(timer.current), [])
  React.useEffect(() => stop, [stop])
  return {
    onPointerDown(event: React.PointerEvent) {
      if (event.button !== 0) return
      repeated.current = false
      stop()
      const tick = (delay: number) => {
        timer.current = setTimeout(() => {
          repeated.current = true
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
      if (repeated.current) repeated.current = false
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
  const less = useRepeat(() => stepNumber(input.current, -1, true))
  const more = useRepeat(() => stepNumber(input.current, 1, true))
  return (
    <>
      <InputGroupButton
        size="icon-xs"
        aria-label={messages.decrease}
        disabled={disabled}
        aria-disabled={atMin || undefined}
        className={cn(
          "aria-disabled:cursor-default aria-disabled:opacity-40",
          target
        )}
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
        className={cn(
          "aria-disabled:cursor-default aria-disabled:opacity-40",
          target
        )}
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

export function TextareaGrip({
  field,
  label,
}: {
  field: React.RefObject<HTMLTextAreaElement | null>
  label: string
}) {
  const messages = useMessages()
  const [height, setHeight] = React.useState(0)
  const [bounds, setBounds] = React.useState({ min: 0, max: 0, step: 0 })
  const start = React.useRef({ height: 0, style: "" })
  React.useEffect(() => {
    const node = field.current
    if (!node) return
    const observer = new ResizeObserver(() => {
      setHeight(node.offsetHeight)
      const style = getComputedStyle(node)
      setBounds({
        min: parseFloat(style.minHeight) || 0,
        max: Math.max(
          node.offsetHeight,
          node.ownerDocument.documentElement.clientHeight
        ),
        step: Math.round(parseFloat(style.lineHeight)) || 1,
      })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [field])
  function resize(next: number) {
    field.current?.style.setProperty(
      "height",
      resizeWithin(next, bounds.min, bounds.max) + "px"
    )
  }
  const pointer = usePointer({
    onMove: ({ y }) => resize(start.current.height + y),
    onEnd: ({ y }) => {
      if (y) resize(start.current.height + y)
      else field.current?.style.setProperty("height", start.current.style)
      return y !== 0
    },
    onCancel: () =>
      field.current?.style.setProperty("height", start.current.style),
  })
  return (
    <div
      role="separator"
      aria-label={messages.resizeField(label)}
      aria-orientation="horizontal"
      aria-valuenow={height}
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      aria-valuetext={height + " px"}
      tabIndex={0}
      {...pointer}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || !field.current) return
        start.current = {
          height: field.current.offsetHeight,
          style: field.current.style.height,
        }
        pointer.onPointerDown(event)
      }}
      onKeyDown={(event) => {
        const next = getResizeKeyValue(event.key, height, {
          ...bounds,
          axis: "y",
        })
        if (next === undefined) return
        event.preventDefault()
        resize(next)
      }}
      onDoubleClick={() => field.current?.style.removeProperty("height")}
      className={cn(
        "absolute end-0 bottom-0 grid size-[max(1.5rem,var(--density-24))] cursor-ns-resize touch-none place-items-center rounded-(--radius-control) text-muted-foreground select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring rtl:-scale-x-100 pointer-coarse:size-9",
        "before:absolute before:h-px before:w-(--density-10) before:-rotate-45 before:bg-current after:absolute after:h-px after:w-(--density-6) after:translate-x-0.5 after:translate-y-0.5 after:-rotate-45 after:bg-current"
      )}
    />
  )
}
