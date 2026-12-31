import * as React from "react"
import { ChevronDownIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  AccessibilityInfo,
  PanResponder,
  Pressable,
  View,
  type ViewProps,
} from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated from "react-native-reanimated"

import {
  type GetFileSource,
  PropertyFilesProvider,
} from "@/registry/fabricator/shared/hooks/use-property-files"
import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import {
  type PropertyListController,
  PropertyListProvider,
  type PropertyNotice,
  usePropertyList,
  usePropertyListContext,
  type UsePropertyListOptions,
} from "@/registry/fabricator/shared/hooks/use-property-list"
import {
  LocaleProvider,
  translate,
} from "@/registry/fabricator/shared/lib/locale"
import { PROPERTY_LABELS } from "@/registry/fabricator/shared/lib/property-labels"
import {
  clampPropertyLabelWidth,
  PROPERTY_LABEL_WIDTH,
  stepPropertyLabelWidth,
} from "@/registry/fabricator/shared/lib/property-model"
import type { PropertyDefinition } from "@/registry/fabricator/shared/lib/property-types"
import { PropertyIcon } from "@/registry/native/lib/property-marks"
import {
  PropertySettings,
  PropertySettingsHost,
} from "@/registry/native/lib/property-settings"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/native/lib/sortable"
import { Button } from "@/registry/native/ui/button"
import { Drawer, DrawerContent } from "@/registry/native/ui/drawer"
import {
  PropertyEditor,
  type PropertyEditorProps,
} from "@/registry/native/ui/property-editor"
import {
  PropertyValue,
  useGlyphSize,
} from "@/registry/native/ui/property-value"
import { Text } from "@/registry/native/ui/text"

// The rows of Properties, as parts. The root holds the list and what each row
// needs to show and save a value, and the sheet a label's settings open in;
// the parts under it draw the rows, the button for the hidden ones and what
// went wrong.

// MARK: The root

/** How a row shows its value and edits it. */
type PropertyFieldOptions = {
  /** Makes an option from typed text and returns its value. */
  onOptionCreate?: PropertyEditorProps["onOptionCreate"]
  /** Picks and stores files, and returns how to reach them. */
  onFilesAdd?: PropertyEditorProps["onFilesAdd"]
  /** The app's own rules: why a value can't be kept. */
  validate?: PropertyEditorProps["validate"]
  renderValue?: (
    property: PropertyDefinition,
    value: unknown
  ) => React.ReactNode
  renderEditor?: (
    property: PropertyDefinition,
    value: unknown,
    onChange: (value: unknown) => void
  ) => React.ReactNode
  /** Whether a label opens its property's settings. It still drags without. */
  settings?: boolean
  /** A property's settings in parts of your choice, for `PropertySettings`. */
  renderSettings?: (property: PropertyDefinition) => React.ReactNode
}

const PropertyFieldContext = React.createContext<PropertyFieldOptions>({})

type PropertyListOwn = Omit<UsePropertyListOptions, "showsHidden">

type PropertyListRootProps = PropertyFieldOptions & {
  /** The link and picture of a file the app keeps under its own reference. */
  getFileSource?: GetFileSource
  children?: React.ReactNode
} & (
    | ({ list?: undefined } & UsePropertyListOptions)
    /** A list from `usePropertyList`, for what's outside the root. */
    | ({ list: PropertyListController } & {
        [Key in keyof UsePropertyListOptions]?: undefined
      })
  )

/** Holds a list of properties and everything people can do to it. */
function PropertyListRoot(props: PropertyListRootProps) {
  return props.list ? (
    <PropertyListScope {...props} list={props.list} />
  ) : (
    <OwnPropertyListRoot {...props} />
  )
}

function OwnPropertyListRoot(
  props: Extract<PropertyListRootProps, { list?: undefined }>
) {
  const list = usePropertyList(props)
  return (
    <PropertyListScope
      {...props}
      list={list}
      words={props.labels}
      locale={props.locale}
    />
  )
}

