import * as React from "react"
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  IconProvider,
} from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import * as PopoverPrimitive from "@rn-primitives/popover"
import { cn } from "cn"
import {
  type GestureResponderEvent,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import Animated from "react-native-reanimated"

import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback, useMountFeedback } from "@/registry/native/lib/feedback"
import {
  FluidHoverArea,
  FluidHoverHighlight,
  FluidHoverProvider,
  FluidHoverSelection,
  useFluidHover,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import {
  useChevronIcon,
  useIconStroke,
  useMarkIcon,
} from "@/registry/native/lib/icon-stroke"
import {
  MenuStaggerScope,
  MenuStaggerView,
} from "@/registry/native/lib/menu-stagger"
import { useSurfaceAnimation } from "@/registry/native/lib/motion"
import {
  COLLISION_INSETS,
  getFittedSide,
  getMenuMaxHeight,
  getMenuMinWidth,
  getTextContent,
  getVerticalSide,
  useTriggerOpen,
} from "@/registry/native/lib/overlay-model"
import { PortalScope, usePortalScope } from "@/registry/native/lib/portal-scope"
import {
  getSelectLabel,
  getSelectPresentation,
  isSelectValueEmpty,
  isValueSelected,
  type SelectItems,
  toggleSelectValue,
} from "@/registry/native/lib/select-model"
import {
  SheetSurface,
  SheetSurfaceScrollView,
} from "@/registry/native/lib/sheet-surface"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

type SelectContextValue = {
  value: unknown
  items: SelectItems | undefined
  labels: ReadonlyMap<unknown, string>
  multiple: boolean
  disabled: boolean
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  triggerRef: React.RefObject<PopoverPrimitive.TriggerRef | null>
  choose: (value: unknown) => void
  registerLabel: (value: unknown, label: string) => void
}

const SelectContext = React.createContext<SelectContextValue | null>(null)

// Where the selected row names itself: a value can be anything, a row's key can't.
const SelectSelectedRowContext = React.createContext<
  ((key: string | undefined) => void) | null
>(null)

function useSelect() {
  const context = React.use(SelectContext)
  if (!context) throw new Error("useSelect must be used within a Select.")
  return context
}

function Select<Value = string, Multiple extends boolean | undefined = false>({
  items,
  value,
  defaultValue,
  onValueChange,
  multiple,
  open,
  defaultOpen,
  onOpenChange,
  disabled = false,
  ...props
}: Omit<PopoverPrimitive.RootProps, "onOpenChange"> & {
  items?: SelectItems
  value?: (Multiple extends true ? readonly Value[] : Value) | null
  defaultValue?: (Multiple extends true ? readonly Value[] : Value) | null
  onValueChange?: (
    value: Multiple extends true ? Value[] : Value | null
  ) => void
  multiple?: Multiple
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
}) {
  const trigger = useTriggerOpen<PopoverPrimitive.TriggerRef>({
    open,
    defaultOpen,
    onOpenChange,
  })
  const [current, setCurrent] = useControllableState<unknown>({
    prop: value,
    defaultProp: defaultValue ?? null,
    // The one place the values, untyped inside, meet the caller's own type.
    onChange: (next) => onValueChange?.(next as never),
  })
  const [labels, setLabels] = React.useState<ReadonlyMap<unknown, string>>(
    () => new Map()
  )
  const registerLabel = React.useCallback((entry: unknown, label: string) => {
    setLabels((previous) =>
      previous.get(entry) === label
        ? previous
        : new Map(previous).set(entry, label)
    )
  }, [])
  const isMultiple = Boolean(multiple)
  const { isOpen, setIsOpen, triggerRef } = trigger
  const context: SelectContextValue = {
    value: current,
    items,
    labels,
    multiple: isMultiple,
    disabled,
    isOpen,
    setIsOpen,
    triggerRef,
    registerLabel,
    choose: (next) => {
      setCurrent(toggleSelectValue(current, next, isMultiple))
      if (!isMultiple) setIsOpen(false)
    },
  }
  return (
    <SelectContext value={context}>
      <PopoverPrimitive.Root
        data-slot="select"
        onOpenChange={trigger.onOpenChange}
        {...props}
      />
    </SelectContext>
  )
}

function SelectGroup({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="select-group"
      role="group"
      className={cn("cn-select-group", className)}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function SelectValue({
  className,
  children,
  placeholder,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode | ((value: unknown) => React.ReactNode)
  placeholder?: React.ReactNode
}) {
  const { items, labels, value } = useSelect()
  const isEmpty = isSelectValueEmpty(value)
  const labelOf = (entry: unknown) =>
    getSelectLabel(items, entry) ?? labels.get(entry) ?? String(entry)
  // Only text joins into one label; an element would read [object Object].
  const textOf = (entry: unknown) => {
    const label = labelOf(entry)
    return typeof label === "string" || typeof label === "number"
      ? String(label)
      : (labels.get(entry) ?? String(entry))
  }
  const label = Array.isArray(value)
    ? value.map(textOf).join(", ")
    : labelOf(value)
  const content =
    typeof children === "function"
      ? children(value)
      : (children ??
        (isEmpty ? (getSelectLabel(items, null) ?? placeholder) : label))
  return (
    <Text
      data-slot="select-value"
      data-placeholder={isEmpty}
      numberOfLines={1}
      className={cn("cn-select-value shrink grow", className)}
      {...props}
    >
      {content}
    </Text>
  )
}

function SelectTrigger({
  className,
  size = "default",
  disabled,
  "aria-invalid": isInvalid,
  children,
  ...props
}: Omit<PopoverPrimitive.TriggerProps, "children"> & {
  size?: "sm" | "default"
  "aria-invalid"?: boolean
  children?: React.ReactNode
}) {
  const chevron = useChevronIcon()
  const select = useSelect()
  const { density, height } = useControlSize(size)
  return (
    <DensityScope density={density}>
      <TextStyle className="cn-select-trigger-text">
        <PopoverPrimitive.Trigger
          ref={select.triggerRef}
          data-slot="select-trigger"
          data-size={size}
          data-invalid={Boolean(isInvalid)}
          role="combobox"
          aria-invalid={isInvalid}
          disabled={disabled ?? select.disabled}
          hitSlop={getTouchSlop(height)}
          className={cn(
            "cn-select-trigger flex-row items-center justify-between disabled:opacity-50",
            className
          )}
          {...props}
        >
          {renderTextChildren(children)}
          <View className="cn-select-trigger-icon shrink-0">
            <TextStyle className="cn-select-trigger-icon-text">
              <ChevronDownIcon {...chevron} />
            </TextStyle>
          </View>
        </PopoverPrimitive.Trigger>
      </TextStyle>
    </DensityScope>
  )
}

// The primitive's portal renders this only while the popover is open.
function SelectFeedback() {
  useMountFeedback("popup")
  return null
}

/**
 * The list: FluidHoverScrollList's drag and its scroll view, with the selection
 * sliding under the rows as on the website, which that list doesn't draw.
 */
function SelectList({
  ScrollComponent = ScrollView,
  onLayout,
  onContentSizeChange,
  children,
  ...props
}: React.ComponentProps<typeof ScrollView> & {
  ScrollComponent?: React.ComponentType<React.ComponentProps<typeof ScrollView>>
}) {
  const [selected, setSelected] = React.useState<string>()
  const [viewport, setViewport] = React.useState(0)
  const [content, setContent] = React.useState(0)
  const fluid = useFluidHover({
    selected,
    track: content > viewport + 1 ? "hold" : "drag",
  })
  return (
    <ScrollComponent
      alwaysBounceVertical={false}
      keyboardShouldPersistTaps="handled"
      onLayout={(event) => {
        setViewport(event.nativeEvent.layout.height)
        onLayout?.(event)
      }}
      onContentSizeChange={(width, height) => {
        setContent(height)
        onContentSizeChange?.(width, height)
      }}
      {...props}
    >
      <FluidHoverProvider fluid={fluid}>
        <FluidHoverArea fluid={fluid}>
          <View ref={fluid.attach} className="relative">
            <FluidHoverSelection selection={fluid.selection} />
            <FluidHoverHighlight hover={fluid.hover} />
            <SelectSelectedRowContext value={setSelected}>
              {children}
            </SelectSelectedRowContext>
          </View>
        </FluidHoverArea>
      </FluidHoverProvider>
    </ScrollComponent>
  )
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  alignItemWithTrigger = true,
  insets = COLLISION_INSETS,
  onLayout,
  ...props
}: Omit<PopoverPrimitive.ContentProps, "side"> & {
  side?: "top" | "right" | "bottom" | "left"
  /** On the website this lines the selected item up with the trigger. */
  alignItemWithTrigger?: boolean
}) {
  const select = useSelect()
  const scope = usePortalScope()
  const { width, height } = useWindowDimensions()
  const { triggerPosition } = PopoverPrimitive.useRootContext()
  const [contentHeight, setContentHeight] = React.useState<number | null>(null)
  const verticalSide = getFittedSide({
    side: getVerticalSide(side),
    triggerY: triggerPosition?.pageY,
    triggerHeight: triggerPosition?.height,
    contentHeight,
    offset: sideOffset,
    windowHeight: height,
    insets,
  })
  const { entering, exiting, origin } = useSurfaceAnimation("popup", {
    side: verticalSide,
    align,
  })
  const presentation = getSelectPresentation(width)

  if (presentation === "sheet") {
    return (
      <SheetSurface
        data-slot="select-content"
        data-presentation={presentation}
        open={select.isOpen}
        onOpenChange={select.setIsOpen}
        side="bottom"
        className={cn("cn-select-content cn-select-content-logical", className)}
      >
        <SelectContext value={select}>
          <TextStyle className="cn-select-text">
            <View className="cn-select-sheet-handle items-center">
              <View className="cn-select-sheet-handle-bar" />
            </View>
            <SelectList ScrollComponent={SheetSurfaceScrollView} role="list">
              {renderTextChildren(children)}
            </SelectList>
          </TextStyle>
        </SelectContext>
      </SheetSurface>
    )
  }

  return (
    <PopoverPrimitive.Portal hostName={scope.hostName}>
      <PortalScope {...scope}>
        <PopoverPrimitive.Overlay aria-modal className="absolute inset-0">
          <PopoverPrimitive.Content
            side={verticalSide}
            sideOffset={sideOffset}
            align={align}
            alignOffset={alignOffset}
            insets={insets}
            {...props}
            onLayout={(event) => {
              setContentHeight(event.nativeEvent.layout.height)
              onLayout?.(event)
            }}
          >
            <Animated.View
              data-slot="select-content"
              data-presentation={presentation}
              data-align-trigger={alignItemWithTrigger}
              entering={entering}
              exiting={exiting}
              style={[
                origin,
                { minWidth: getMenuMinWidth(triggerPosition?.width, width) },
              ]}
              className={cn(
                "cn-select-content cn-select-content-logical",
                className
              )}
            >
              <SelectFeedback />
              <SelectContext value={select}>
                <TextStyle className="cn-select-text">
                  <SelectList
                    role="list"
                    style={{ maxHeight: getMenuMaxHeight(height, width) }}
                  >
                    <MenuStaggerScope>
                      {renderTextChildren(children)}
                    </MenuStaggerScope>
                  </SelectList>
                </TextStyle>
              </SelectContext>
            </Animated.View>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Overlay>
      </PortalScope>
    </PopoverPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <MenuStaggerView>
      <Text
        data-slot="select-label"
        className={cn("cn-select-label", className)}
        {...props}
      />
    </MenuStaggerView>
  )
}

// A selected row reads foreground and semibold; a lit one foreground, with a heavier icon.
function SelectItemText({
  isSelected,
  isLit,
  children,
}: {
  isSelected: boolean
  isLit: boolean
  children?: React.ReactNode
}) {
  return (
    <TextStyle
      eases
      className={
        isSelected
          ? cn("cn-select-item-label cn-select-item-label-selected")
          : isLit
            ? cn("cn-select-item-label cn-select-item-label-lit")
            : cn("cn-select-item-label")
      }
    >
      <IconProvider strokeWidth={useIconStroke(isLit)}>{children}</IconProvider>
    </TextStyle>
  )
}

function SelectItem({
  className,
  children,
  value = null,
  label,
  disabled,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children" | "onPress"> & {
  value?: unknown
  /** What the trigger shows when the children aren't plain text. */
  label?: string
  /** After a drag, letting go over the row runs this with no press to pass on. */
  onPress?: (event?: GestureResponderEvent) => void
  children?: React.ReactNode
}) {
  const indicatorIcon = useMarkIcon()
  const { choose, multiple, registerLabel, value: current } = useSelect()
  const isSelected = isValueSelected(current, value, multiple)
  const text = label ?? getTextContent(children)
  const feedback = useFeedback()
  const setSelectedRow = React.use(SelectSelectedRowContext)
  const { key, isLit, rowProps } = useFluidRow({
    ...props,
    disabled,
    onActivate: () => {
      feedback("pick")
      choose(value)
      onPress?.()
    },
  })
  React.useEffect(() => {
    registerLabel(value, text)
  }, [registerLabel, text, value])
  // One selection slides between rows. With several chosen, each row fills itself.
  const isSlidingSelection = isSelected && !multiple
  React.useLayoutEffect(() => {
    if (!isSlidingSelection) return
    setSelectedRow?.(key)
    return () => setSelectedRow?.(undefined)
  }, [isSlidingSelection, key, setSelectedRow])
  return (
    <MenuStaggerView>
      <SelectItemText isSelected={isSelected} isLit={isLit}>
        <Pressable
          data-slot="select-item"
          data-selected={isSelected}
          data-multiple={multiple}
          role="option"
          aria-selected={isSelected}
          aria-disabled={disabled ?? undefined}
          disabled={disabled}
          className={cn(
            "cn-select-item relative w-full flex-row items-center disabled:opacity-50",
            className
          )}
          onPress={(event: GestureResponderEvent) => {
            feedback("pick")
            choose(value)
            onPress?.(event)
          }}
          {...props}
          {...rowProps}
        >
          <View className="cn-select-item-text shrink flex-row items-center">
            {renderTextChildren(children)}
          </View>
          {isSelected ? (
            <View
              pointerEvents="none"
              className="cn-select-item-indicator cn-select-item-indicator-icon absolute items-center justify-center"
            >
              <TextStyle className="cn-select-item-indicator-text">
                <CheckIcon {...indicatorIcon} />
              </TextStyle>
            </View>
          ) : null}
        </Pressable>
      </SelectItemText>
    </MenuStaggerView>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <MenuStaggerView kind="rule">
      <View
        data-slot="select-separator"
        role="separator"
        pointerEvents="none"
        className={cn("cn-select-separator", className)}
        {...props}
      />
    </MenuStaggerView>
  )
}

/**
 * On the website these scroll a long list under a pointer. A touch list scrolls
 * itself, so SelectContent doesn't render them; they show an arrow if placed.
 */
function SelectScrollUpButton({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <TextStyle className="cn-select-scroll-button-text">
      <View
        data-slot="select-scroll-up-button"
        aria-hidden
        className={cn(
          "cn-select-scroll-up-button w-full items-center justify-center",
          className
        )}
        {...props}
      >
        {children ?? <ChevronUpIcon />}
      </View>
    </TextStyle>
  )
}

function SelectScrollDownButton({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <TextStyle className="cn-select-scroll-button-text">
      <View
        data-slot="select-scroll-down-button"
        aria-hidden
        className={cn(
          "cn-select-scroll-down-button w-full items-center justify-center",
          className
        )}
        {...props}
      >
        {children ?? <ChevronDownIcon />}
      </View>
    </TextStyle>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
