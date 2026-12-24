"use client"

// Text, a read-only figure and a button, at a Controls panel's size.
import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cn } from "cn"

import {
  type ControlValueProps,
  useControl,
} from "@/registry/bases/__base__/hooks/use-controls"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  Control,
  ControlField,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/bases/__base__/ui/control"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

type ControlTextProps = ControlValueProps<string> &
  ControlRowOptions & {
    placeholder?: string
    /** Text or an icon before the value. */
    prefix?: React.ReactNode
    /** Text after the value, such as a domain. */
    suffix?: React.ReactNode
    type?: "text" | "url" | "email" | "tel" | "password"
    maxLength?: number
    "aria-label"?: string
  }

function ControlText(props: ControlTextProps) {
  return renderInRow(TextField, props)
}

/** Puts back the text a field had when it took focus. */
function useTextRevert(control: ReturnType<typeof useControl<string>>) {
  const start = React.useRef<string | null>(null)
  return {
    onFocus: () => {
      start.current = control.value ?? null
    },
    revert: () => {
      if (start.current === null || start.current === control.value)
        return false
      control.setValue(start.current)
      return true
    },
  }
}

function TextField({
  placeholder,
  prefix,
  suffix,
  type = "text",
  maxLength,
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlTextProps, keyof ControlRowOptions>) {
  const control = useControl<string>(props)
  const { onFocus, revert } = useTextRevert(control)
  return (
    <ControlField
      data-slot="control-text"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid}
    >
      {prefix ? (
        <span
          data-slot="control-prefix"
          className="cn-control-prefix flex shrink-0 items-center justify-center self-stretch select-none"
        >
          {prefix}
        </span>
      ) : null}
      <input
        type={type}
        data-slot="control-input"
        className="cn-control-input min-w-0 flex-1 text-ellipsis outline-none"
        value={control.value ?? ""}
        placeholder={control.isMixed ? "Mixed" : placeholder}
        maxLength={maxLength}
        disabled={control.isDisabled}
        readOnly={control.isReadOnly}
        aria-label={ariaLabel}
        {...(ariaLabel ? undefined : control.labelProps)}
        aria-invalid={control.isInvalid || undefined}
        onFocus={onFocus}
        onChange={(event) => control.setValue(event.target.value)}
        onBlur={control.commit}
        onKeyDown={(event) => {
          if (isImeComposing(event.nativeEvent)) return
          if (event.key === "Enter") control.commit()
          if (event.key === "Escape" && revert()) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
      />
      {suffix ? (
        <span
          data-slot="control-unit"
          className="cn-control-unit shrink-0 select-none"
        >
          {suffix}
        </span>
      ) : null}
    </ControlField>
  )
}

type ControlTextareaProps = ControlValueProps<string> &
  ControlRowOptions & {
    placeholder?: string
    /** Lines shown before it grows. It grows with its text, up to eight. */
    rows?: number
    maxLength?: number
    "aria-label"?: string
  }

function ControlTextarea(props: ControlTextareaProps) {
  return renderInRow(TextareaField, props)
}

function TextareaField({
  placeholder,
  rows = 2,
  maxLength,
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlTextareaProps, keyof ControlRowOptions>) {
  const control = useControl<string>(props)
  const { onFocus, revert } = useTextRevert(control)
  return (
    <ControlField
      data-slot="control-textarea"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid}
      className="cn-control-textarea-field"
    >
      <textarea
        data-slot="control-input"
        className="cn-control-textarea field-sizing-content min-w-0 flex-1 resize-none outline-none"
        rows={rows}
        // A field that sizes to its content ignores `rows`.
        style={{ "--control-rows": rows } as React.CSSProperties}
        value={control.value ?? ""}
        placeholder={control.isMixed ? "Mixed" : placeholder}
        maxLength={maxLength}
        disabled={control.isDisabled}
        readOnly={control.isReadOnly}
        aria-label={ariaLabel}
        {...(ariaLabel ? undefined : control.labelProps)}
        aria-invalid={control.isInvalid || undefined}
        onFocus={onFocus}
        onChange={(event) => control.setValue(event.target.value)}
        onBlur={control.commit}
        onKeyDown={(event) => {
          if (isImeComposing(event.nativeEvent)) return
          if (event.key === "Escape" && revert()) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
      />
    </ControlField>
  )
}

type ControlValueRowProps = Omit<React.ComponentProps<"output">, "children"> &
  ControlRowOptions & {
    /** The value of the panel to show. `children` wins. */
    name?: string
    /** Writes the panel's value: `(value) => `${value} ms``. */
    format?: (value: unknown) => React.ReactNode
    /** A line of recent figures behind the value. */
    history?: readonly number[]
    children?: React.ReactNode
  }

/** A figure people read and don't edit: a frame rate, a size, a count. */
function ControlValue(props: ControlValueRowProps) {
  return renderInRow(ValueField, props)
}

/** The history as a line across a 100 by 100 box, oldest first. */
function getSparkline(history: readonly number[]) {
  const min = Math.min(...history)
  const span = Math.max(...history) - min || 1
  return history
    .map((value, index) => {
      const x = (index / Math.max(1, history.length - 1)) * 100
      return `${x.toFixed(1)},${(100 - ((value - min) / span) * 100).toFixed(1)}`
    })
    .join(" ")
}

/** A value as it reads, and a dash while there is none. */
function formatFigure(value: unknown) {
  if (value === undefined || value === null) return "–"
  return typeof value === "string" ? value : JSON.stringify(value)
}

function ValueField({
  name,
  format = formatFigure,
  history,
  className,
  children,
  ...props
}: Omit<ControlValueRowProps, keyof ControlRowOptions>) {
  const control = useControl<unknown>({ name })
  return (
    <output
      data-slot="control-value"
      className={cn(
        "cn-control-value flex min-w-0 flex-1 items-center justify-end",
        className
      )}
      {...control.labelProps}
      {...props}
    >
      {history && history.length > 1 ? (
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="cn-control-value-history min-w-0 flex-1"
        >
          <polyline
            points={getSparkline(history)}
            fill="none"
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
      <span className="truncate">
        {children ?? (control.isMixed ? "Mixed" : format(control.value))}
      </span>
    </output>
  )
}

type ControlButtonProps = React.ComponentProps<"button"> &
  Omit<ControlRowOptions, "onReset" | "modified" | "names"> & {
    /** Its work is running: a spinner takes the label's place. */
    pending?: boolean
    variant?: "default" | "destructive"
  }

/** An action among the settings: Replay, Randomize, Detach. */
function ControlButton({
  label,
  description,
  error,
  action,
  actions,
  layout,
  keywords,
  when,
  pending = false,
  variant = "default",
  disabled,
  className,
  children,
  ...props
}: ControlButtonProps) {
  return (
    <Control
      label={label}
      description={description}
      error={error}
      action={action}
      actions={actions}
      layout={layout}
      keywords={keywords}
      when={when}
      disabled={disabled}
    >
      <ButtonPrimitive
        data-slot="control-button"
        data-variant={variant}
        data-loading={pending || undefined}
        aria-busy={pending || undefined}
        disabled={disabled || pending}
        focusableWhenDisabled={pending}
        // The label keeps its room but not its ink, as a loading Button's.
        className={cn(
          "cn-control-button inline-flex min-w-0 flex-1 items-center justify-center outline-none select-none disabled:pointer-events-none data-loading:relative data-loading:cursor-default data-loading:[-webkit-text-fill-color:transparent] data-loading:[&>:not([data-slot=button-spinner])]:opacity-0",
          className
        )}
        {...props}
      >
        {children}
        {pending ? (
          <Spinner
            data-slot="button-spinner"
            className="cn-button-spinner absolute inset-0 m-auto"
          />
        ) : null}
      </ButtonPrimitive>
    </Control>
  )
}

export {
  ControlButton,
  ControlText,
  ControlTextarea,
  ControlValue,
  type ControlButtonProps,
  type ControlTextareaProps,
  type ControlTextProps,
  type ControlValueRowProps,
}
