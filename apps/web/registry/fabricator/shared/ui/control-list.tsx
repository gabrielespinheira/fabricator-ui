"use client"

// Values with rows of their own behind them: an object, a list of them, and a
// value that follows a variable. The rows inside name their values from the
// object or the item: `x`, not `shadow.x`.
import * as React from "react"

import {
  ControlScopeContext,
  useControl,
  useControls,
  useControlsContext,
  useControlValue,
} from "@/registry/bases/__base__/hooks/use-controls"
import {
  type ControlVariableOption,
  getControlVariable,
  joinPath,
  moveListItem,
} from "@/registry/bases/__base__/lib/controls-model"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import {
  Control,
  ControlField,
  ControlPopup,
  type ControlRowOptions,
} from "@/registry/bases/__base__/ui/control"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

function RemoveButton({
  label,
  ...props
}: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      data-slot="control-clear"
      aria-label={label}
      className="cn-control-clear relative inline-flex shrink-0 items-center justify-center outline-none"
      {...props}
    >
      <IconPlaceholder
        lucide="XIcon"
        tabler="IconX"
        hugeicons="Cancel01Icon"
        phosphor="XIcon"
        remixicon="RiCloseLine"
      />
    </button>
  )
}

function AddButton({ children, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="control-add"
      className="cn-control-add flex w-full min-w-0 items-center text-start outline-none"
      {...props}
    >
      <IconPlaceholder
        lucide="PlusIcon"
        tabler="IconPlus"
        hugeicons="PlusSignIcon"
        phosphor="PlusIcon"
        remixicon="RiAddLine"
      />
      <span className="min-w-0 truncate">{children}</span>
    </button>
  )
}

function EntryTrigger({
  icon,
  children,
}: {
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <>
      {icon ? (
        <span
          aria-hidden
          data-slot="control-mark"
          className="cn-control-mark flex shrink-0 items-center justify-center"
        >
          {icon}
        </span>
      ) : null}
      <span className="cn-control-trigger-text min-w-0 flex-1 truncate">
        {children}
      </span>
    </>
  )
}

// MARK: Object

type ControlObjectProps<T> = ControlRowOptions & {
  name: string
  /** The popup's heading. The label when left out. */
  title?: string
  icon?: React.ReactNode
  /** What the closed row says about the value. The title when left out. */
  summary?: (value: T) => React.ReactNode
  /** Makes the value when there is none. Without it the value is always there. */
  createValue?: () => T
  /** What the row says while there is no value. */
  addLabel?: string
  disabled?: boolean
  readOnly?: boolean
  /** Rows, naming their values from the object. */
  children: React.ReactNode
}

/** Several settings behind one row: a shadow, a border, a loop. */
function ControlObject<T = Record<string, unknown>>({
  name,
  title,
  icon,
  summary,
  createValue,
  addLabel = "Add",
  disabled,
  readOnly,
  children,
  ...row
}: ControlObjectProps<T>) {
  const heading = title ?? (typeof row.label === "string" ? row.label : name)
  return (
    <Control name={name} disabled={disabled} readOnly={readOnly} {...row}>
      <ObjectField<T>
        name={name}
        title={heading}
        icon={icon}
        summary={summary}
        createValue={createValue}
        addLabel={addLabel}
      >
        {children}
      </ObjectField>
    </Control>
  )
}

function ObjectField<T>({
  name,
  title,
  icon,
  summary,
  createValue,
  addLabel,
  children,
}: Pick<
  ControlObjectProps<T>,
  "name" | "icon" | "summary" | "createValue" | "addLabel" | "children"
> & { title: string }) {
  const scope = React.use(ControlScopeContext)
  const control = useControl<T | null>({ name })
  const [isOpen, setIsOpen] = React.useState(false)
  const canEdit = !control.isDisabled && !control.isReadOnly
  const { value } = control
  const isMissing = value === undefined && !control.isMixed
  if (isMissing && createValue)
    return (
      <AddButton
        disabled={!canEdit}
        {...control.labelProps}
        aria-labelledby={undefined}
        aria-label={`${addLabel} ${title.toLowerCase()}`}
        onClick={() => {
          control.choose(createValue())
          setIsOpen(true)
        }}
      >
        {addLabel}
      </AddButton>
    )
  return (
    <div className="cn-control-removable relative flex min-w-0 flex-1 items-center">
      <ControlPopup
        title={title}
        open={isOpen}
        onOpenChange={setIsOpen}
        variant={control.variant}
        isDisabled={control.isDisabled}
        isInvalid={control.isInvalid}
        labelProps={control.labelProps}
        trigger={
          <EntryTrigger icon={icon}>
            {control.isMixed
              ? "Mixed"
              : value !== undefined && value !== null && summary
                ? summary(value)
                : title}
          </EntryTrigger>
        }
      >
        <ControlScopeContext value={joinPath(scope, name)}>
          {children}
        </ControlScopeContext>
      </ControlPopup>
      {createValue && canEdit ? (
        <RemoveButton
          label={`Remove ${title.toLowerCase()}`}
          onClick={() => {
            setIsOpen(false)
            control.choose(null)
          }}
        />
      ) : null}
    </div>
  )
}

