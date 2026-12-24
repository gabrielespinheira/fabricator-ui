// Values with rows of their own behind them: an object, a list of them, and a
// value that follows a variable. The rows inside name their values from the
// object or the item: `x`, not `shadow.x`.
import * as React from "react"
import {
  HexagonIcon,
  IconProvider,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { AccessibilityInfo, Pressable, View } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated from "react-native-reanimated"

import {
  ControlScopeContext,
  useControl,
  useControls,
  useControlValue,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  type ControlVariableOption,
  getControlVariable,
  joinPath,
  moveListItem,
} from "@/registry/fabricator/shared/lib/controls-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/native/lib/sortable"
import {
  Control,
  ControlField,
  ControlPopup,
  type ControlRowOptions,
} from "@/registry/native/ui/control"
import { ControlClear } from "@/registry/native/ui/control-file"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { Text, TextStyle } from "@/registry/native/ui/text"

function AddButton({
  children,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  children: string
}) {
  const icon = useMarkIcon()
  const feedback = useFeedback()
  return (
    <Pressable
      data-slot="control-add"
      role="button"
      className="cn-control-add min-w-0 flex-row items-center active:bg-active disabled:opacity-50"
      onPress={(event) => {
        feedback("tick")
        onPress?.(event)
      }}
      {...props}
    >
      <TextStyle className="cn-control-unit-text">
        <PlusIcon size={icon.size} strokeWidth={icon.strokeWidth} />
        <Text numberOfLines={1} className="shrink">
          {children}
        </Text>
      </TextStyle>
    </Pressable>
  )
}

/** The icon's tile and the name a closed row shows. */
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
        <View
          data-slot="control-mark"
          aria-hidden
          className="cn-control-mark shrink-0 items-center justify-center"
        >
          <TextStyle className="cn-control-mark-text">
            <IconProvider size={12}>{icon}</IconProvider>
          </TextStyle>
        </View>
      ) : null}
      <Text
        numberOfLines={1}
        className="cn-control-trigger-text min-w-0 flex-1"
      >
        {children}
      </Text>
    </>
  )
}