function PropertyListScope({
  list,
  words,
  locale,
  getFileSource,
  onOptionCreate,
  onFilesAdd,
  validate,
  renderValue,
  renderEditor,
  settings,
  renderSettings,
  children,
}: PropertyFieldOptions & {
  list: PropertyListController
  words?: UsePropertyListOptions["labels"]
  locale?: string
  getFileSource?: GetFileSource
  children?: React.ReactNode
}) {
  const { announcement } = list
  React.useEffect(() => {
    if (announcement) AccessibilityInfo.announceForAccessibility(announcement)
  }, [announcement])
  const field = React.useMemo(
    () => ({
      onOptionCreate,
      onFilesAdd,
      validate,
      renderValue,
      renderEditor,
      settings,
      renderSettings,
    }),
    [
      onFilesAdd,
      onOptionCreate,
      renderEditor,
      renderSettings,
      renderValue,
      settings,
      validate,
    ]
  )
  const content = (
    <PropertyListProvider list={list}>
      <PropertyFieldContext value={field}>
        {children}
        {list.isEditable && <PropertySettingsSheet />}
      </PropertyFieldContext>
    </PropertyListProvider>
  )
  const located =
    words || locale ? (
      <LocaleProvider
        locale={locale}
        labels={words && [translate(PROPERTY_LABELS, words)]}
      >
        {content}
      </LocaleProvider>
    ) : (
      content
    )
  return getFileSource ? (
    <PropertyFilesProvider getFileSource={getFileSource}>
      {located}
    </PropertyFilesProvider>
  ) : (
    located
  )
}

/** The settings of the property whose label was pressed. */
function PropertySettingsSheet() {
  const { properties, settings, closeSettings } = usePropertyListContext()
  const { renderSettings } = React.use(PropertyFieldContext)
  const property = properties.find(({ id }) => id === settings?.id)
  const initialPanel = settings?.panel
  const host = React.useMemo(
    () => property && { property, initialPanel, close: closeSettings },
    [closeSettings, initialPanel, property]
  )
  return (
    <Drawer
      open={host !== undefined}
      onOpenChange={(open) => {
        if (!open) closeSettings()
      }}
    >
      <DrawerContent>
        {host && (
          <PropertySettingsHost value={host}>
            {renderSettings?.(host.property) ?? (
              <PropertySettings key={host.property.id} />
            )}
          </PropertySettingsHost>
        )}
      </DrawerContent>
    </Drawer>
  )
}

/** Moving a property without a drag, for screen readers. */
function getMoveActions(
  list: PropertyListController,
  property: PropertyDefinition
): Pick<ViewProps, "accessibilityActions" | "onAccessibilityAction"> {
  const actions = ["move-up", "move-down"].flatMap((id) => {
    const command = list.getCommand(id, { property })
    return command?.canRun ? [{ name: id, label: command.label }] : []
  })
  if (!actions.length) return {}
  return {
    accessibilityActions: actions,
    onAccessibilityAction: ({ nativeEvent }) =>
      list.runCommand(nativeEvent.actionName, { property, source: "button" }),
  }
}

// MARK: The rows

/** What every row of a list needs to place and resize its label column. */
type PropertyColumns = {
  width: number | undefined
  isResizable: boolean
  isActive: boolean
  /** The width laid out, for a drag that starts from the default. */
  measure: (width: number) => void
  begin: () => void
  drag: (dx: number) => void
  end: () => void
  step: (key: string) => void
  listWidth: number
  laidOut: number
}

const PropertyColumnsContext = React.createContext<PropertyColumns | null>(null)

/** Where a row is among those shown. */
const RowIndexContext = React.createContext(0)

type PropertyListRowsProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** Draws a row; `PropertyListRow` by default. */
  children?: (property: PropertyDefinition, index: number) => React.ReactNode
  /** More after the last row. */
  end?: React.ReactNode
  /** The label column's width in points. Left out, it is the default. */
  labelWidth?: number
  defaultLabelWidth?: number
  /** Every change while the divider is dragged or adjusted. */
  onLabelWidthChange?: (width: number) => void
  /** Whether people can resize the label column. On by default. */
  isLabelResizable?: boolean
}