// MARK: List

type ControlListProps<T> = Omit<ControlRowOptions, "actions"> & {
  name: string
  /** What one item is called: Effect, Stop, Layer. */
  itemName?: string
  getItemLabel?: (item: T, index: number) => React.ReactNode
  getItemIcon?: (item: T, index: number) => React.ReactNode
  /** Makes a new item. Without it the list can't grow. */
  createItem?: () => T
  /** The most items it takes. */
  max?: number
  /** What it says while it has none. */
  empty?: React.ReactNode
  disabled?: boolean
  readOnly?: boolean
  /** An item's rows, naming their values from the item. */
  children?: React.ReactNode | ((item: T, index: number) => React.ReactNode)
}

/** Items to add, open, reorder and remove: effects, stops, keyframes. */
function ControlList<T = Record<string, unknown>>({
  name,
  itemName = "Item",
  getItemLabel,
  getItemIcon,
  createItem,
  max = Infinity,
  empty,
  disabled,
  readOnly,
  children,
  ...row
}: ControlListProps<T>) {
  return (
    <Control name={name} disabled={disabled} readOnly={readOnly} {...row}>
      <ListField<T>
        name={name}
        itemName={itemName}
        getItemLabel={getItemLabel}
        getItemIcon={getItemIcon}
        createItem={createItem}
        max={max}
        empty={empty}
      >
        {children}
      </ListField>
    </Control>
  )
}

let nextKey = 0

function createKey() {
  nextKey += 1
  return `item-${nextKey}`
}

const NO_ITEMS: readonly never[] = []

function ListField<T>({
  name,
  itemName,
  getItemLabel = (_item, index) => `${itemName} ${index + 1}`,
  getItemIcon,
  createItem,
  max,
  empty,
  children,
}: Omit<ControlListProps<T>, keyof ControlRowOptions> & {
  itemName: string
  max: number
}) {
  const scope = React.use(ControlScopeContext)
  const control = useControl<readonly T[]>({ name })
  const items = control.value ?? NO_ITEMS
  const [keys, setKeys] = React.useState(() => items.map(createKey))
  const [openKey, setOpenKey] = React.useState<string | null>(null)
  const [announcement, setAnnouncement] = React.useState("")
  const list = React.useRef<HTMLUListElement>(null)
  const canEdit = !control.isDisabled && !control.isReadOnly
  // A list set from outside keeps its rows' keys as far as they go.
  if (keys.length !== items.length)
    setKeys(items.map((_, index) => keys[index] ?? createKey()))

  const focusItem = (index: number) =>
    requestAnimationFrame(() => {
      const triggers = list.current?.querySelectorAll<HTMLElement>(
        "[data-slot=control-trigger]"
      )
      triggers?.[index]?.focus()
    })
  const change = (nextItems: readonly T[], nextKeys: readonly string[]) => {
    setKeys([...nextKeys])
    control.choose(nextItems)
  }
  const move = (from: number, to: number) => {
    const next = moveListItem(items, from, to)
    if (next === items) return
    change(next, moveListItem(keys, from, to))
    setAnnouncement(`${itemName} moved to ${to + 1} of ${items.length}`)
  }
  const remove = (index: number) => {
    change(
      items.filter((_, place) => place !== index),
      keys.filter((_, place) => place !== index)
    )
    setAnnouncement(`${itemName} removed`)
    focusItem(Math.min(index, items.length - 2))
  }

  return (
    <div
      data-slot="control-list"
      className="cn-control-list flex min-w-0 flex-1 flex-col"
    >
      {items.length > 0 ? (
        <SortableProvider
          axis="y"
          onMove={({ fromIndex, toIndex }) => move(fromIndex, toIndex)}
        >
          <ul
            ref={list}
            aria-labelledby={control.labelProps["aria-labelledby"]}
            className="cn-control-list-items flex flex-col"
          >
            {items.map((item, index) => {
              const key = keys[index] ?? String(index)
              const label = getItemLabel(item, index)
              return (
                <ListRow
                  key={key}
                  id={key}
                  index={index}
                  isSortable={canEdit && items.length > 1}
                  onMove={(by) => {
                    move(index, index + by)
                    focusItem(index + by)
                  }}
                >
                  <ControlPopup
                    title={typeof label === "string" ? label : itemName}
                    open={openKey === key}
                    onOpenChange={(open) => setOpenKey(open ? key : null)}
                    variant={control.variant}
                    isDisabled={control.isDisabled}
                    trigger={
                      <EntryTrigger icon={getItemIcon?.(item, index)}>
                        {label}
                      </EntryTrigger>
                    }
                  >
                    <ControlScopeContext
                      value={`${joinPath(scope, name)}.${index}`}
                    >
                      {typeof children === "function"
                        ? children(item, index)
                        : children}
                    </ControlScopeContext>
                  </ControlPopup>
                  {canEdit ? (
                    <RemoveButton
                      data-sortable-ignore
                      label={`Remove ${typeof label === "string" ? label : itemName}`}
                      onClick={() => remove(index)}
                    />
                  ) : null}
                </ListRow>
              )
            })}
          </ul>
        </SortableProvider>
      ) : empty ? (
        <p className="cn-control-group-empty">{empty}</p>
      ) : null}
      {createItem && items.length < max ? (
        <AddButton
          disabled={!canEdit}
          onClick={() => {
            const key = createKey()
            change([...items, createItem()], [...keys, key])
            if (children) setOpenKey(key)
          }}
        >
          Add {itemName.toLowerCase()}
        </AddButton>
      ) : null}
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  )
}

