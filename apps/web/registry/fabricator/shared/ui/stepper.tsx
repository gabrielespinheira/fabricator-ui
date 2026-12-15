"use client"

// Stepper: the steps of a flow (checkout, onboarding, a setup) and where the
// person is in it. No line joins the steps: progress reads from each step's
// mark (a check when finished, solid when current, a ring ahead, the error
// mark) and the colour of its words. With `track`, each step also
// draws a bar, filled up to the current step.
// The steps are a list; the current one is marked aria-current="step". With
// `onValueChange`, a StepperTrigger makes a step a button that moves there.
// The stepper is a container, so a narrow horizontal one (a phone, a card)
// keeps only the current step's words.
import * as React from "react"
import { cn } from "cn"

import {
  canSelectStep,
  getStepMark,
  getStepState,
  getStepStatusLabel,
  type StepState,
} from "@/registry/bases/__base__/lib/stepper-model"

type StepperOrientation = "horizontal" | "vertical"

const StepperContext = React.createContext<{
  current: number
  orientation: StepperOrientation
  track: boolean
  onValueChange?: (value: number) => void
}>({ current: 1, orientation: "horizontal", track: false })
const StepperItemContext = React.createContext<{
  step: number
  state: StepState
  disabled: boolean
  invalid: boolean
}>({ step: 1, state: "upcoming", disabled: false, invalid: false })

type StepperProps = React.ComponentProps<"ol"> & {
  /** The current step, counting from 1. Past the last, every step is done. */
  value: number
  /** Called with a step's number when its StepperTrigger is pressed. */
  onValueChange?: (value: number) => void
  /** Steps in a row, or stacked in a column. */
  orientation?: StepperOrientation
  /** Draws a bar in each step, filled up to the current one. */
  track?: boolean
}

function Stepper({
  value,
  onValueChange,
  orientation = "horizontal",
  track = false,
  className,
  ...props
}: StepperProps) {
  const context = React.useMemo(
    () => ({ current: value, orientation, track, onValueChange }),
    [onValueChange, orientation, track, value]
  )
  return (
    <StepperContext.Provider value={context}>
      <ol
        data-slot="stepper"
        data-orientation={orientation}
        data-track={track ? "" : undefined}
        className={cn(
          "cn-stepper group/stepper @container/stepper flex data-[orientation=vertical]:flex-col",
          className
        )}
        {...props}
      />
    </StepperContext.Provider>
  )
}

function StepperItem({
  step,
  disabled = false,
  invalid = false,
  className,
  children,
  ...props
}: React.ComponentProps<"li"> & {
  /** This step's place in the flow, counting from 1. */
  step: number
  /** The step can't be reached; its title is muted and its trigger is disabled. */
  disabled?: boolean
  /** The step has an error: its mark, words and any bar turn destructive. */
  invalid?: boolean
}) {
  const { current, track } = React.useContext(StepperContext)
  const state = getStepState(step, current)
  const context = React.useMemo(
    () => ({ step, state, disabled, invalid }),
    [disabled, invalid, state, step]
  )
  return (
    <StepperItemContext.Provider value={context}>
      <li
        data-slot="stepper-item"
        data-state={state}
        data-disabled={disabled ? "" : undefined}
        data-invalid={invalid ? "" : undefined}
        aria-current={state === "current" ? "step" : undefined}
        className={cn(
          "cn-stepper-item group/stepper-item relative isolate flex min-w-0 items-start group-data-[orientation=horizontal]/stepper:flex-1 group-data-[orientation=horizontal]/stepper:basis-0",
          className
        )}
        {...props}
      >
        {track ? (
          <span
            data-slot="stepper-track"
            aria-hidden
            className="cn-stepper-track absolute overflow-hidden group-data-[orientation=horizontal]/stepper:inset-x-0 group-data-[orientation=horizontal]/stepper:top-0 group-data-[orientation=vertical]/stepper:inset-y-0 group-data-[orientation=vertical]/stepper:start-0"
          >
            <span className="cn-stepper-track-fill absolute inset-0" />
          </span>
        ) : null}
        {children}
      </li>
    </StepperItemContext.Provider>
  )
}

/**
 * Makes a step a button that moves the stepper to it through the Stepper's
 * `onValueChange`. Wrap the step's indicator and content in it.
 */
function StepperTrigger({
  className,
  disabled,
  onClick,
  ...props
}: React.ComponentProps<"button">) {
  const { current, onValueChange } = React.useContext(StepperContext)
  const item = React.useContext(StepperItemContext)
  const isDisabled = Boolean(disabled) || item.disabled
  return (
    <button
      type="button"
      data-slot="stepper-trigger"
      aria-current={item.state === "current" ? "step" : undefined}
      disabled={isDisabled}
      className={cn(
        "cn-stepper-trigger group/stepper-trigger flex min-w-0 flex-1 items-start text-start outline-none",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (canSelectStep({ step: item.step, current, disabled: isDisabled })) {
          onValueChange?.(item.step)
        }
      }}
      {...props}
    />
  )
}

// A check drawn along its path (pathLength 1), so finishing a step reads as
// ticking it off.
function StepperCheck() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="cn-stepper-check"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
    </svg>
  )
}

function StepperErrorMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden
      className="cn-stepper-error-mark"
    >
      <path d="M12 5.5v8.5M12 18.5v.01" />
    </svg>
  )
}

function StepperIndicator({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { step, state, invalid } = React.useContext(StepperItemContext)
  const mark = getStepMark({ state, invalid })
  const status = getStepStatusLabel({ state, invalid })
  return (
    <span
      data-slot="stepper-indicator"
      data-mark={mark}
      className={cn(
        "cn-stepper-indicator group/stepper-indicator relative flex shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      <span className="cn-stepper-number flex items-center justify-center">
        {children ?? step}
      </span>
      <span className="cn-stepper-check-frame absolute inset-0 flex items-center justify-center">
        <StepperCheck />
      </span>
      <span className="cn-stepper-error-frame absolute inset-0 flex items-center justify-center">
        <StepperErrorMark />
      </span>
      {status ? <span className="sr-only">, {status}</span> : null}
    </span>
  )
}

/** Holds a step's title and description, stacked. */
function StepperContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stepper-content"
      className={cn("cn-stepper-content flex min-w-0 flex-col", className)}
      {...props}
    />
  )
}

function StepperTitle({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="stepper-title"
      className={cn("cn-stepper-title", className)}
      {...props}
    />
  )
}

function StepperDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="stepper-description"
      className={cn("cn-stepper-description", className)}
      {...props}
    />
  )
}

/**
 * Kept so existing steppers still compile: the marks carry the progress now,
 * so it draws nothing.
 */
function StepperSeparator({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="stepper-separator"
      aria-hidden
      className={cn("cn-stepper-separator", className)}
      {...props}
    />
  )
}

export {
  Stepper,
  StepperItem,
  StepperTrigger,
  StepperIndicator,
  StepperContent,
  StepperTitle,
  StepperDescription,
  StepperSeparator,
}
