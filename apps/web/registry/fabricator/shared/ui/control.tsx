"use client"

// One row of a Controls panel: a label on the left, its controls on the right,
// and the group that folds rows away. Every value control draws this row by
// itself when it's given a `label`; write the row out to put several controls
// in it, or one of your own.
import * as React from "react"
import { cn } from "cn"

import {
  ControlGroupsContext,
  ControlRowContext,
  type ControlRowProps,
  ControlsContext,
  type ControlsVariant,
  useControlRow,
  useControlsContext,
  useControlsSearch,
} from "@/registry/bases/__base__/hooks/use-controls"
import { useScrub } from "@/registry/bases/__base__/hooks/use-scrub"
import { isSameProps } from "@/registry/bases/__base__/lib/controls-model"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/bases/__base__/ui/collapsible"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ControlRowOptions = Omit<
  ControlRowProps,
  "name" | "disabled" | "readOnly"
> & {
  label?: React.ReactNode
  /** A line under the control. */
  description?: React.ReactNode
  /** What is wrong with the value. Marks the row invalid. */
  error?: React.ReactNode
  /** A small button in the gutter before the label. The panel needs `gutter`. */
  action?: React.ReactNode
  /** Buttons after the control. */
  actions?: React.ReactNode
  /** The label beside its control, or over it for tall ones. */
  layout?: "inline" | "stacked"
}

type ControlProps = Omit<React.ComponentProps<"div">, "children"> &
  ControlRowProps &
  ControlRowOptions & {
    children?: React.ReactNode
  }

const FOCUSABLE =
  "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex='0']"

/** A press on the label reaches the control, as a form's label does. */
function activateControl(label: HTMLElement) {
  const control = label
    .closest("[data-slot=control]")
    ?.querySelector("[data-slot=control-content]")
    ?.querySelector<HTMLElement>(FOCUSABLE)
  if (!control) return
  if (control.matches("[data-slot=switch], [data-slot=checkbox]"))
    control.click()
  else control.focus()
}

function Control({
  label,
  description,
  error,
  action,
  actions,
  layout = "inline",
  name,
  names,
  keywords,
  when,
  disabled,
  readOnly,
  modified,
  onReset,
  className,
  children,
  ...props
}: ControlProps) {
  const labelText = typeof label === "string" ? label : undefined
  const { context, isFound, isWanted, isModified, isLoading, reset, scrub } =
    useControlRow({
      name,
      names,
      label: labelText,
      keywords,
      when,
      disabled,
      readOnly,
      modified,
      onReset,
      hasDescription: Boolean(description),
      hasError: Boolean(error),
    })
  const onScrub = useScrub(scrub)
  if (!isWanted) return null
  const canReset = isModified && reset && !context.isDisabled
  return (
    <ControlRowContext value={context}>
      <div
        data-slot="control"
        data-layout={layout}
        data-modified={isModified || undefined}
        data-invalid={context.isInvalid || undefined}
        data-disabled={context.isDisabled || undefined}
        hidden={!isFound}
        className={cn("cn-control group/control relative grid", className)}
        {...props}
      >
        {action ? (
          <div
            data-slot="control-action"
            className="cn-control-action flex items-center"
          >
            {action}
          </div>
        ) : null}
        {label || canReset ? (
          <div
            data-slot="control-label"
            className="cn-control-label flex min-w-0 items-center select-none"
            // Which number the label drags is known once it has mounted, and
            // rendering the row again to say so would double a panel's mount.
            onPointerEnter={(event) =>
              event.currentTarget.toggleAttribute(
                "data-scrub",
                !isLoading && scrub.current !== null
              )
            }
            onPointerDown={isLoading ? undefined : onScrub}
            onClick={(event) => {
              if (
                isLoading ||
                (event.target instanceof Element &&
                  event.target.closest("button"))
              )
                return
              activateControl(event.currentTarget)
            }}
          >
            <span
              id={context.labelId}
              title={labelText}
              className="min-w-0 truncate"
            >
              {label}
            </span>
            {canReset ? (
              <button
                type="button"
                data-slot="control-reset"
                aria-label={labelText ? `Reset ${labelText}` : "Reset"}
                className="cn-control-reset relative inline-flex shrink-0 items-center justify-center outline-none"
                onClick={reset}
              >
                <span
                  data-slot="control-reset-dot"
                  className="cn-control-reset-dot"
                />
                <IconPlaceholder
                  lucide="RotateCcwIcon"
                  tabler="IconRotate"
                  hugeicons="RotateLeft01Icon"
                  phosphor="ArrowCounterClockwiseIcon"
                  remixicon="RiArrowGoBackLine"
                />
              </button>
            ) : null}
          </div>
        ) : null}
        <div
          data-slot="control-content"
          className="cn-control-content flex min-w-0 items-center"
        >
          {isLoading ? (
            // The control itself holds the row's size, however tall it is,
            // so the ones under it stay where they are.
            <div
              inert
              className="cn-control-loading relative flex min-w-0 flex-1 items-center"
            >
              <div className="cn-control-loading-field invisible flex min-w-0 flex-1 items-center">
                {children}
              </div>
              <Skeleton className="cn-control-skeleton absolute inset-0" />
            </div>
          ) : (
            children
          )}
          {actions ? (
            <div
              data-slot="control-actions"
              className="cn-control-actions flex shrink-0 items-center"
            >
              {actions}
            </div>
          ) : null}
        </div>
        {description ? (
          <p
            id={context.descriptionId}
            data-slot="control-description"
            className="cn-control-description"
          >
            {description}
          </p>
        ) : null}
        {error ? (
          <p
            id={context.errorId}
            data-slot="control-error"
            role="alert"
            className="cn-control-error"
          >
            {error}
          </p>
        ) : null}
      </div>
    </ControlRowContext>
  )
}