/** The × over the end of a trigger, in the same frame. */
function RemoveOverlay(props: React.ComponentProps<typeof ControlClear>) {
  return (
    <View className="cn-control-removable-clear absolute inset-y-0 end-0 justify-center">
      <ControlClear {...props} />
    </View>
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
    <Control
      isLabelRead
      name={name}
      disabled={disabled}
      readOnly={readOnly}
      {...row}
    >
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
  addLabel = "Add",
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
      <View className="min-w-0 flex-1">
        <AddButton
          disabled={!canEdit}
          accessibilityLabel={`${addLabel} ${title.toLowerCase()}`}
          onPress={() => {
            control.choose(createValue())
            setIsOpen(true)
          }}
        >
          {addLabel}
        </AddButton>
      </View>
    )
  const text = control.isMixed
    ? "Mixed"
    : value !== undefined && value !== null && summary
      ? summary(value)
      : title
  const canRemove = createValue !== undefined && canEdit
  return (
    <View className="cn-control-removable relative min-w-0 flex-1 flex-row items-center">
      <ControlPopup
        title={title}
        valueText={typeof text === "string" ? text : undefined}
        open={isOpen}
        onOpenChange={setIsOpen}
        variant={control.variant}
        isDisabled={control.isDisabled}
        isInvalid={control.isInvalid}
        hasClear={canRemove}
        trigger={<EntryTrigger icon={icon}>{text}</EntryTrigger>}
      >
        <ControlScopeContext value={joinPath(scope, name)}>
          {children}
        </ControlScopeContext>
      </ControlPopup>
      {canRemove ? (
        <RemoveOverlay
          label={`Remove ${title.toLowerCase()}`}
          onPress={() => {
            setIsOpen(false)
            control.choose(null)
          }}
        />
      ) : null}
    </View>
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

const MOVE_ACTIONS = [
  { name: "up", label: "Move up" },
  { name: "down", label: "Move down" },
]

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
  const feedback = useFeedback()
  const canEdit = !control.isDisabled && !control.isReadOnly
  const canSort = canEdit && items.length > 1
  // A list set from outside keeps its rows' keys as far as they go.
  if (keys.length !== items.length)
    setKeys(items.map((_, index) => keys[index] ?? createKey()))

  const change = (nextItems: readonly T[], nextKeys: readonly string[]) => {
    setKeys([...nextKeys])
    control.choose(nextItems)
  }
  const move = (from: number, to: number) => {
    const next = moveListItem(items, from, to)
    if (next === items) return
    feedback("tick")
    change(next, moveListItem(keys, from, to))
    AccessibilityInfo.announceForAccessibility(
      `${itemName} moved to ${to + 1} of ${items.length}`
    )
  }
  const remove = (index: number) => {
    change(
      items.filter((_, place) => place !== index),
      keys.filter((_, place) => place !== index)
    )
    AccessibilityInfo.announceForAccessibility(`${itemName} removed`)
  }

  return (
    <View data-slot="control-list" className="cn-control-list min-w-0 flex-1">
      {items.length > 0 ? (
        <SortableProvider
          axis="y"
          onMove={({ fromIndex, toIndex }) => move(fromIndex, toIndex)}
        >
          <View role="list" className="cn-control-list-items">
            {items.map((item, index) => {
              const key = keys[index] ?? String(index)
              const label = getItemLabel(item, index)
              const title = typeof label === "string" ? label : itemName
              return (
                <ListRow key={key} id={key} index={index} isSortable={canSort}>
                  <ControlPopup
                    title={title}
                    open={openKey === key}
                    onOpenChange={(open) => setOpenKey(open ? key : null)}
                    variant={control.variant}
                    isDisabled={control.isDisabled}
                    hasClear={canEdit}
                    accessibilityActions={canSort ? MOVE_ACTIONS : undefined}
                    onAccessibilityAction={({ nativeEvent }) => {
                      if (nativeEvent.actionName === "up")
                        move(index, index - 1)
                      if (nativeEvent.actionName === "down")
                        move(index, index + 1)
                    }}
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
                    <RemoveOverlay
                      label={`Remove ${title}`}
                      onPress={() => remove(index)}
                    />
                  ) : null}
                </ListRow>
              )
            })}
          </View>
        </SortableProvider>
      ) : empty ? (
        <Text className="cn-control-list-empty">{empty}</Text>
      ) : null}
      {createItem && items.length < max ? (
        <AddButton
          disabled={!canEdit}
          onPress={() => {
            const key = createKey()
            change([...items, createItem()], [...keys, key])
            if (children) setOpenKey(key)
          }}
        >
          {`Add ${itemName.toLowerCase()}`}
        </AddButton>
      ) : null}
    </View>
  )
}

/** Held, an item lifts and follows the finger. */
function ListRow({
  id,
  index,
  isSortable,
  children,
}: {
  id: string
  index: number
  isSortable: boolean
  children: React.ReactNode
}) {
  const { gesture, style, onLayout, isDragging } = useSortableItem({
    id,
    index,
    disabled: !isSortable,
  })
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        data-slot="control-list-item"
        data-dragging={isDragging}
        role="listitem"
        onLayout={onLayout}
        className="cn-control-list-item relative min-w-0 flex-row items-center"
        style={style}
      >
        {children}
      </Animated.View>
    </GestureDetector>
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
      <EntryTrigger icon={<HexagonIcon />}>
        {variable?.label ?? `${bound} is missing`}
      </EntryTrigger>
      {control.isDisabled || control.isReadOnly ? null : (
        <ControlClear
          label={`Detach ${variable?.label ?? bound}`}
          onPress={() => control.choose(variable?.value)}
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
  const icon = useMarkIcon()
  const bound = getControlVariable(useControlValue(name))
  const path = joinPath(scope, name)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-slot="control-variable-trigger"
        accessibilityLabel="Use a variable"
        accessibilityState={{ selected: bound !== null }}
        className="cn-control-icon-button shrink-0 items-center justify-center active:bg-active"
      >
        <TextStyle className="cn-control-icon-button-text">
          <HexagonIcon size={icon.size} strokeWidth={icon.strokeWidth} />
        </TextStyle>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {variables.map((option) => (
          <DropdownMenuItem
            key={option.name}
            onPress={() => {
              store.set(path, { variable: option.name })
              store.commit(path)
            }}
          >
            <Text numberOfLines={1} className="shrink">
              {option.label}
            </Text>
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