/** The rows, whose labels share one column. */
function PropertyListRows({
  children: drawRow,
  end,
  labelWidth: labelWidthProp,
  defaultLabelWidth,
  onLabelWidthChange,
  isLabelResizable = true,
  className,
  onLayout,
  ...props
}: PropertyListRowsProps) {
  const list = usePropertyListContext()
  const { rows } = list
  const [ownLabelWidth, setOwnLabelWidth] = React.useState(defaultLabelWidth)
  const labelWidth = labelWidthProp ?? ownLabelWidth
  const [listWidth, setListWidth] = React.useState(0)
  const [laidOut, setLaidOut] = React.useState(0)
  const [isActive, setIsActive] = React.useState(false)
  const dragStart = React.useRef(0)
  function resize(width: number) {
    setOwnLabelWidth(width)
    onLabelWidthChange?.(width)
  }
  const current = labelWidth ?? laidOut
  const columns: PropertyColumns = {
    width:
      labelWidth === undefined || !listWidth
        ? labelWidth
        : clampPropertyLabelWidth(labelWidth, listWidth),
    isResizable: isLabelResizable,
    isActive,
    measure: setLaidOut,
    begin: () => {
      dragStart.current = current
      setIsActive(true)
    },
    drag: (dx) =>
      resize(clampPropertyLabelWidth(dragStart.current + dx, listWidth)),
    end: () => setIsActive(false),
    step: (key) => {
      const next = stepPropertyLabelWidth(current, key, listWidth)
      if (next !== null) resize(next)
    },
    listWidth,
    laidOut: current,
  }
  return (
    <SortableProvider
      axis="y"
      onMove={({ id, toIndex }) => {
        const target = rows[toIndex]
        const property = rows.find((row) => row.id === id)
        // Rows can be hidden, so one moves to where another is.
        if (target && property)
          list.runCommand("reorder", {
            property,
            toIndex: list.properties.indexOf(target),
            source: "pointer",
          })
      }}
    >
      <View
        data-slot="properties"
        className={cn("cn-properties w-full flex-col", className)}
        onLayout={(event) => {
          setListWidth(event.nativeEvent.layout.width)
          onLayout?.(event)
        }}
        {...props}
      >
        <PropertyColumnsContext value={columns}>
          {rows.map((property, index) => (
            <RowIndexContext key={list.getPropertyKey(property)} value={index}>
              {drawRow ? (
                drawRow(property, index)
              ) : (
                <PropertyListRow property={property} />
              )}
            </RowIndexContext>
          ))}
        </PropertyColumnsContext>
        {end}
      </View>
    </SortableProvider>
  )
}

/**
 * The divider between labels and values: a strip in the gap of every row,
 * dragged sideways, lit together while it moves. The first row's strip is the
 * adjustable control screen readers reach.
 */
function PropertyLabelResizer({ isFirst }: { isFirst: boolean }) {
  const { labels } = usePropertyFormat()
  const columns = React.use(PropertyColumnsContext)
  const latest = React.useRef(columns)
  latest.current = columns
  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => latest.current?.begin(),
        onPanResponderMove: (_, gesture) => latest.current?.drag(gesture.dx),
        onPanResponderRelease: () => latest.current?.end(),
        onPanResponderTerminate: () => latest.current?.end(),
      }),
    []
  )
  if (!columns?.isResizable) return null
  return (
    <View
      data-slot="properties-resize"
      className="cn-properties-resize-cell"
      pointerEvents="box-none"
    >
      <View
        {...responder.panHandlers}
        data-active={columns.isActive || undefined}
        accessible={isFirst}
        importantForAccessibility={isFirst ? "yes" : "no-hide-descendants"}
        accessibilityRole="adjustable"
        accessibilityLabel={labels.labelWidth}
        accessibilityValue={{
          min: PROPERTY_LABEL_WIDTH.min,
          max: Math.max(
            PROPERTY_LABEL_WIDTH.min,
            columns.listWidth - PROPERTY_LABEL_WIDTH.valueMin
          ),
          now: Math.round(columns.laidOut),
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) =>
          columns.step(
            event.nativeEvent.actionName === "increment"
              ? "ArrowRight"
              : "ArrowLeft"
          )
        }
        className="cn-properties-resize absolute items-center"
      >
        <View
          data-active={columns.isActive || undefined}
          className="cn-properties-resize-bar"
        />
      </View>
    </View>
  )
}

type PropertyRowProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  property: PropertyDefinition
  /** What's beside the label; its value by default. */
  children?: React.ReactNode
}

/** A label and what's beside it. */
function PropertyRow({
  property,
  isFirst = false,
  onSettings,
  className,
  children,
  ...props
}: PropertyRowProps & {
  /** The first row's divider is the one screen readers adjust. */
  isFirst?: boolean
  onSettings?: () => void
}) {
  const { labels } = usePropertyFormat()
  return (
    <View
      data-slot="properties-row"
      className={cn("cn-properties-row flex-row items-start", className)}
      {...props}
    >
      <PropertyLabelColumn isFirst={isFirst}>
        {onSettings ? (
          <Pressable
            data-slot="properties-label"
            accessibilityRole="button"
            accessibilityLabel={labels.settingsOf(property.name)}
            accessibilityHint={property.description}
            className="cn-properties-label cn-properties-label-cell cn-properties-label-trigger flex-row items-center"
            onPress={onSettings}
          >
            <PropertyLabelText property={property} />
          </Pressable>
        ) : (
          <View
            data-slot="properties-label"
            className="cn-properties-label flex-row items-center"
          >
            <PropertyLabelText property={property} />
          </View>
        )}
      </PropertyLabelColumn>
      <PropertyLabelResizer isFirst={isFirst} />
      <View className="min-w-0 flex-1">{children}</View>
    </View>
  )
}