const ROW_OPTIONS: ReadonlySet<string> = new Set<keyof ControlRowOptions>([
  "label",
  "description",
  "error",
  "action",
  "actions",
  "layout",
  "names",
  "keywords",
  "when",
  "modified",
  "onReset",
])

type RowlessProps<P> = Omit<P, keyof ControlRowOptions>

type InRowProps = {
  field: React.ComponentType<Record<string, unknown>>
  props: ControlRowOptions &
    Pick<ControlRowProps, "name" | "disabled" | "readOnly">
}

/**
 * A value control, and its row when there is something for the row to show.
 * It compares what it was given: a parent that holds the values renders on
 * every frame of a drag, and only the row being dragged has to follow it.
 */
const InRow = React.memo(
  function InRow({ field: Field, props }: InRowProps) {
    const row: Record<string, unknown> = {}
    const own: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(props))
      if (ROW_OPTIONS.has(key)) row[key] = value
      else own[key] = value
    const field = <Field {...own} />
    if (Object.values(row).every((value) => value === undefined)) return field
    const { name, disabled, readOnly } = props
    return (
      <Control name={name} disabled={disabled} readOnly={readOnly} {...row}>
        {field}
      </Control>
    )
  },
  (previous, next) =>
    previous.field === next.field && isSameProps(previous.props, next.props)
)

/** Draws a value control from the props of its row and its own together. */
function renderInRow<P extends InRowProps["props"]>(
  field: React.ComponentType<RowlessProps<P>>,
  props: P
) {
  return <InRow field={field as InRowProps["field"]} props={props} />
}

/** Names what a control opens after its row. */
function withTitle<P extends { label?: React.ReactNode; title?: string }>(
  props: P
): P {
  return typeof props.label === "string"
    ? { ...props, title: props.title ?? props.label }
    : props
}

type ControlFieldProps = React.ComponentProps<"div"> & {
  variant?: ControlsVariant
  isDisabled?: boolean
  isInvalid?: boolean
}

