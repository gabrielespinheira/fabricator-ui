// Text, a read-only figure and a button, at a Controls panel's size, and the
// input every typed control shares.
import * as React from "react"
import { useComposedRefs } from "@rn-primitives/hooks"
import { cn } from "cn"
import { Pressable, TextInput, View } from "react-native"
import Svg, { Polyline } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ControlValueProps,
  useControl,
} from "@/registry/fabricator/shared/hooks/use-controls"
import { useFieldControl } from "@/registry/native/lib/field-model"
import { hideChild, LabelSpinner } from "@/registry/native/lib/loading-label"
import { usePressScale } from "@/registry/native/lib/motion"
import { PressWash } from "@/registry/native/lib/press-wash"
import {
  Control,
  ControlField,
  ControlFocusContext,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/native/ui/control"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

/** A row's name and a control's own: "Offset, X". */
function getControlName(row: string | undefined, own: string | undefined) {
  return row && own ? `${row}, ${own}` : (own ?? row)
}

/** The input inside a `ControlField`. A press on the row's label focuses it. */
function ControlInput({
  className,
  isInvalid,
  onFocus,
  onBlur,
  ref,
  ...props
}: React.ComponentProps<typeof TextInput> & { isInvalid?: boolean }) {
  const frame = React.use(ControlFocusContext)
  const input = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const composedRef = useComposedRefs(input, ref)
  useFieldControl({ activate: () => input.current?.focus() })
  return (
    <TextInput
      ref={composedRef}
      data-slot="control-input"
      aria-invalid={isInvalid}
      autoCorrect={false}
      spellCheck={false}
      autoCapitalize="none"
      placeholderTextColorClassName="accent-muted-foreground"
      selectionColorClassName="accent-primary"
      className={cn("cn-control-input min-w-0 flex-1", className)}
      onFocus={(event) => {
        frame.onFocus?.(event)
        onFocus?.(event)
      }}
      onBlur={(event) => {
        frame.onBlur?.(event)
        onBlur?.(event)
      }}
      {...props}
    />
  )
}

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
  return (
    <ControlField
      data-slot="control-text"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid}
    >
      {prefix ? (
        <View
          data-slot="control-prefix"
          className="cn-control-prefix shrink-0 flex-row items-center justify-center self-stretch"
        >
          <TextStyle className="cn-control-unit-text">
            {renderTextChildren(prefix)}
          </TextStyle>
        </View>
      ) : null}
      <ControlInput
        inputMode={type === "password" ? "text" : type}
        secureTextEntry={type === "password"}
        value={control.value ?? ""}
        placeholder={control.isMixed ? "Mixed" : placeholder}
        maxLength={maxLength}
        editable={!control.isDisabled && !control.isReadOnly}
        accessibilityLabel={getControlName(control.label, ariaLabel)}
        isInvalid={control.isInvalid}
        onChangeText={control.setValue}
        onEndEditing={control.commit}
      />
      {suffix ? <ControlUnit>{suffix}</ControlUnit> : null}
    </ControlField>
  )
}

/** What a value counts, or text that belongs after it. */
function ControlUnit({ children }: { children: React.ReactNode }) {
  return (
    <View
      data-slot="control-unit"
      pointerEvents="none"
      className="cn-control-unit shrink-0"
    >
      <TextStyle className="cn-control-unit-text">
        {renderTextChildren(children)}
      </TextStyle>
    </View>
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

const TEXTAREA_LINE = 22

function TextareaField({
  placeholder,
  rows = 2,
  maxLength,
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlTextareaProps, keyof ControlRowOptions>) {
  const control = useControl<string>(props)
  return (
    <ControlField
      data-slot="control-textarea"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid}
      className="cn-control-textarea-field"
    >
      <ControlInput
        multiline
        textAlignVertical="top"
        value={control.value ?? ""}
        placeholder={control.isMixed ? "Mixed" : placeholder}
        maxLength={maxLength}
        editable={!control.isDisabled && !control.isReadOnly}
        accessibilityLabel={getControlName(control.label, ariaLabel)}
        isInvalid={control.isInvalid}
        autoCorrect
        spellCheck
        autoCapitalize="sentences"
        className="cn-control-textarea"
        style={{ minHeight: rows * TEXTAREA_LINE + 20 }}
        onChangeText={control.setValue}
        onEndEditing={control.commit}
      />
    </ControlField>
  )
}

type ControlValueRowProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> &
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
  const { color } = useResolveClassNames("text-muted-foreground")
  return (
    <View
      data-slot="control-value"
      accessible
      accessibilityLabel={control.label}
      className={cn(
        "cn-control-value min-w-0 flex-1 flex-row items-center justify-end",
        className
      )}
      {...props}
    >
      {history && history.length > 1 ? (
        <View className="cn-control-value-history min-w-0 flex-1">
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <Polyline
              points={getSparkline(history)}
              fill="none"
              stroke={String(color)}
              strokeWidth={1.25}
              vectorEffect="non-scaling-stroke"
            />
          </Svg>
        </View>
      ) : null}
      <Text numberOfLines={1} className="cn-control-value-text shrink">
        {children ?? (control.isMixed ? "Mixed" : format(control.value))}
      </Text>
    </View>
  )
}

type ControlButtonProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> &
  Omit<ControlRowOptions, "onReset" | "modified" | "names"> & {
    /** Its work is running: a spinner takes the label's place. */
    pending?: boolean
    variant?: "default" | "destructive"
    children?: React.ReactNode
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
  const press = usePressScale()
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
      disabled={disabled ?? undefined}
    >
      <Pressable
        data-slot="control-button"
        role="button"
        aria-busy={pending}
        disabled={disabled || pending}
        className={cn(
          "cn-control-button relative min-w-0 flex-1 flex-row items-center justify-center overflow-hidden disabled:opacity-50",
          pending && "disabled:opacity-100",
          className
        )}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        {...props}
      >
        <PressWash press={press} className="cn-control-wash" />
        <TextStyle className="cn-control-button-text">
          <ControlButtonLabel variant={variant} pending={pending}>
            {children}
          </ControlButtonLabel>
        </TextStyle>
      </Pressable>
    </Control>
  )
}

function ControlButtonLabel({
  variant,
  pending,
  children,
}: Pick<ControlButtonProps, "variant" | "pending" | "children">) {
  const content = (
    <>
      {renderTextChildren(
        React.Children.map(children, (child) =>
          pending ? hideChild(child) : child
        ),
        pending ? { className: "opacity-0" } : undefined
      )}
      {pending ? <LabelSpinner /> : null}
    </>
  )
  return variant === "destructive" ? (
    <TextStyle className="cn-control-button-text-destructive">
      {content}
    </TextStyle>
  ) : (
    content
  )
}

export {
  ControlButton,
  ControlInput,
  ControlText,
  ControlTextarea,
  ControlUnit,
  ControlValue,
  getControlName,
  type ControlButtonProps,
  type ControlTextareaProps,
  type ControlTextProps,
  type ControlValueRowProps,
}