function PropertyLabelText({ property }: { property: PropertyDefinition }) {
  const glyph = useGlyphSize()
  return (
    <>
      <View
        data-slot="properties-label-icon"
        className="cn-properties-label-icon"
      >
        <PropertyIcon property={property} size={glyph} />
      </View>
      <Text
        data-slot="properties-label-text"
        numberOfLines={1}
        className="cn-properties-label-text shrink"
      >
        {property.name}
      </Text>
    </>
  )
}

/** The column every label shares. The first one says how wide it came out. */
function PropertyLabelColumn({
  isFirst,
  children,
}: {
  isFirst: boolean
  children: React.ReactNode
}) {
  const columns = React.use(PropertyColumnsContext)
  return (
    <View
      data-slot="properties-label-column"
      className="cn-properties-label-column"
      style={
        columns?.width === undefined ? undefined : { width: columns.width }
      }
      onLayout={
        isFirst
          ? (event) => columns?.measure(event.nativeEvent.layout.width)
          : undefined
      }
    >
      {children}
    </View>
  )
}

/**
 * A property of the list. Its label opens its settings and, held, is what it
 * is dragged by, where the app lets people change the properties.
 */
function PropertyListRow({ property, children, ...props }: PropertyRowProps) {
  const list = usePropertyListContext()
  const { settings: hasSettings = true } = React.use(PropertyFieldContext)
  const index = React.use(RowIndexContext)
  const content = children ?? <PropertyListValue property={property} />
  // With nothing to open and nowhere to go, a label is only a label.
  const isPressable =
    list.isEditable &&
    (hasSettings || list.canRunCommand("reorder", { property }))
  return isPressable ? (
    <PropertyEditableRow property={property} {...props}>
      {content}
    </PropertyEditableRow>
  ) : (
    <PropertyRow property={property} isFirst={index === 0} {...props}>
      {content}
    </PropertyRow>
  )
}

function PropertyEditableRow({
  property,
  className,
  children,
  style: ownStyle,
  onLayout: onOwnLayout,
  ...props
}: PropertyRowProps) {
  const list = usePropertyListContext()
  const { settings: hasSettings = true } = React.use(PropertyFieldContext)
  const { labels } = usePropertyFormat()
  const index = React.use(RowIndexContext)
  const canMove = list.canRunCommand("reorder", { property })
  const { gesture, style, onLayout, isDragging } = useSortableItem({
    id: property.id,
    index,
    disabled: !canMove,
  })
  return (
    <Animated.View
      data-slot="properties-row"
      data-dragging={isDragging}
      className={cn("cn-properties-row flex-row items-start", className)}
      {...props}
      style={[ownStyle, style]}
      onLayout={(event) => {
        onLayout(event)
        onOwnLayout?.(event)
      }}
    >
      <PropertyLabelColumn isFirst={index === 0}>
        <GestureDetector gesture={gesture}>
          <Pressable
            data-slot="properties-label"
            accessibilityRole={hasSettings ? "button" : undefined}
            accessibilityLabel={
              hasSettings ? labels.settingsOf(property.name) : property.name
            }
            accessibilityHint={property.description}
            {...getMoveActions(list, property)}
            className="cn-properties-label cn-properties-label-cell cn-properties-label-trigger flex-row items-center"
            onPress={
              hasSettings ? () => list.openSettings(property.id) : undefined
            }
          >
            <PropertyLabelText property={property} />
          </Pressable>
        </GestureDetector>
      </PropertyLabelColumn>
      <PropertyLabelResizer isFirst={index === 0} />
      <View className="min-w-0 flex-1">{children}</View>
    </Animated.View>
  )
}

