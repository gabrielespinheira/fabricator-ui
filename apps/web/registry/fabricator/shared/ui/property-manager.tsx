"use client"

// Where a project shapes its records: the properties in order, each opening
// the form that renames it, changes its type and edits its options.
import * as React from "react"
import { cn } from "cn"

import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import {
  useOptionalPropertyList,
  usePropertyListContext,
  type UsePropertyListOptions,
} from "@/registry/bases/__base__/hooks/use-property-list"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { PROPERTY_LABELS } from "@/registry/bases/__base__/lib/property-labels"
import {
  applyPropertyChange,
  copyProperty,
} from "@/registry/bases/__base__/lib/property-list-model"
import { suggestPropertyType } from "@/registry/bases/__base__/lib/property-model"
import {
  createProperty,
  getCreatableTypes,
  getPropertyTypeName,
  groupPropertyTypes,
  type PropertyDefinition,
  type PropertyTypeDefinition,
} from "@/registry/bases/__base__/lib/property-types"
import { createTemporaryId } from "@/registry/bases/__base__/lib/saved-ids"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  ControlPopover,
  ControlTooltip,
} from "@/registry/bases/__base__/ui/property-controls"
import { PropertyIcon } from "@/registry/bases/__base__/ui/property-icons"
import {
  PropertyListMessages,
  PropertyListRoot,
} from "@/registry/bases/__base__/ui/property-list-root"
import {
  PropertySettings,
  PropertySettingsHost,
} from "@/registry/bases/__base__/ui/property-settings"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ManagerOptions = Pick<
  UsePropertyListOptions,
  | "colors"
  | "commands"
  | "conversion"
  | "creatableTypes"
  | "createId"
  | "labels"
  | "locale"
  | "onNotice"
>

type PropertyManagerProps = ManagerOptions & {
  /** Left out inside a `PropertyListRoot`, whose list it manages. */
  properties?: readonly PropertyDefinition[]
  onPropertiesChange?: UsePropertyListOptions["onPropertiesChange"]
  /** Which properties show, with an eye per row to change it. */
  visibleIds?: readonly string[]
  onVisibleIdsChange?: (ids: string[]) => void
  className?: string
}

/** A property like another, beside it, with an ID of its own. */
function duplicateProperty(
  properties: readonly PropertyDefinition[],
  property: PropertyDefinition
) {
  return applyPropertyChange(properties, {
    reason: "duplicate",
    property: copyProperty(
      property,
      createTemporaryId("property"),
      PROPERTY_LABELS
    ),
    index: properties.findIndex(({ id }) => id === property.id) + 1,
  })
}

function PropertyManager({
  properties,
  onPropertiesChange,
  visibleIds,
  onVisibleIdsChange,
  className,
  ...options
}: PropertyManagerProps) {
  if (!properties) return <PropertyManagerPanel className={className} />
  function show(propertyId: string, isShown: boolean) {
    if (!visibleIds) return
    onVisibleIdsChange?.(
      isShown
        ? (properties ?? [])
            .map(({ id }) => id)
            .filter((id) => id === propertyId || visibleIds.includes(id))
        : visibleIds.filter((id) => id !== propertyId)
    )
  }
  return (
    <PropertyListRoot
      {...options}
      showsHidden
      properties={properties}
      onPropertiesChange={onPropertiesChange}
      isOnCard={({ id }) => visibleIds?.includes(id)}
      onCardChange={onVisibleIdsChange && show}
    >
      <PropertyManagerPanel className={className} />
    </PropertyListRoot>
  )
}

/** Every property of the list around it, and the button that adds one. */
function PropertyManagerPanel({ className }: { className?: string }) {
  const { labels } = usePropertyFormat()
  return (
    <section
      aria-label={labels.manage}
      data-slot="properties-manager"
      className={cn("cn-properties-manager flex flex-col", className)}
    >
      <PropertyManagerRows />
      <PropertyListMessages />
      <PropertyAdd />
    </section>
  )
}

