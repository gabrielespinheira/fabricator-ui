"use client"

// Controls: the settings panel of a design tool, an editor or a playground.
// `Controls` holds the values; each value control reads and writes one of them
// by `name`. A change reaches only the row it belongs to, so a panel of
// hundreds of rows follows a drag at the display's frame rate.
//
// It has no frame of its own: put it in a Card, a Sidebar or an App Shell
// panel. For a form with a submit button, use Field.
import * as React from "react"
import { cn } from "cn"

import {
  ControlsContext,
  type ControlsStateProps,
  useControls,
  useControlsCheck,
  useControlsContext,
  useControlsRoot,
  useControlsSearch,
} from "@/registry/bases/__base__/hooks/use-controls"
import {
  type ControlValues,
  toControlsJson,
} from "@/registry/bases/__base__/lib/controls-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { InputSearch } from "@/registry/bases/__base__/ui/input-group"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ControlsProps<T extends object> = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange"
> &
  ControlsStateProps<T> & {
    /** The width of the labels, as CSS. A third of the row when left out. */
    labelWidth?: string
    /** Keeps a column before the labels for each row's `action`. */
    gutter?: boolean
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
  style,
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
  const rootStyle: React.CSSProperties & { "--controls-label-width"?: string } =
    { "--controls-label-width": labelWidth, ...style }
  return (
    <ControlsContext value={context}>
      <div
        data-slot="controls"
        data-size={size}
        data-gutter={gutter || undefined}
        aria-busy={loading || undefined}
        className={cn(
          "cn-controls group/controls @container/controls flex min-w-0 flex-col",
          className
        )}
        style={rootStyle}
        {...props}
      />
    </ControlsContext>
  )
}

function ControlsHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="controls-header"
      className={cn("cn-controls-header flex items-center", className)}
      {...props}
    />
  )
}

function ControlsTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="controls-title"
      className={cn("cn-controls-title min-w-0 flex-1 truncate", className)}
      {...props}
    >
      {children}
    </h2>
  )
}

function ControlsActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="controls-actions"
      className={cn(
        "cn-controls-actions flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/** The part that scrolls, between a header and a footer that stay. */
function ControlsBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="controls-body"
      className={cn("cn-controls-body flex flex-col", className)}
      {...props}
    />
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
      className={cn("cn-controls-tabs flex flex-col", className)}
      {...props}
    >
      <div className="cn-controls-tabs-bar flex">
        <TabsList>
          {items.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {children}
    </Tabs>
  )
}

function ControlsTabsPanel({
  className,
  ...props
}: React.ComponentProps<typeof TabsContent>) {
  return (
    <TabsContent
      data-slot="controls-tabs-panel"
      className={cn("cn-controls-tabs-panel flex flex-col", className)}
      {...props}
    />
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
    <div
      data-slot="controls-search"
      className={cn("cn-controls-search", className)}
    >
      <InputSearch
        placeholder={placeholder}
        aria-label={ariaLabel}
        value={query}
        onValueChange={(next) => {
          panel?.search.setQuery(next)
          onValueChange?.(next)
        }}
        {...props}
      />
    </div>
  )
}

/** What the panel says when the search finds nothing. */
function ControlsEmpty({
  className,
  children = "No settings found",
  ...props
}: React.ComponentProps<"p">) {
  const isEmpty = useControlsSearch(({ result }) => result?.rows.size === 0)
  return (
    <p
      data-slot="controls-empty"
      role="status"
      hidden={!isEmpty}
      className={cn("cn-controls-empty", className)}
      {...props}
    >
      {isEmpty ? children : null}
    </p>
  )
}

function ControlsFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="controls-footer"
      className={cn("cn-controls-footer flex items-center", className)}
      {...props}
    />
  )
}

/** Puts every value back to its default. Off while nothing has changed. */
function ControlsReset({
  children = "Reset all",
  onClick,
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
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) store.reset()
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
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const store = useControls()
  const [isCopied, setIsCopied] = React.useState(false)
  React.useEffect(() => {
    if (!isCopied) return
    const timer = window.setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [isCopied])
  return (
    <Button
      data-slot="controls-copy"
      variant="ghost"
      size="sm"
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        void navigator.clipboard
          .writeText(toControlsJson(store.get()))
          .then(() => setIsCopied(true))
      }}
      {...props}
    >
      {isCopied ? (
        <IconPlaceholder
          lucide="CheckIcon"
          tabler="IconCheck"
          hugeicons="Tick02Icon"
          phosphor="CheckIcon"
          remixicon="RiCheckLine"
          data-icon="inline-start"
        />
      ) : (
        <IconPlaceholder
          lucide="CopyIcon"
          tabler="IconCopy"
          hugeicons="Copy01Icon"
          phosphor="CopyIcon"
          remixicon="RiFileCopyLine"
          data-icon="inline-start"
        />
      )}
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
} from "@/registry/bases/__base__/ui/control"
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
} from "@/registry/bases/__base__/ui/control-number"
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
} from "@/registry/bases/__base__/ui/control-choice"
export {
  ControlButton,
  ControlText,
  ControlTextarea,
  ControlValue,
  type ControlButtonProps,
  type ControlTextareaProps,
  type ControlTextProps,
} from "@/registry/bases/__base__/ui/control-text"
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
} from "@/registry/bases/__base__/ui/control-layout"
export {
  ControlColor,
  ControlFill,
  ControlGradient,
  type ControlColorProps,
  type ControlFillProps,
  type ControlGradientProps,
} from "@/registry/bases/__base__/ui/control-color"
export {
  ControlFile,
  ControlImage,
  type ControlFileProps,
  type ControlFileValue,
  type ControlImageProps,
} from "@/registry/bases/__base__/ui/control-file"
export {
  ControlEasing,
  ControlSpring,
  ControlTransition,
  type ControlEasingProps,
  type ControlSpringProps,
  type ControlTransitionProps,
} from "@/registry/bases/__base__/ui/control-motion"
export {
  ControlList,
  ControlObject,
  ControlVariable,
  type ControlListProps,
  type ControlObjectProps,
  type ControlVariableProps,
} from "@/registry/bases/__base__/ui/control-list"
export {
  useControl,
  useControls,
  useControlsStore,
  useControlValue,
  useControlValues,
} from "@/registry/bases/__base__/hooks/use-controls"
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
} from "@/registry/bases/__base__/lib/controls-model"
