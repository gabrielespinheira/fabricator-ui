// Controls: the settings panel of a design tool, an editor or a playground.
// `Controls` holds the values; each value control reads and writes one of them
// by `name`. A change reaches only the row it belongs to.
//
// It has no frame of its own: put it in a Card, a Sidebar or an App Shell
// panel. For a form with a submit button, use Field.
import * as React from "react"
import { CheckIcon, CopyIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import {
  AccessibilityInfo,
  type DimensionValue,
  type LayoutChangeEvent,
  ScrollView,
  View,
} from "react-native"

import {
  ControlsContext,
  type ControlsStateProps,
  useControls,
  useControlsCheck,
  useControlsContext,
  useControlsRoot,
  useControlsSearch,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  type ControlValues,
  toControlsJson,
} from "@/registry/fabricator/shared/lib/controls-model"
import { Button } from "@/registry/native/ui/button"
import {
  ControlGroup,
  ControlsLayoutContext,
} from "@/registry/native/ui/control"
import { DensityProvider, useControlSize } from "@/registry/native/ui/density"
import { InputSearch } from "@/registry/native/ui/input-group"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"

type ControlsProps<T extends object> = Omit<
  React.ComponentProps<typeof View>,
  "children"
> &
  ControlsStateProps<T> & {
    /** The width of the labels: `120`, `"120px"` or `"40%"`. A third of the row when left out. */
    labelWidth?: string | number
    /** Keeps a column before the labels for each row's `action`. */
    gutter?: boolean
    children?: React.ReactNode
  }

const DEFAULT_LABEL_WIDTH = "36%"

// Under this a label goes over its control, as under 15rem on the website.
const NARROW_WIDTH = 240

/** The website's lengths as React Native takes them. */
function getLabelWidth(width: string | number | undefined): DimensionValue {
  if (width === undefined) return DEFAULT_LABEL_WIDTH
  if (typeof width === "number") return width
  if (width.endsWith("%")) return width as `${number}%`
  const [, amount, unit] = /^([\d.]+)(px|rem)?$/.exec(width) ?? []
  if (!amount) return DEFAULT_LABEL_WIDTH
  return Number(amount) * (unit === "rem" ? 16 : 1)
}

function Controls<T extends object = ControlValues>({
  store,
  values,
  defaultValues,
  mixedValues,
  onValuesChange,
  onValuesCommitted,
  disabled,
  readOnly,
  loading,
  variant,
  size = "sm",
  labelWidth,
  gutter = false,
  className,
  children,
  onLayout,
  ...props
}: ControlsProps<T>) {
  const context = useControlsRoot<T>({
    store,
    values,
    defaultValues,
    mixedValues,
    onValuesChange,
    onValuesCommitted,
    disabled,
    readOnly,
    loading,
    variant,
    size,
  })
  const [isNarrow, setIsNarrow] = React.useState(false)
  const layout = React.useMemo(
    () => ({
      labelWidth: getLabelWidth(labelWidth),
      hasGutter: gutter,
      isNarrow,
      isFlush: false,
    }),
    [labelWidth, gutter, isNarrow]
  )
  // A finger never gets compact rows, so only `lg` leaves the device's density.
  const { density } = useControlSize(size === "lg" ? "lg" : undefined)
  const panel = (
    <View
      data-slot="controls"
      data-size={size}
      aria-busy={loading}
      className={cn("cn-controls min-w-0 overflow-hidden", className)}
      onLayout={(event: LayoutChangeEvent) => {
        const { width } = event.nativeEvent.layout
        if (width > 0) setIsNarrow(width < NARROW_WIDTH)
        onLayout?.(event)
      }}
      {...props}
    >
      <PanelRows>{children}</PanelRows>
    </View>
  )
  return (
    <ControlsContext value={context}>
      <ControlsLayoutContext value={layout}>
        {density ? (
          <DensityProvider density={density}>{panel}</DensityProvider>
        ) : (
          panel
        )}
      </ControlsLayoutContext>
    </ControlsContext>
  )
}

/**
 * The first and last rows of a panel keep off its edge. Its own parts bring
 * their space with them, so only a row that starts or ends the run adds some.
 */
function PanelRows({ children }: { children: React.ReactNode }) {
  const items = React.Children.toArray(children)
  return (
    <>
      {needsEdge(items[0]) ? <View className="cn-controls-edge" /> : null}
      {children}
      {needsEdge(items.at(-1)) ? <View className="cn-controls-edge" /> : null}
    </>
  )
}

function needsEdge(child: React.ReactNode) {
  return !(React.isValidElement(child) && PANEL_PARTS.has(child.type))
}

function ControlsHeader({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="controls-header"
      className={cn("cn-controls-header flex-row items-center", className)}
      {...props}
    />
  )
}

function ControlsTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="controls-title"
      role="heading"
      numberOfLines={1}
      className={cn("cn-controls-title min-w-0 flex-1", className)}
      {...props}
    />
  )
}