/** A property's value, edited where it is read when the app takes changes. */
function PropertyListValue({ property }: { property: PropertyDefinition }) {
  const list = usePropertyListContext()
  const {
    onOptionCreate,
    onFilesAdd,
    validate,
    renderValue,
    renderEditor,
    settings: hasSettings = true,
  } = React.use(PropertyFieldContext)
  const value = list.getValue(property.id)
  const { setValue } = list
  if (!setValue || property.isReadOnly)
    return (
      renderValue?.(property, value) ?? (
        <View className="cn-properties-inset justify-center">
          <PropertyValue property={property} value={value} />
        </View>
      )
    )
  const canEditOptions =
    hasSettings && list.canRunCommand("edit-options", { property })
  return (
    renderEditor?.(
      property,
      value,
      (next) => void setValue(property.id, next)
    ) ?? (
      <PropertyEditor
        property={property}
        value={value}
        onValueChange={(next) => setValue(property.id, next)}
        onOptionCreate={onOptionCreate}
        onFilesAdd={onFilesAdd}
        validate={validate}
        renderValue={renderValue}
        onOptionsEdit={
          canEditOptions
            ? () => list.openSettings(property.id, "options")
            : undefined
        }
      />
    )
  )
}

// MARK: Around the rows

/** Shows the hidden properties; nothing when there are none. */
function PropertyListMore({ className }: { className?: string }) {
  const { hiddenCount, showHidden } = usePropertyListContext()
  const { labels } = usePropertyFormat()
  if (hiddenCount === 0) return null
  return (
    <Button
      variant="ghost"
      className={cn("cn-properties-add self-start", className)}
      onPress={showHidden}
    >
      <ChevronDownIcon />
      {labels.moreProperties(hiddenCount)}
    </Button>
  )
}

/** What couldn't be saved, each until someone retries or dismisses it. */
function PropertyListMessages({
  children,
}: {
  /** Draws a message your way. */
  children?: (notice: PropertyNotice, dismiss: () => void) => React.ReactNode
}) {
  const { notices, dismissNotice } = usePropertyListContext()
  const { labels } = usePropertyFormat()
  return notices.map((notice) => {
    const dismiss = () => dismissNotice(notice.id)
    const { action, id, message } = notice
    if (children)
      return (
        <React.Fragment key={id}>{children(notice, dismiss)}</React.Fragment>
      )
    return (
      <View
        key={id}
        data-slot="properties-message"
        className="cn-properties-upload-error flex-row items-center"
      >
        <Text accessibilityRole="alert" className="cn-properties-error flex-1">
          {message}
        </Text>
        {action && (
          <Button
            size="xs"
            variant="ghost"
            onPress={() => {
              dismiss()
              action.run()
            }}
          >
            {action.label}
          </Button>
        )}
        <Button size="xs" variant="ghost" onPress={dismiss}>
          {labels.dismiss}
        </Button>
      </View>
    )
  })
}

// MARK: The list

type PropertyListProps = Omit<PropertyListRowsProps, "children" | "end"> &
  PropertyListOwn &
  PropertyFieldOptions & {
    getFileSource?: GetFileSource
    /** More after the last row. */
    children?: React.ReactNode
  }

/** The parts, as they come. */
function PropertyList({
  properties,
  getValue,
  onValueChange,
  onPropertiesChange,
  conversion,
  isOnCard,
  onCardChange,
  creatableTypes,
  colors,
  commands,
  onNotice,
  createId,
  labels,
  locale,
  getFileSource,
  onOptionCreate,
  onFilesAdd,
  validate,
  renderValue,
  renderEditor,
  settings,
  renderSettings,
  children,
  ...rows
}: PropertyListProps) {
  return (
    <PropertyListRoot
      properties={properties}
      getValue={getValue}
      onValueChange={onValueChange}
      onPropertiesChange={onPropertiesChange}
      conversion={conversion}
      isOnCard={isOnCard}
      onCardChange={onCardChange}
      creatableTypes={creatableTypes}
      colors={colors}
      commands={commands}
      onNotice={onNotice}
      createId={createId}
      labels={labels}
      locale={locale}
      getFileSource={getFileSource}
      onOptionCreate={onOptionCreate}
      onFilesAdd={onFilesAdd}
      validate={validate}
      renderValue={renderValue}
      renderEditor={renderEditor}
      settings={settings}
      renderSettings={renderSettings}
    >
      <PropertyListRows {...rows} end={children} />
      <PropertyListMore />
      <PropertyListMessages />
    </PropertyListRoot>
  )
}

export {
  getMoveActions,
  PropertyList,
  PropertyListMessages,
  PropertyListMore,
  PropertyListRoot,
  PropertyListRow,
  PropertyListRows,
  PropertyListValue,
  PropertyRow,
  type PropertyListProps,
  type PropertyListRootProps,
  type PropertyListRowsProps,
}
