import * as React from "react"
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { type Locale } from "date-fns"
import { TextInput, useWindowDimensions, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import {
  CONTROL_LABELS,
  type ControlLabelName,
} from "@/registry/fabricator/shared/lib/control-labels"
import {
  getLocaleDateFormat,
  useDateLocale,
} from "@/registry/fabricator/shared/lib/date-locale"
import {
  commitDateText,
  type DateGranularity,
  type DateGridGranularity,
  formatDateValue,
  formatIsoDate,
  getDateGridOptions,
  getDateGridTitle,
  getDefaultDateFormat,
  getNowValue,
  isSameDateValue,
  moveDateCell,
  parseDateText,
  setDateTime,
  splitDateTimeText,
  startOfGranularity,
} from "@/registry/fabricator/shared/lib/date-picker-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  formatTimeValue,
  getTimeOfDay,
  type HourCycle,
  parseTimeText,
} from "@/registry/fabricator/shared/lib/time-input-model"
import { getDateFieldName } from "@/registry/native/lib/calendar-model"
import { TABLET_MIN_WIDTH } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMotion } from "@/registry/native/lib/motion"
import { Button } from "@/registry/native/ui/button"
import { Calendar } from "@/registry/native/ui/calendar"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text } from "@/registry/native/ui/text"
import { useHourCycle } from "@/registry/native/ui/time-input"
import { TimeWheel } from "@/registry/native/ui/time-wheel"

// Date Picker: a text field that takes a typed date or one picked from a
// calendar. Typing commits on blur and the return key (the display format, ISO
// yyyy-MM-dd, today, tomorrow or yesterday); the button opens the calendar.
// `granularity` picks a month or a year from a grid of twelve instead, and the
// value is its first day. The rules are the website's, in
// lib/date-picker-model.

const ROW_STARTS = [0, 3, 6, 9]

const GRID_PAGE_LABELS: Record<
  DateGridGranularity,
  { previous: ControlLabelName; next: ControlLabelName }
> = {
  month: { previous: "previousYear", next: "nextYear" },
  year: { previous: "previousYears", next: "nextYears" },
}

const CALENDAR_LABELS: Record<DateGranularity, ControlLabelName> = {
  day: "chooseDate",
  month: "chooseMonth",
  year: "chooseYear",
}

const PLACEHOLDERS: Record<DateGranularity, ControlLabelName> = {
  day: "pickDate",
  month: "pickMonth",
  year: "pickYear",
}

/** A new page slides in from the side it came from, on the move timing. */
function usePageSlide(title: string, direction: number) {
  const motion = useMotion("move")
  const shouldAnimate = !motion.isOff && !motion.isReduced
  const offset = useSharedValue(0)
  const previousTitle = React.useRef(title)
  const { enterMs, moveEasing } = motion
  React.useEffect(() => {
    if (title === previousTitle.current) return
    previousTitle.current = title
    if (!shouldAnimate) return
    offset.value = direction * 8
    offset.value = withTiming(0, { duration: enterMs, easing: moveEasing })
  }, [direction, enterMs, moveEasing, offset, shouldAnimate, title])
  return useAnimatedStyle(() => ({
    opacity: 1 - Math.abs(offset.value) / 8,
    transform: [{ translateX: offset.value }],
  }))
}