function ListRow({
  id,
  index,
  isSortable,
  onMove,
  children,
}: {
  id: string
  index: number
  isSortable: boolean
  onMove: (by: 1 | -1) => void
  children: React.ReactNode
}) {
  const { attach, isDragging } = useSortableItem({
    id,
    index,
    disabled: !isSortable,
  })
  return (
    <li
      ref={attach}
      data-slot="control-list-item"
      data-dragging={isDragging || undefined}
      className="cn-control-list-item cn-control-removable relative flex min-w-0 items-center"
      onKeyDown={(event) => {
        if (!isSortable || !event.altKey || !event.shiftKey) return
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
        event.preventDefault()
        event.stopPropagation()
        onMove(event.key === "ArrowUp" ? -1 : 1)
      }}
    >
      {children}
    </li>
  )
}

// MARK: Variable

type ControlVariableProps = ControlRowOptions & {
  name: string
  /** What the value can follow. */
  variables: readonly ControlVariableOption[]
  disabled?: boolean
  readOnly?: boolean
  /** The control for a value of its own. */
  children: React.ReactNode
}

/**
 * Lets a value follow a variable. The value is then `{ variable: name }`, and
 * a chip takes the control's place until it is detached.
 */
function ControlVariable({
  name,
  variables,
  disabled,
  readOnly,
  children,
  actions,
  ...row
}: ControlVariableProps) {
  return (
    <Control
      name={name}
      disabled={disabled}
      readOnly={readOnly}
      actions={
        <>
          {actions}
          <VariableMenu name={name} variables={variables} />
        </>
      }
      {...row}
    >
      <VariableField name={name} variables={variables}>
        {children}
      </VariableField>
    </Control>
  )
}

function VariableIcon() {
  return (
    <IconPlaceholder
      lucide="HexagonIcon"
      tabler="IconHexagon"
      hugeicons="HexagonIcon"
      phosphor="HexagonIcon"
      remixicon="RiHexagonLine"
    />
  )
}

function VariableField({
  name,
  variables,
  children,
}: Pick<ControlVariableProps, "name" | "variables" | "children">) {
  const control = useControl<unknown>({ name })
  const bound = getControlVariable(control.value)
  if (bound === null) return children
  const variable = variables.find((option) => option.name === bound)
  return (
    <ControlField
      data-slot="control-variable"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid || !variable}
      className="cn-control-variable"
    >
      <EntryTrigger icon={<VariableIcon />}>
        {variable?.label ?? `${bound} is missing`}
      </EntryTrigger>
      {control.isDisabled || control.isReadOnly ? null : (
        <RemoveButton
          label={`Detach ${variable?.label ?? bound}`}
          onClick={() => control.choose(variable?.value)}
        />
      )}
    </ControlField>
  )
}

function VariableMenu({
  name,
  variables,
}: Pick<ControlVariableProps, "name" | "variables">) {
  const scope = React.use(ControlScopeContext)
  const store = useControls()
  const size = useControlsContext()?.size
  const bound = getControlVariable(useControlValue(name))
  const path = joinPath(scope, name)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-slot="control-variable-trigger"
        aria-label="Use a variable"
        aria-pressed={bound !== null}
        className="cn-control-icon-button relative inline-flex shrink-0 items-center justify-center outline-none"
      >
        <VariableIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        data-size={size}
        className="cn-control-menu"
      >
        {variables.map((option) => (
          <DropdownMenuItem
            key={option.name}
            onClick={() => {
              store.set(path, { variable: option.name })
              store.commit(path)
            }}
          >
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
            <DropdownMenuShortcut>{String(option.value)}</DropdownMenuShortcut>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export {
  ControlList,
  ControlObject,
  ControlVariable,
  type ControlListProps,
  type ControlObjectProps,
  type ControlVariableProps,
}