function ControlsActions({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="controls-actions"
      className={cn(
        "cn-controls-actions shrink-0 flex-row items-center",
        className
      )}
      {...props}
    />
  )
}

/** The part that scrolls, between a header and a footer that stay. */
function ControlsBody({
  className,
  children,
  ...props
}: React.ComponentProps<typeof ScrollView>) {
  return (
    <ScrollView
      data-slot="controls-body"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      className={cn("cn-controls-body", className)}
      {...props}
    >
      <PanelRows>{children}</PanelRows>
    </ScrollView>
  )
}

type ControlsTabsProps = React.ComponentProps<typeof Tabs> & {
  items: readonly { value: string; label: React.ReactNode }[]
}

/** Splits a long panel: Design, Animate, Export. */
function ControlsTabs({
  items,
  className,
  children,
  ...props
}: ControlsTabsProps) {
  return (
    <Tabs
      data-slot="controls-tabs"
      className={cn("cn-controls-tabs", className)}
      {...props}
    >
      <View className="cn-controls-tabs-bar flex-row">
        <TabsList>
          {items.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </View>
      {children}
    </Tabs>
  )
}

function ControlsTabsPanel({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsContent>) {
  // With a body of its own, what stands beside it stays: a search over the rows.
  const hasBody = React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === ControlsBody
  )
  return (
    <TabsContent
      data-slot="controls-tabs-panel"
      className={cn("cn-controls-tabs-panel", className)}
      {...props}
    >
      {hasBody ? children : <ControlsBody>{children}</ControlsBody>}
    </TabsContent>
  )
}

/** Filters the rows by label, group title and keywords as you type. */
function ControlsSearch({
  className,
  placeholder = "Search",
  "aria-label": ariaLabel = "Search settings",
  onValueChange,
  ...props
}: Omit<React.ComponentProps<typeof InputSearch>, "value">) {
  const panel = useControlsContext()
  const query = useControlsSearch((state) => state.query)
  return (
    <View
      data-slot="controls-search"
      className={cn("cn-controls-search", className)}
    >
      <InputSearch
        placeholder={placeholder}
        accessibilityLabel={ariaLabel}
        value={query}
        onValueChange={(next) => {
          panel?.search.setQuery(next)
          onValueChange?.(next)
        }}
        {...props}
      />
    </View>
  )
}

/** What the panel says when the search finds nothing. */
function ControlsEmpty({
  className,
  children = "No settings found",
  ...props
}: React.ComponentProps<typeof Text>) {
  const isEmpty = useControlsSearch(({ result }) => result?.rows.size === 0)
  if (!isEmpty) return null
  return (
    <Text
      data-slot="controls-empty"
      accessibilityLiveRegion="polite"
      className={cn("cn-controls-empty", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

function ControlsFooter({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="controls-footer"
      className={cn("cn-controls-footer flex-row items-center", className)}
      {...props}
    />
  )
}

/** The parts that bring their own space to a panel's edge. */
const PANEL_PARTS: ReadonlySet<unknown> = new Set([
  ControlGroup,
  ControlsBody,
  ControlsFooter,
  ControlsHeader,
  ControlsSearch,
  ControlsTabs,
])

/** Puts every value back to its default. Off while nothing has changed. */
function ControlsReset({
  children = "Reset all",
  onPress,
  disabled,
  ...props
}: React.ComponentProps<typeof Button>) {
  const store = useControls()
  const isModified = useControlsCheck(
    (current) => current.isModified(),
    undefined
  )
  const panel = useControlsContext()
  const isLocked = panel?.isDisabled || panel?.isLoading
  return (
    <Button
      data-slot="controls-reset"
      variant="ghost"
      size="sm"
      disabled={disabled ?? (!isModified || isLocked)}
      onPress={(event) => {
        onPress?.(event)
        store.reset()
      }}
      {...props}
    >
      {children}
    </Button>
  )
}

const COPIED_MS = 1600

/** Copies the values as JSON. */
function ControlsCopy({
  children = "Copy JSON",
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const store = useControls()
  const [isCopied, setIsCopied] = React.useState(false)
  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [isCopied])
  return (
    <Button
      data-slot="controls-copy"
      variant="ghost"
      size="sm"
      onPress={(event) => {
        onPress?.(event)
        void Clipboard.setStringAsync(toControlsJson(store.get())).then(() => {
          setIsCopied(true)
          AccessibilityInfo.announceForAccessibility("Copied")
        })
      }}
      {...props}
    >
      {isCopied ? <CheckIcon /> : <CopyIcon />}
      {children}
    </Button>
  )
}

export {
  Controls,
  ControlsActions,
  ControlsBody,
  ControlsCopy,
  ControlsEmpty,
  ControlsFooter,
  ControlsHeader,
  ControlsReset,
  ControlsSearch,
  ControlsTabs,
  ControlsTabsPanel,
  ControlsTitle,
  type ControlsProps,
  type ControlsTabsProps,
}
export {
  Control,
  ControlField,
  ControlGroup,
  ControlSeparator,
  type ControlGroupProps,
  type ControlProps,
} from "@/registry/native/ui/control"
export {
  ControlAngle,
  ControlNumber,
  ControlRange,
  ControlSlider,
  type ControlAngleProps,
  type ControlNumberProps,
  type ControlRangeProps,
  type ControlRangeValue,
  type ControlSliderProps,
} from "@/registry/native/ui/control-number"
export {
  ControlBoolean,
  ControlCheckbox,
  ControlCombobox,
  ControlSegmented,
  ControlSelect,
  ControlSwitch,
  type ControlBooleanProps,
  type ControlComboboxProps,
  type ControlOption,
  type ControlOptionGroup,
  type ControlSegmentedProps,
  type ControlSelectProps,
  type ControlToggleProps,
} from "@/registry/native/ui/control-choice"
export {
  ControlButton,
  ControlText,
  ControlTextarea,
  ControlValue,
  type ControlButtonProps,
  type ControlTextareaProps,
  type ControlTextProps,
} from "@/registry/native/ui/control-text"
export {
  ControlAlignment,
  ControlCorners,
  ControlPoint,
  ControlSides,
  ControlSize,
  ControlVector,
  type ControlAlignmentProps,
  type ControlAlignmentValue,
  type ControlCornersProps,
  type ControlPointProps,
  type ControlSidesProps,
  type ControlSizeProps,
  type ControlVectorProps,
} from "@/registry/native/ui/control-layout"
export {
  ControlColor,
  ControlFill,
  ControlGradient,
  type ControlColorProps,
  type ControlFillProps,
  type ControlGradientProps,
} from "@/registry/native/ui/control-color"
export {
  ControlFile,
  ControlImage,
  type ControlFileProps,
  type ControlFileValue,
  type ControlImageProps,
  type ControlPickedFile,
} from "@/registry/native/ui/control-file"
export {
  ControlEasing,
  ControlSpring,
  ControlTransition,
  type ControlEasingProps,
  type ControlSpringProps,
  type ControlTransitionProps,
} from "@/registry/native/ui/control-motion"
export {
  ControlList,
  ControlObject,
  ControlVariable,
  type ControlListProps,
  type ControlObjectProps,
  type ControlVariableProps,
} from "@/registry/native/ui/control-list"
export {
  useControl,
  useControls,
  useControlsStore,
  useControlValue,
  useControlValues,
} from "@/registry/fabricator/shared/hooks/use-controls"
export {
  createControlsStore,
  isMixed,
  mergeControlValues,
  MIXED,
  resolveControlVariables,
  type ControlChange,
  type ControlCondition,
  type ControlsStore,
  type ControlValues,
} from "@/registry/fabricator/shared/lib/controls-model"