/** The frame every control sits in, for one of your own. */
function ControlField({
  variant = "filled",
  isDisabled = false,
  isInvalid = false,
  className,
  ...props
}: ControlFieldProps) {
  return (
    <div
      data-slot="control-field"
      data-variant={variant}
      data-disabled={isDisabled || undefined}
      data-invalid={isInvalid || undefined}
      className={cn(
        "cn-control-field relative flex min-w-0 flex-1 items-center",
        className
      )}
      {...props}
    />
  )
}

type ControlPopupProps = {
  /** What the closed control shows. */
  trigger: React.ReactNode
  /** The popup's heading, and its name for screen readers. */
  title: string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Runs when the popup is about to be wanted: pointed at or focused. */
  onIntent?: () => void
  children: React.ReactNode
  className?: string
}

/**
 * A control that opens the rows behind it beside the panel. Its content isn't
 * rendered until it opens.
 */
function ControlPopup({
  trigger,
  title,
  onIntent,
  children,
  className,
  isDisabled,
  isInvalid,
  variant = "filled",
  labelProps,
  ...props
}: ControlPopupProps &
  Pick<ControlFieldProps, "variant" | "isDisabled" | "isInvalid"> & {
    labelProps?: React.AriaAttributes
  }) {
  const id = React.useId()
  const row = React.useRef<HTMLButtonElement>(null)
  return (
    <Popover {...props}>
      <PopoverTrigger
        ref={row}
        id={id}
        data-slot="control-trigger"
        data-variant={variant}
        data-invalid={isInvalid || undefined}
        disabled={isDisabled}
        aria-describedby={labelProps?.["aria-describedby"]}
        aria-labelledby={
          labelProps?.["aria-labelledby"]
            ? `${labelProps["aria-labelledby"]} ${id}`
            : undefined
        }
        className={cn(
          "cn-control-trigger flex min-w-0 flex-1 items-center text-start outline-none",
          className
        )}
        onPointerEnter={onIntent}
        onFocus={onIntent}
      >
        {trigger}
      </PopoverTrigger>
      <ControlPopupContent title={title} row={row}>
        {children}
      </ControlPopupContent>
    </Popover>
  )
}

/** The panel around a control, or the popup it sits in. */
const PANEL = "[data-slot=controls], [data-slot=popover-content]"

/** Beside the whole panel and level with the row, so its labels stay in view. */
function getPanelAnchor(row: HTMLElement | null) {
  const panel = row?.closest(PANEL)
  if (!row || !panel) return row
  return {
    contextElement: row,
    getBoundingClientRect: () => {
      const { left, width } = panel.getBoundingClientRect()
      const { top, height } = row.getBoundingClientRect()
      return new DOMRect(left, top, width, height)
    },
  }
}

/** The panel a control opens: its title over rows on the panel's own grid. */
function ControlPopupContent({
  title,
  row,
  children,
  className,
  ...props
}: React.ComponentProps<typeof PopoverContent> & {
  title: string
  /** The control it opens from. */
  row: React.RefObject<HTMLElement | null>
}) {
  const size = useControlsContext()?.size
  return (
    <PopoverContent
      anchor={() => getPanelAnchor(row.current)}
      side="inline-start"
      align="start"
      sideOffset={8}
      data-size={size}
      className={cn("cn-control-popup", className)}
      {...props}
    >
      <PopoverTitle className="cn-control-popup-title">{title}</PopoverTitle>
      {/* The popup is its own place: it isn't in the row or the group behind
          it, so a search or a label there doesn't reach in. */}
      <ControlGroupsContext value={NO_GROUPS}>
        <ControlRowContext value={null}>
          <div
            data-slot="control-popup-content"
            className="cn-control-popup-content @container/controls grid grid-cols-1"
          >
            {children}
          </div>
        </ControlRowContext>
      </ControlGroupsContext>
    </PopoverContent>
  )
}

const NO_GROUPS: React.ContextType<typeof ControlGroupsContext> = []