/** The properties in order, each a row to drag, open and show or hide. */
function PropertyManagerRows({
  children,
}: {
  /** Draws a row; `PropertyManagerRow` by default. */
  children?: (property: PropertyDefinition, index: number) => React.ReactNode
}) {
  const list = usePropertyListContext()
  const { properties } = list
  return (
    <SortableProvider
      axis="y"
      onMove={({ fromIndex, toIndex }) =>
        list.runCommand("reorder", {
          property: properties[fromIndex],
          toIndex,
          source: "pointer",
        })
      }
    >
      <ul className="cn-properties-manager-list flex list-none flex-col">
        {properties.map((property, index) => (
          <React.Fragment key={list.getPropertyKey(property)}>
            {children?.(property, index) ?? (
              <PropertyManagerRow property={property} index={index} />
            )}
          </React.Fragment>
        ))}
      </ul>
    </SortableProvider>
  )
}

function PropertyManagerRow({
  property,
  index,
  children,
}: {
  property: PropertyDefinition
  index: number
  /** After its name: more buttons of your own. */
  children?: React.ReactNode
}) {
  const list = usePropertyListContext()
  const { labels } = usePropertyFormat()
  const [open, setOpen] = React.useState(false)
  const host = React.useMemo(
    () => ({ property, close: () => setOpen(false) }),
    [property]
  )
  const canMove = list.canRunCommand("reorder", { property })
  const { attach, attachHandle, isDragging } = useSortableItem({
    id: property.id,
    index,
    disabled: !canMove,
  })
  const card = list.getCommand("show-on-card", { property })
  const isVisible = card?.isActive ?? false
  const typeName = getPropertyTypeName(property.type, list.types, labels)
  return (
    <li
      ref={attach}
      data-slot="properties-manager-row"
      data-property={property.id}
      data-dragging={isDragging || undefined}
      className="cn-properties-manager-row flex min-w-0 items-center"
      onKeyDown={(event) => {
        // A key pressed in the settings is this element's child only in React.
        const isOwn =
          event.target instanceof Node &&
          event.currentTarget.contains(event.target)
        const press = event.nativeEvent
        if (isOwn && list.runShortcut(press, { property, source: "key" }))
          event.preventDefault()
      }}
    >
      {canMove && (
        <span
          ref={attachHandle}
          aria-hidden="true"
          className="cn-properties-handle inline-flex shrink-0 touch-none"
        >
          <IconPlaceholder
            lucide="GripVerticalIcon"
            tabler="IconGripVertical"
            hugeicons="DragDropVerticalIcon"
            phosphor="DotsSixVerticalIcon"
            remixicon="RiDraggable"
          />
        </span>
      )}
      <ControlPopover
        label={labels.edit(property.name)}
        triggerLabel={null}
        open={open}
        onOpenChange={setOpen}
        className="cn-properties-manager-trigger min-w-0 flex-1"
        layout="settings"
        trigger={
          <>
            <PropertyIcon property={property} />
            {/* Named by its own text, so voice control finds what it shows. */}
            <span className="sr-only">{labels.edit(property.name)} </span>
            <span aria-hidden="true" className="min-w-0 truncate">
              {property.name}
            </span>
            <span className="cn-properties-kind ms-auto shrink-0">
              {typeName}
            </span>
          </>
        }
      >
        <PropertySettingsHost value={host}>
          <PropertySettings key={property.id} />
        </PropertySettingsHost>
      </ControlPopover>
      {children}
      {card && (
        <ControlTooltip
          label={isVisible ? labels.hideOnCards : labels.showOnCards}
        >
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={labels.show(property.name)}
            aria-pressed={isVisible}
            disabled={!card.canRun}
            className="cn-properties-eye"
            onClick={() =>
              list.runCommand("show-on-card", {
                property,
                isOnCard: !isVisible,
                source: "button",
              })
            }
          >
            {isVisible ? (
              <IconPlaceholder
                lucide="EyeIcon"
                tabler="IconEye"
                hugeicons="EyeIcon"
                phosphor="EyeIcon"
                remixicon="RiEyeLine"
              />
            ) : (
              <IconPlaceholder
                lucide="EyeOffIcon"
                tabler="IconEyeClosed"
                hugeicons="ViewOffIcon"
                phosphor="EyeSlashIcon"
                remixicon="RiEyeOffLine"
              />
            )}
          </Button>
        </ControlTooltip>
      )}
    </li>
  )
}