function DatePickerGrid({
  value,
  defaultFocus,
  granularity,
  minDate,
  maxDate,
  locale,
  label,
  onSelect,
}: {
  value: Date | undefined
  defaultFocus: Date | undefined
  granularity: DateGridGranularity
  minDate: Date | undefined
  maxDate: Date | undefined
  locale: Locale | undefined
  label: string
  onSelect: (value: Date) => void
}) {
  const feedback = useFeedback()
  const labels = useLabels(CONTROL_LABELS)
  const [shownCell, setShownCell] = React.useState(() =>
    startOfGranularity(defaultFocus ?? new Date(), granularity)
  )
  const [direction, setDirection] = React.useState(1)
  const toKey = (date: Date | undefined) => formatIsoDate(date, { granularity })
  const selectedKey = toKey(value)
  const currentKey = toKey(new Date())
  const title = getDateGridTitle(shownCell, granularity)
  const options = getDateGridOptions(shownCell, {
    granularity,
    minDate,
    maxDate,
    locale,
  })
  const pageLabels = GRID_PAGE_LABELS[granularity]
  const slideStyle = usePageSlide(title, direction)

  function movePage(pages: number) {
    feedback("page")
    setDirection(pages)
    setShownCell(moveDateCell(shownCell, pages * 12, granularity))
  }

  return (
    <View
      data-slot="date-picker-grid-panel"
      className="cn-date-picker-grid-panel"
    >
      <View
        data-slot="date-picker-grid-header"
        className="cn-date-picker-grid-header flex-row items-center justify-between"
      >
        <Button
          data-sound="none"
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels[pageLabels.previous]}
          onPress={() => movePage(-1)}
        >
          <ChevronLeftIcon />
        </Button>
        <Text
          data-slot="date-picker-grid-title"
          accessibilityLiveRegion="polite"
          className="cn-date-picker-grid-title"
        >
          {title}
        </Text>
        <Button
          data-sound="none"
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels[pageLabels.next]}
          onPress={() => movePage(1)}
        >
          <ChevronRightIcon />
        </Button>
      </View>
      <Animated.View
        data-slot="date-picker-grid"
        accessibilityLabel={`${label}, ${title}`}
        className="cn-date-picker-grid"
        style={slideStyle}
      >
        {ROW_STARTS.map((rowStart) => (
          <View key={rowStart} className="cn-date-picker-grid-row flex-row">
            {options.slice(rowStart, rowStart + 3).map((option) => {
              const key = toKey(option.value)
              const isSelected = key === selectedKey
              const isCurrent = key === currentKey
              return (
                <Button
                  key={key}
                  data-sound="none"
                  data-slot="date-picker-cell"
                  data-selected={isSelected}
                  data-current={isCurrent}
                  variant="ghost"
                  disabled={option.isDisabled}
                  aria-selected={isSelected}
                  accessibilityLabel={option.fullLabel}
                  className="cn-date-picker-cell flex-1"
                  onPress={() => {
                    feedback("pick")
                    onSelect(option.value)
                  }}
                >
                  <Text
                    data-selected={isSelected}
                    data-current={isCurrent}
                    className="cn-date-picker-cell-text"
                  >
                    {option.label}
                  </Text>
                </Button>
              )
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  )
}

function DatePicker(
  props: Omit<
    React.ComponentProps<typeof TextInput>,
    "value" | "defaultValue" | "editable"
  > & {
    value?: Date
    defaultValue?: Date
    onValueChange?: (value: Date | undefined) => void
    format?: string
    locale?: Locale
    minDate?: Date
    maxDate?: Date
    /** Kept so code moves across: React Native has no form to submit. */
    name?: string
    calendarLabel?: string
    editable?: boolean
    hasTime?: boolean
    hasSeconds?: boolean
    step?: number
    hourCycle?: HourCycle
    timeLabel?: string
    /** What the value is: a day from a calendar, or a month or year from a grid. */
    granularity?: DateGranularity
    disabled?: boolean
    "aria-invalid"?: boolean
    className?: string
  }
) {
  const labels = useLabels(CONTROL_LABELS)
  const locale = useDateLocale(props.locale)
  const {
    value,
    defaultValue,
    onValueChange,
    granularity = "day",
    // The root's language writes a date its own way. A date-fns locale only
    // brings the names, as it always has.
    format = locale && !props.locale
      ? getLocaleDateFormat(locale.code, granularity)
      : getDefaultDateFormat(granularity),
    locale: _locale,
    minDate,
    maxDate,
    name: _name,
    calendarLabel = labels[CALENDAR_LABELS[granularity]],
    editable = false,
    hasTime: withTime = false,
    hasSeconds = false,
    step = 1,
    hourCycle: ownHourCycle,
    timeLabel = labels.chooseTime,
    disabled = false,
    "aria-invalid": ariaInvalid,
    className,
    onBlur,
    onChangeText,
    onSubmitEditing,
    ...inputProps
  } = props
  const hourCycle = useHourCycle(ownHourCycle)
  const hasTime = withTime && granularity === "day"
  const isControlled = "value" in props
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue)
  const currentValue = isControlled ? value : uncontrolledValue
  const formatOptions = { format, locale, granularity }

  function formatFieldText(date: Date | undefined) {
    const dateText = formatDateValue(date, formatOptions)
    if (!date || !hasTime) return dateText
    return `${dateText}, ${formatTimeValue(getTimeOfDay(date, { hasSeconds }), {
      hourCycle,
    })}`
  }

  const [text, setText] = React.useState(() => formatFieldText(currentValue))
  const [isTextInvalid, setIsTextInvalid] = React.useState(false)
  const [syncedValue, setSyncedValue] = React.useState(currentValue)
  const [syncedHourCycle, setSyncedHourCycle] = React.useState(hourCycle)
  const [isOpen, setIsOpen] = React.useState(false)
  // What the open panel holds until it makes a whole value.
  const [draftDay, setDraftDay] = React.useState<Date>()
  const [draftTime, setDraftTime] = React.useState<string>()
  // The calendar's month, held so "Now" can turn it to today.
  const [shownMonth, setShownMonth] = React.useState<Date>(
    () => currentValue ?? new Date()
  )
  // Phones stack the time under the calendar, four rows tall; tablets set it
  // beside the calendar under its own caption, as the website does.
  const isWide = useWindowDimensions().width >= TABLET_MIN_WIDTH
  const canPickNow = Boolean(getNowValue(new Date(), { minDate, maxDate }))
  // A value set from outside, or a new clock, rewrites the text.
  if (
    !isSameDateValue(syncedValue, currentValue, {
      granularity,
      hasTime,
      hasSeconds,
    }) ||
    syncedHourCycle !== hourCycle
  ) {
    setSyncedValue(currentValue)
    setSyncedHourCycle(hourCycle)
    setText(formatFieldText(currentValue))
    setIsTextInvalid(false)
  }

  function updateValue(nextValue: Date | undefined) {
    setSyncedValue(nextValue)
    if (
      isSameDateValue(nextValue, currentValue, {
        granularity,
        hasTime,
        hasSeconds,
      })
    )
      return
    if (!isControlled) setUncontrolledValue(nextValue)
    onValueChange?.(nextValue)
  }

  function commitValue(nextValue: Date) {
    setText(formatFieldText(nextValue))
    setIsTextInvalid(false)
    updateValue(nextValue)
  }

  function changeOpen(open: boolean) {
    if (open) {
      setDraftDay(currentValue)
      setShownMonth(typedDate ?? currentValue ?? new Date())
      // The wheel always shows a time: the value's, or now.
      setDraftTime(
        hasTime
          ? getTimeOfDay(currentValue ?? new Date(), { hasSeconds })
          : undefined
      )
    }
    setIsOpen(open)
  }

  function selectDate(day: Date | undefined) {
    if (!day) return
    setDraftDay(day)
    if (!hasTime) {
      commitValue(day)
      setIsOpen(false)
      return
    }
    commitValue(
      setDateTime(day, draftTime ?? getTimeOfDay(new Date(), { hasSeconds }))
    )
  }

  function pickNow() {
    const now = getNowValue(new Date(), {
      hasTime,
      hasSeconds,
      step,
      minDate,
      maxDate,
    })
    if (!now) return
    setDraftDay(now)
    setDraftTime(getTimeOfDay(now, { hasSeconds }))
    setShownMonth(now)
    commitValue(now)
  }

  function clearValue() {
    setDraftDay(undefined)
    setText("")
    setIsTextInvalid(false)
    updateValue(undefined)
    setIsOpen(false)
  }

  function selectTime(time: string) {
    setDraftTime(time)
    if (draftDay) commitValue(setDateTime(draftDay, time))
  }

  function commitText() {
    const { dateText, timeText } = hasTime
      ? splitDateTimeText(text)
      : { dateText: text, timeText: undefined }
    const commit = commitDateText(dateText, {
      ...formatOptions,
      minDate,
      maxDate,
      referenceDate: new Date(),
    })
    const typedTime = timeText ? parseTimeText(timeText) : undefined
    const isTimeInvalid = Boolean(timeText && !typedTime)
    const keptTime = currentValue
      ? getTimeOfDay(currentValue, { hasSeconds })
      : "00:00"
    const nextValue =
      commit.value && hasTime && !isTimeInvalid
        ? setDateTime(commit.value, typedTime ?? keptTime)
        : isTimeInvalid
          ? undefined
          : commit.value
    const nextText = nextValue ? formatFieldText(nextValue) : commit.text
    setText(isTimeInvalid ? text : nextText)
    setIsTextInvalid(commit.isInvalid || isTimeInvalid)
    updateValue(nextValue)
    return { text: nextText, isInvalid: commit.isInvalid || isTimeInvalid }
  }

  const typedDate = editable
    ? parseDateText(hasTime ? splitDateTimeText(text).dateText : text, {
        ...formatOptions,
        referenceDate: new Date(),
      })
    : undefined

  const label = inputProps["aria-label"] ?? inputProps.accessibilityLabel
  const dateText = currentValue
    ? formatDateValue(currentValue, formatOptions)
    : ""
  const timeText =
    currentValue && hasTime
      ? formatTimeValue(getTimeOfDay(currentValue, { hasSeconds }), {
          hourCycle,
        })
      : ""
  const visibleText = currentValue
    ? hasTime
      ? `${dateText} ${timeText}`
      : text
    : (inputProps.placeholder ??
      (hasTime ? labels.pickDateTime : labels[PLACEHOLDERS[granularity]]))

  const disabledDays = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ]

  return (
    <View
      data-slot="date-picker"
      className={cn("cn-date-picker min-w-0", className)}
    >
      <Popover open={isOpen} onOpenChange={changeOpen}>
        {editable ? (
          <InputGroup>
            <InputGroupInput
              value={text}
              aria-invalid={Boolean(ariaInvalid) || isTextInvalid}
              editable={!disabled}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="done"
              className="cn-date-picker-text"
              onChangeText={(nextText) => {
                setText(nextText)
                onChangeText?.(nextText)
              }}
              onBlur={(event) => {
                commitText()
                onBlur?.(event)
              }}
              onSubmitEditing={(event) => {
                commitText()
                onSubmitEditing?.(event)
              }}
              {...inputProps}
            />
            <InputGroupAddon align="inline-end">
              <PopoverTrigger
                disabled={disabled}
                render={
                  <InputGroupButton
                    variant="ghost"
                    size="icon-xs"
                    aria-label={calendarLabel}
                    data-open={isOpen}
                    className="cn-date-picker-trigger"
                  />
                }
              >
                <CalendarIcon />
              </PopoverTrigger>
            </InputGroupAddon>
          </InputGroup>
        ) : (
          <PopoverTrigger
            disabled={disabled}
            render={
              <Button
                variant="outline"
                accessibilityRole="button"
                aria-label={getDateFieldName(label, visibleText)}
                data-slot="date-picker-field"
                // The website's field padding, so a date and time fit a narrow column.
                className="justify-start px-(--density-10)"
              />
            }
          >
            <CalendarIcon />
            {currentValue && hasTime ? (
              // The time follows the date a step quieter, as on the website.
              // The date gives way first, so the time stays whole.
              <>
                <Text
                  data-slot="date-picker-value"
                  numberOfLines={1}
                  className="cn-date-picker-field-text shrink"
                >
                  {dateText}
                </Text>
                <Text
                  data-slot="date-picker-field-time"
                  numberOfLines={1}
                  className="cn-date-picker-field-time shrink-0"
                >
                  {timeText}
                </Text>
              </>
            ) : (
              <Text
                data-slot="date-picker-value"
                data-placeholder={!currentValue}
                numberOfLines={1}
                className="cn-date-picker-field-text shrink"
              >
                {visibleText}
              </Text>
            )}
          </PopoverTrigger>
        )}
        <PopoverContent
          align="end"
          aria-label={calendarLabel}
          className="cn-date-picker-content"
        >
          {granularity === "day" ? (
            <View
              data-slot="date-picker-panel"
              className="cn-date-picker-panel"
            >
              <View
                data-slot="date-picker-body"
                className={cn(
                  "cn-date-picker-body",
                  isWide && hasTime && "flex-row"
                )}
              >
                <Calendar
                  mode="single"
                  selected={draftDay}
                  month={shownMonth}
                  onMonthChange={setShownMonth}
                  onSelect={selectDate}
                  locale={props.locale}
                  disabled={disabledDays}
                  startMonth={minDate}
                  endMonth={maxDate}
                />
                {hasTime && (
                  <View
                    data-slot="date-picker-time"
                    data-wide={isWide}
                    className="cn-date-picker-time"
                  >
                    {isWide && (
                      <Text
                        aria-hidden
                        data-slot="date-picker-time-header"
                        className="cn-date-picker-time-header"
                      >
                        {labels.time}
                      </Text>
                    )}
                    <TimeWheel
                      value={draftTime}
                      onValueChange={selectTime}
                      hourCycle={hourCycle}
                      hasSeconds={hasSeconds}
                      step={step}
                      label={timeLabel}
                      rows={isWide ? 7 : 4}
                      className="cn-date-picker-time-wheel"
                    />
                  </View>
                )}
              </View>
              {hasTime && (
                <View
                  data-slot="date-picker-footer"
                  className="cn-date-picker-footer flex-row items-center"
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!canPickNow}
                    onPress={pickNow}
                  >
                    {labels.now}
                  </Button>
                  <View className="flex-1" />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!draftDay}
                    onPress={clearValue}
                  >
                    {labels.clear}
                  </Button>
                  <Button size="sm" onPress={() => changeOpen(false)}>
                    {labels.done}
                  </Button>
                </View>
              )}
            </View>
          ) : (
            <DatePickerGrid
              value={currentValue}
              defaultFocus={typedDate ?? currentValue}
              granularity={granularity}
              minDate={minDate}
              maxDate={maxDate}
              locale={locale}
              label={calendarLabel}
              onSelect={selectDate}
            />
          )}
        </PopoverContent>
      </Popover>
    </View>
  )
}

export { DatePicker }
