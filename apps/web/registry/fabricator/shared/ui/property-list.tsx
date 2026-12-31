"use client"

// The rows of Properties, as parts. The root, in property-list-root, holds the
// list and what each row needs to show and save a value; the parts here draw
// the rows and the button for the hidden ones.
import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import type { GetFileSource } from "@/registry/bases/__base__/hooks/use-property-files"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import { usePropertyListContext } from "@/registry/bases/__base__/hooks/use-property-list"
import {
  clampPropertyLabelWidth,
  PROPERTY_LABEL_WIDTH,
  stepPropertyLabelWidth,
} from "@/registry/bases/__base__/lib/property-model"
import type { PropertyDefinition } from "@/registry/bases/__base__/lib/property-types"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ControlPopover } from "@/registry/bases/__base__/ui/property-controls"
import { PropertyEditor } from "@/registry/bases/__base__/ui/property-editor"
import { PropertyIcon } from "@/registry/bases/__base__/ui/property-icons"
import {
  PropertyFieldContext,
  type PropertyFieldOptions,
  PropertyListMessages,
  type PropertyListOwn,
  PropertyListRoot,
  type PropertyListRootProps,
} from "@/registry/bases/__base__/ui/property-list-root"
import {
  PropertySettings,
  PropertySettingsHost,
} from "@/registry/bases/__base__/ui/property-settings"
import { PropertyValue } from "@/registry/bases/__base__/ui/property-value"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// --- The rows --------------------------------------------------------------

type PropertyListRowsProps = Omit<React.ComponentProps<"dl">, "children"> & {
  /** Draws a row; `PropertyListRow` by default. */
  children?: (property: PropertyDefinition, index: number) => React.ReactNode
  /** More after the last row. */
  end?: React.ReactNode
  /** The label column's width in pixels. Left out, it takes about a third. */
  labelWidth?: number
  defaultLabelWidth?: number
  /** Every change while the divider is dragged or stepped. */
  onLabelWidthChange?: (width: number) => void
  /** Whether people can resize the label column. On by default. */
  isLabelResizable?: boolean
}

/** Where a row is among those shown. */
const RowIndexContext = React.createContext(0)

/** The divider between labels and values, held by the first row. */
const RowResizerContext = React.createContext<React.ReactNode>(null)

/** The rows, in a list whose labels share one column. */
function PropertyListRows({
  children: drawRow,
  end,
  labelWidth: labelWidthProp,
  defaultLabelWidth,
  onLabelWidthChange,
  isLabelResizable = true,
  className,
  style,
  ...props
}: PropertyListRowsProps) {
  const list = usePropertyListContext()
  const { rows, isEditable, announcement } = list
  const [ownLabelWidth, setOwnLabelWidth] = React.useState(defaultLabelWidth)
  const [isReordering, setIsReordering] = React.useState(false)
  const labelWidth = labelWidthProp ?? ownLabelWidth
  function resizeLabels(width: number) {
    setOwnLabelWidth(width)
    onLabelWidthChange?.(width)
  }
  const resizer = isLabelResizable && (
    <PropertyLabelResizer width={labelWidth} onResize={resizeLabels} />
  )
  const drawn = (
    <dl
      data-slot="properties"
      data-label-width={labelWidth === undefined ? undefined : ""}
      data-reordering={isReordering || undefined}
      className={cn("cn-properties relative flex flex-col", className)}
      style={
        labelWidth === undefined
          ? style
          : ({
              ...style,
              "--properties-label-width": `${labelWidth}px`,
            } as React.CSSProperties)
      }
      {...props}
    >
      {rows.map((property, index) => (
        <RowIndexContext key={list.getPropertyKey(property)} value={index}>
          <RowResizerContext value={index === 0 && resizer}>
            {drawRow ? (
              drawRow(property, index)
            ) : (
              <PropertyListRow property={property} />
            )}
          </RowResizerContext>
        </RowIndexContext>
      ))}
      {end}
    </dl>
  )
  if (!isEditable) return drawn
  return (
    <>
      <SortableProvider
        axis="y"
        onDraggingChange={setIsReordering}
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
        {drawn}
      </SortableProvider>
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </>
  )
}

/** The label column's width as laid out, and the room the list gives both. */
function measureLabels(element: HTMLElement) {
  const row = element.closest("[data-slot=properties-row]")
  const value = row?.querySelector(":scope > dd")
  if (!(row instanceof HTMLElement) || !value) return null
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  return {
    width:
      value.getBoundingClientRect().left -
      row.getBoundingClientRect().left -
      gap,
    listWidth: row.clientWidth,
  }
}

