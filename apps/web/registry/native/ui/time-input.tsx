import * as React from "react"
import { ArrowRightIcon, ClockIcon } from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cn } from "cn"
import { Pressable, type TextInput, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { CONTROL_LABELS } from "@/registry/fabricator/shared/lib/control-labels"
import {
  useLabels,
  useProvidedLocale,
} from "@/registry/fabricator/shared/lib/locale"
import {
  addMinutesToTime,
  commitTimeText,
  formatTimeDuration,
  formatTimeValue,
  getLocaleHourCycle,
  getTimeDuration,
  type HourCycle,
  joinTime,
  shiftEndTime,
  splitTime,
} from "@/registry/fabricator/shared/lib/time-input-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text } from "@/registry/native/ui/text"
import { TimeWheel } from "@/registry/native/ui/time-wheel"

/** The clock to write times in: the prop, the root's locale, or the reader's. */
function useHourCycle(hourCycle?: HourCycle) {
  const provided = useProvidedLocale()
  return hourCycle ?? getLocaleHourCycle(provided)
}

function TimeInput({
  value: prop,
  defaultValue,
  onValueChange,
  hourCycle: cycle,
  hasSeconds = false,
  step = 1,
  minTime,
  maxTime,
  startTime,
  name: _name,
  wheelLabel: ownWheelLabel,
  disabled = false,
  className,
  onBlur,
  onFocus,
  "aria-invalid": isInvalid,
  ...props
}: Omit<React.ComponentProps<typeof TextInput>, "value" | "defaultValue"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string | undefined) => void
  hourCycle?: HourCycle
  hasSeconds?: boolean
  step?: number
  minTime?: string
  maxTime?: string
  startTime?: string
  name?: string
  wheelLabel?: string
  disabled?: boolean
  "aria-invalid"?: boolean
}) {
  const [value, setValue] = useControllableState({
    prop,
    defaultProp: defaultValue,
    onChange: onValueChange,
  })
  const labels = useLabels(CONTROL_LABELS)
  const wheelLabel = ownWheelLabel ?? labels.chooseTime
  const [text, setText] = React.useState<string | null>(null)
  const [invalid, setInvalid] = React.useState(false)
  const [open, setOpenState] = React.useState(false)
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const hourCycle = useHourCycle(cycle)
  // The clock sits where the website's does, 10pt in with the text 6pt after
  // it; its touch area reaches the frame's edges and stops at the text.
  const [frameToken, clockToken, inputToken] = useCSSVariable([
    "--density-36",
    "--density-10",
    "--density-6",
  ])
  const clockInset = parseNumber(clockToken, 10)
  const inputInset = parseNumber(inputToken, 6)
  const verticalSlop = getTouchSlop(parseNumber(frameToken, 36))
  const earliest = startTime ? addMinutesToTime(startTime, 1) : minTime
  // The field opens the wheel, as the website's does on a click, and the
  // software keyboard stays down: a time is picked, not typed, on a phone. A
  // hardware keyboard still types into it. Closing the wheel lets go of the
  // field, so the next press opens it again.
  function setOpen(next: boolean) {
    setOpenState(next)
    if (!next) inputRef.current?.blur()
  }
  function commit() {
    if (text === null) return
    const next = commitTimeText(text, { hourCycle, minTime: earliest, maxTime })
    setInvalid(next.isInvalid)
    if (!next.isInvalid) {
      setValue(
        next.value ? joinTime(splitTime(next.value), { hasSeconds }) : undefined
      )
      setText(null)
    }
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <InputGroup
        data-slot="time-input"
        data-invalid={isInvalid || invalid}
        className={cn("cn-time-input", className)}
      >
        <InputGroupAddon align="inline-start">
          <PopoverTrigger
            render={
              <Pressable
                role="button"
                accessibilityLabel={wheelLabel}
                disabled={disabled}
                hitSlop={{
                  top: verticalSlop,
                  bottom: verticalSlop,
                  left: clockInset,
                  right: inputInset,
                }}
              />
            }
          >
            <ClockIcon aria-hidden />
          </PopoverTrigger>
        </InputGroupAddon>
        <InputGroupInput
          ref={inputRef}
          value={text ?? formatTimeValue(value, { hourCycle })}
          editable={!disabled}
          aria-invalid={isInvalid || invalid}
          autoCorrect={false}
          inputMode="none"
          caretHidden
          accessibilityHint={wheelLabel}
          onChangeText={setText}
          onSubmitEditing={commit}
          onFocus={(event) => {
            if (!disabled) setOpenState(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            commit()
            onBlur?.(event)
          }}
          className="tabular-nums"
          {...props}
        />
      </InputGroup>
      <PopoverContent
        data-slot="time-input-content"
        align="start"
        // The wheel lines up with the field's edge, not the clock inside it.
        alignOffset={-clockInset}
        className="cn-time-input-content"
      >
        <TimeWheel
          value={value}
          onValueChange={(next) => {
            setValue(next)
            setText(null)
            setInvalid(false)
          }}
          hourCycle={hourCycle}
          hasSeconds={hasSeconds}
          step={step}
          minTime={earliest}
          maxTime={maxTime}
          label={wheelLabel}
        />
      </PopoverContent>
    </Popover>
  )
}
type TimeRangeValue = { start: string | undefined; end: string | undefined }
function TimeRangeInput({
  value: prop,
  defaultValue,
  onValueChange,
  hourCycle,
  step = 1,
  minTime,
  maxTime,
  startId,
  startLabel: ownStartLabel,
  endLabel: ownEndLabel,
  name,
  disabled,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  value?: TimeRangeValue
  defaultValue?: TimeRangeValue
  onValueChange?: (value: TimeRangeValue) => void
  hourCycle?: HourCycle
  step?: number
  minTime?: string
  maxTime?: string
  startId?: string
  startLabel?: string
  endLabel?: string
  name?: string
  disabled?: boolean
}) {
  const separator = useMarkIcon()
  const labels = useLabels(CONTROL_LABELS)
  const startLabel = ownStartLabel ?? labels.startTime
  const endLabel = ownEndLabel ?? labels.endTime
  const [currentRange, setRange] = useControllableState<TimeRangeValue>({
    prop,
    defaultProp: defaultValue ?? { start: undefined, end: undefined },
    onChange: onValueChange,
  })
  const range = currentRange ?? { start: undefined, end: undefined }
  const duration =
    range.start && range.end
      ? getTimeDuration(range.start, range.end)
      : undefined
  return (
    <View
      data-slot="time-range-input"
      className={cn(
        "cn-time-range-input flex-row flex-wrap items-center gap-2",
        className
      )}
      {...props}
    >
      <View className="min-w-32 flex-1">
        <TimeInput
          nativeID={startId}
          accessibilityLabel={startLabel}
          wheelLabel={startLabel}
          value={range.start}
          onValueChange={(start) =>
            setRange({
              start,
              end:
                range.start && start
                  ? shiftEndTime(range.start, range.end, start, step)
                  : start && range.end && !getTimeDuration(start, range.end)
                    ? shiftEndTime(start, undefined, start, step)
                    : range.end,
            })
          }
          hourCycle={hourCycle}
          step={step}
          minTime={minTime}
          maxTime={maxTime}
          disabled={disabled}
          name={name && `${name}-start`}
          placeholder={labels.start}
        />
      </View>
      <View
        data-slot="time-range-input-separator"
        className="cn-time-range-input-separator"
      >
        <ArrowRightIcon {...separator} aria-hidden />
      </View>
      <View className="min-w-32 flex-1">
        <TimeInput
          accessibilityLabel={endLabel}
          wheelLabel={endLabel}
          value={range.end}
          onValueChange={(end) => setRange({ ...range, end })}
          startTime={range.start}
          hourCycle={hourCycle}
          step={step}
          minTime={minTime}
          maxTime={maxTime}
          disabled={disabled}
          name={name && `${name}-end`}
          placeholder={labels.end}
        />
      </View>
      {duration !== undefined && (
        <Text
          data-slot="time-range-input-duration"
          className="cn-time-range-input-duration"
        >
          {formatTimeDuration(duration)}
        </Text>
      )}
    </View>
  )
}
export { TimeInput, TimeRangeInput, useHourCycle, type TimeRangeValue }