/** Names a new property and picks its type, suggesting one from the name. */
function PropertyAdd({
  onPropertyAdd,
  creatableTypes,
  label: ownLabel,
}: {
  /** Left out inside a `PropertyListRoot`, whose list it adds to. */
  onPropertyAdd?: (property: PropertyDefinition) => void
  /** The types people can create, in this order; the list's by default. */
  creatableTypes?: readonly string[]
  label?: string
}) {
  const types = usePropertyTypes()
  const { labels } = usePropertyFormat()
  const list = useOptionalPropertyList()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const headings = React.useId()
  const text = name.trim()
  const command = onPropertyAdd ? undefined : list?.getCommand("add")
  if (!onPropertyAdd && !command) return null
  const label = ownLabel ?? command?.label ?? labels.addProperty
  const chosen = creatableTypes ?? list?.creatableTypes
  const creatable = getCreatableTypes(types, chosen)
  const suggested = text
    ? creatable.find(({ type }) => type === suggestPropertyType(text))
    : undefined
  function add(definition: PropertyTypeDefinition) {
    const next = createProperty(
      definition,
      {
        id: list?.createId() ?? createTemporaryId("property"),
        name: text || getPropertyTypeName(definition.type, types, labels),
      },
      labels
    )
    if (onPropertyAdd) onPropertyAdd(next)
    else list?.runCommand("add", { next, source: "button" })
    setName("")
    setOpen(false)
  }
  const draw = (definition: PropertyTypeDefinition) => (
    <li key={definition.type}>
      <Button
        variant="ghost"
        className="cn-properties-type w-full"
        onClick={() => add(definition)}
      >
        <PropertyIcon property={{ type: definition.type }} />
        <span className="min-w-0 truncate">
          {labels.typeName(definition.type, definition.name)}
        </span>
        {definition.description && (
          <span className="cn-properties-kind ms-auto min-w-0 truncate">
            {labels.typeDescription(definition.type, definition.description)}
          </span>
        )}
      </Button>
    </li>
  )
  const groups = [
    ...(suggested
      ? [{ id: "suggested", name: labels.suggested, items: [suggested] }]
      : []),
    ...groupPropertyTypes(
      creatable.filter(({ type }) => type !== suggested?.type),
      labels
    ),
  ]
  return (
    <ControlPopover
      label={label}
      triggerLabel={null}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setName("")
      }}
      isRaised
      className="cn-properties-add"
      layout="picker"
      trigger={
        <>
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
          {label}
        </>
      }
    >
      <div className="cn-properties-add-name">
        <Input
          autoFocus
          aria-label={labels.propertyName}
          placeholder={labels.propertyName}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (isImeComposing(event.nativeEvent)) return
            if (event.key === "Enter" && suggested) {
              event.preventDefault()
              add(suggested)
            }
          }}
        />
      </div>
      <div className="cn-properties-types flex flex-col overflow-y-auto">
        {groups.map((group) => (
          <div key={group.id} className="cn-properties-type-group">
            <p
              id={`${headings}-${group.id}`}
              className="cn-properties-type-heading"
            >
              {group.name}
            </p>
            <ul
              aria-labelledby={`${headings}-${group.id}`}
              className="flex list-none flex-col gap-px"
            >
              {group.items.map(draw)}
            </ul>
          </div>
        ))}
      </div>
    </ControlPopover>
  )
}

export {
  duplicateProperty,
  PropertyAdd,
  PropertyManager,
  PropertyManagerRow,
  PropertyManagerRows,
  type PropertyManagerProps,
}