/**
 * The divider between labels and values, as a window splitter: it drags, and
 * the arrow keys, Home and End move it. It sits in the first value cell but
 * spans the whole list, which is what it is positioned against.
 */
function PropertyLabelResizer({
  width,
  onResize,
}: {
  width: number | undefined
  onResize: (width: number) => void
}) {
  const { labels } = usePropertyFormat()
  const handle = React.useRef<HTMLDivElement>(null)
  const drag = React.useRef<{ x: number; width: number } | null>(null)
  const [isActive, setIsActive] = React.useState(false)
  // The ARIA value of a column that takes its default share of the list.
  const [layout, setLayout] = React.useState({ width: 0, listWidth: 0 })
  React.useLayoutEffect(() => {
    const element = handle.current
    const list = element?.closest("[data-slot=properties]")
    if (!element || !list) return
    const observer = new ResizeObserver(() => {
      const next = measureLabels(element)
      if (next)
        setLayout((last) =>
          Math.round(last.width) === Math.round(next.width) &&
          last.listWidth === next.listWidth
            ? last
            : next
        )
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [])
  const now = Math.round(width ?? layout.width)
  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label={labels.labelWidth}
      aria-valuenow={now}
      aria-valuemin={PROPERTY_LABEL_WIDTH.min}
      aria-valuemax={Math.max(
        PROPERTY_LABEL_WIDTH.min,
        layout.listWidth - PROPERTY_LABEL_WIDTH.valueMin
      )}
      tabIndex={0}
      data-slot="properties-resize"
      data-active={isActive || undefined}
      className="cn-properties-resize absolute inset-y-0 z-10 touch-none outline-none select-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const start = measureLabels(event.currentTarget)
        if (!start) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, width: start.width }
        setIsActive(true)
      }}
      onPointerMove={(event) => {
        const start = drag.current
        const current = measureLabels(event.currentTarget)
        if (!start || !current) return
        const next = clampPropertyLabelWidth(
          start.width + event.clientX - start.x,
          current.listWidth
        )
        if (next !== width) onResize(next)
      }}
      onPointerUp={() => {
        drag.current = null
        setIsActive(false)
      }}
      onPointerCancel={() => {
        drag.current = null
        setIsActive(false)
      }}
      onKeyDown={(event) => {
        const current = measureLabels(event.currentTarget)
        if (!current) return
        const next = stepPropertyLabelWidth(
          width ?? current.width,
          event.key,
          current.listWidth,
          event.shiftKey
        )
        if (next === null) return
        event.preventDefault()
        onResize(next)
      }}
    />
  )
}

type PropertyRowProps = Omit<
  React.ComponentProps<"div">,
  "property" | "children"
> & {
  property: PropertyDefinition
  /** What's beside the label; its value by default. */
  children?: React.ReactNode
}