type ControlGroupProps = Omit<React.ComponentProps<"div">, "title"> & {
  title?: React.ReactNode
  /** Folds the rows away from its title. */
  collapsible?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Buttons at the end of the title. */
  actions?: React.ReactNode
  /** What a group without rows says. */
  empty?: React.ReactNode
  disabled?: boolean
}

function ControlGroup({
  title,
  collapsible = false,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  actions,
  empty,
  disabled = false,
  className,
  children,
  ...props
}: ControlGroupProps) {
  const id = React.useId()
  const [isOpenByDefault, setIsOpen] = React.useState(defaultOpen)
  const isOpen = openProp ?? isOpenByDefault
  const parents = React.use(ControlGroupsContext)
  const titleText = typeof title === "string" ? title : undefined
  const groups = React.useMemo(
    () => [...parents, { id, title: titleText }],
    [parents, id, titleText]
  )
  const panel = useControlsContext()
  const isDisabled = disabled || (panel?.isDisabled ?? false)
  const inner = React.useMemo(
    () => (panel ? { ...panel, isDisabled } : null),
    [panel, isDisabled]
  )
  // A search opens the groups it finds something in, and folds them back.
  const isSearching = useControlsSearch(({ result }) => result !== null)
  const isFound = useControlsSearch(({ result }) =>
    result ? result.groups.has(id) : true
  )
  const isShown = !collapsible || isOpen || isSearching

  const rows = (
    <div
      data-slot="control-group-content"
      className="cn-control-group-content grid grid-cols-1"
    >
      {children ?? <p className="cn-control-group-empty">{empty}</p>}
    </div>
  )
  const heading = title ? <span id={`${id}-title`}>{title}</span> : null

  return (
    <ControlGroupsContext value={groups}>
      <ControlsContext value={inner}>
        <Collapsible
          role={title ? "group" : undefined}
          data-slot="control-group"
          aria-labelledby={title ? `${id}-title` : undefined}
          hidden={!isFound}
          open={isShown}
          onOpenChange={(next) => {
            setIsOpen(next)
            onOpenChange?.(next)
          }}
          className={cn("cn-control-group", className)}
          {...props}
        >
          {title || actions ? (
            <div
              data-slot="control-group-header"
              className="cn-control-group-header flex items-center"
            >
              {collapsible ? (
                <CollapsibleTrigger
                  data-slot="control-group-trigger"
                  className="cn-control-group-trigger flex min-w-0 flex-1 items-center text-start outline-none"
                >
                  <span className="min-w-0 flex-1 truncate">{heading}</span>
                  <IconPlaceholder
                    lucide="ChevronRightIcon"
                    tabler="IconChevronRight"
                    hugeicons="ArrowRight01Icon"
                    phosphor="CaretRightIcon"
                    remixicon="RiArrowRightSLine"
                    className="cn-control-group-chevron shrink-0"
                  />
                </CollapsibleTrigger>
              ) : (
                <h3 className="cn-control-group-heading min-w-0 flex-1 truncate">
                  {heading}
                </h3>
              )}
              {actions ? (
                <div
                  data-slot="control-group-actions"
                  className="cn-control-group-actions flex shrink-0 items-center"
                >
                  {actions}
                </div>
              ) : null}
            </div>
          ) : null}
          {collapsible ? <CollapsibleContent>{rows}</CollapsibleContent> : rows}
        </Collapsible>
      </ControlsContext>
    </ControlGroupsContext>
  )
}

/** A hairline between rows of one group. */
function ControlSeparator({ className, ...props }: React.ComponentProps<"hr">) {
  return (
    <hr
      data-slot="control-separator"
      className={cn("cn-control-separator", className)}
      {...props}
    />
  )
}

export {
  Control,
  ControlField,
  ControlGroup,
  ControlPopup,
  ControlPopupContent,
  ControlSeparator,
  renderInRow,
  withTitle,
  type ControlGroupProps,
  type ControlProps,
  type ControlRowOptions,
}