/** A label and what's beside it, with nothing to press. */
function PropertyRow({
  property,
  className,
  children,
  ...props
}: PropertyRowProps) {
  return (
    <div
      data-slot="properties-row"
      data-property={property.id}
      className={cn("cn-properties-row grid min-w-0", className)}
      {...props}
    >
      <dt
        data-slot="properties-label"
        title={property.description}
        className="cn-properties-label flex min-w-0 items-center"
      >
        <PropertyIcon property={property} />
        <span data-slot="properties-label-text" className="truncate">
          {property.name}
        </span>
      </dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

/**
 * A property of the list. Its label opens its settings and is what it is
 * dragged by, where the app lets people change the properties.
 */
function PropertyListRow({ property, children, ...props }: PropertyRowProps) {
  const list = usePropertyListContext()
  const { settings: hasSettings = true } = React.use(PropertyFieldContext)
  const resizer = React.use(RowResizerContext)
  const content = (
    <>
      {resizer}
      {children ?? <PropertyListValue property={property} />}
    </>
  )
  // With nothing to open and nowhere to go, a label is only a label.
  const isPressable =
    list.isEditable &&
    (hasSettings || list.canRunCommand("reorder", { property }))
  return isPressable ? (
    <PropertyEditableRow property={property} {...props}>
      {content}
    </PropertyEditableRow>
  ) : (
    <PropertyRow property={property} {...props}>
      {content}
    </PropertyRow>
  )
}

function PropertyEditableRow({
  property,
  className,
  children,
  ...props
}: PropertyRowProps) {
  const list = usePropertyListContext()
  const { settings: hasSettings = true, renderSettings } =
    React.use(PropertyFieldContext)
  const index = React.use(RowIndexContext)
  const { labels } = usePropertyFormat()
  const canMove = list.canRunCommand("reorder", { property })
  const { attach, attachHandle, isDragging } = useSortableItem({
    id: property.id,
    index,
    disabled: !canMove,
    hasVariableHeight: true,
  })
  const hint = React.useId()
  const { closeSettings } = list
  const open = list.settings?.id === property.id
  const initialPanel = open ? list.settings?.panel : undefined
  const host = React.useMemo(
    () => ({ property, initialPanel, close: closeSettings }),
    [closeSettings, initialPanel, property]
  )
  const label = (
    <>
      <span
        data-slot="properties-label-icon"
        className="cn-properties-label-icon grid shrink-0"
      >
        <PropertyIcon property={property} />
        {canMove && (
          <IconPlaceholder
            lucide="GripVerticalIcon"
            tabler="IconGripVertical"
            hugeicons="DragDropVerticalIcon"
            phosphor="DotsSixVerticalIcon"
            remixicon="RiDraggable"
            data-slot="properties-grip"
          />
        )}
      </span>
      <span data-slot="properties-label-text" className="truncate">
        {property.name}
      </span>
    </>
  )
  const labelClass =
    "cn-properties-label cn-properties-label-trigger w-full min-w-0"
  return (
    <div
      ref={attach}
      data-slot="properties-row"
      data-property={property.id}
      data-pending={list.pendingIds.has(property.id) || undefined}
      data-dragging={isDragging || undefined}
      className={cn("cn-properties-row grid min-w-0", className)}
      {...props}
    >
      <dt
        ref={attachHandle}
        data-slot="properties-label"
        className="cn-properties-label-cell min-w-0"
        onKeyDown={(event) => {
          // A key pressed in the settings is this element's child only in React.
          const isOwn =
            event.target instanceof Node &&
            event.currentTarget.contains(event.target)
          if (!isOwn) return
          const press = event.nativeEvent
          if (list.runShortcut(press, { property, source: "key" }))
            event.preventDefault()
        }}
      >
        {hasSettings ? (
          <ControlPopover
            label={labels.settingsOf(property.name)}
            open={open}
            onOpenChange={(next) =>
              next ? list.openSettings(property.id) : list.closeSettings()
            }
            isRaised
            isDraggable
            layout="settings"
            className={labelClass}
            trigger={label}
          >
            <PropertySettingsHost value={host}>
              {renderSettings?.(property) ?? <PropertySettings />}
            </PropertySettingsHost>
          </ControlPopover>
        ) : (
          // Nothing opens, so it is only the handle: dragged, or moved by keys.
          <Button
            variant="ghost"
            className={labelClass}
            aria-describedby={hint}
          >
            {label}
          </Button>
        )}
        {!hasSettings && (
          <p id={hint} className="sr-only">
            {labels.moveHint(property.name)}
          </p>
        )}
        {property.description && (
          <p className="sr-only">{property.description}</p>
        )}
      </dt>
      <dd className="min-w-0">{children}</dd>
    </div>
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
        <span className="cn-properties-inset flex">
          <PropertyValue property={property} value={value} />
        </span>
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
            ? () => {
                // After the picker has closed and handed focus back, so the
                // settings aren't closed by it.
                requestAnimationFrame(() =>
                  list.openSettings(property.id, "options")
                )
              }
            : undefined
        }
      />
    )
  )
}

// --- Around the rows -------------------------------------------------------

/** Shows the hidden properties; nothing when there are none. */
function PropertyListMore({ className }: { className?: string }) {
  const { hiddenCount, properties, rows, showHidden } = usePropertyListContext()
  const { labels } = usePropertyFormat()
  if (hiddenCount === 0) return null
  const firstHidden = properties.find((property) => !rows.includes(property))
  return (
    <Button
      variant="ghost"
      className={cn("cn-properties-add", className)}
      onClick={(event) => {
        // The button goes, so focus moves on to the first row it showed.
        let scope = event.currentTarget.parentElement
        while (scope && !scope.querySelector("[data-slot=properties]"))
          scope = scope.parentElement
        flushSync(showHidden)
        if (!firstHidden) return
        scope
          ?.querySelector<HTMLElement>(
            `[data-property="${CSS.escape(firstHidden.id)}"] :is(button, input, textarea)`
          )
          ?.focus()
      }}
    >
      <IconPlaceholder
        lucide="ChevronDownIcon"
        tabler="IconChevronDown"
        hugeicons="ArrowDown01Icon"
        phosphor="CaretDownIcon"
        remixicon="RiArrowDownSLine"
      />
      {labels.moreProperties(hiddenCount)}
    </Button>
  )
}

// --- The list --------------------------------------------------------------

type PropertyListProps = Omit<
  PropertyListRowsProps,
  "children" | "end" | "property"
> &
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
