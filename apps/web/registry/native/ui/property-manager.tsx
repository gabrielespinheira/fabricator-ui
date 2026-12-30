import * as React from "react"
import {
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { ScrollView, View } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated from "react-native-reanimated"

import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import {
  useOptionalPropertyList,
  usePropertyListContext,
  type UsePropertyListOptions,
} from "@/registry/fabricator/shared/hooks/use-property-list"
import { usePropertyTypes } from "@/registry/fabricator/shared/hooks/use-property-types"
import { suggestPropertyType } from "@/registry/fabricator/shared/lib/property-model"
import {
  createProperty,
  getCreatableTypes,
  getPropertyTypeName,
  groupPropertyTypes,
  type PropertyDefinition,
  type PropertyTypeDefinition,
} from "@/registry/fabricator/shared/lib/property-types"
import { createTemporaryId } from "@/registry/fabricator/shared/lib/saved-ids"
import { PropertyIcon } from "@/registry/native/lib/property-marks"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/native/lib/sortable"
import { Button } from "@/registry/native/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import {
  getMoveActions,
  PropertyListMessages,
  PropertyListRoot,
} from "@/registry/native/ui/property-list"
import { useGlyphSize } from "@/registry/native/ui/property-value"
import { Text } from "@/registry/native/ui/text"

// Where a project shapes its records: the properties in order, each opening
// the sheet that renames it, changes its type and edits its options.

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
    <View
      data-slot="properties-manager"
      accessibilityLabel={labels.manage}
      className={cn("cn-properties-manager w-full flex-col", className)}
    >
      <PropertyManagerRows />
      <PropertyListMessages />
      <PropertyAdd />
    </View>
  )
}

/** The properties in order, each a row to hold and move, open, show or hide. */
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
      {properties.map((property, index) => (
        <React.Fragment key={list.getPropertyKey(property)}>
          {children?.(property, index) ?? (
            <PropertyManagerRow property={property} index={index} />
          )}
        </React.Fragment>
      ))}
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
  const glyph = useGlyphSize()
  const canMove = list.canRunCommand("reorder", { property })
  const { gesture, style, onLayout, isDragging } = useSortableItem({
    id: property.id,
    index,
    disabled: !canMove,
  })
  const card = list.getCommand("show-on-card", { property })
  const isVisible = card?.isActive ?? false
  const typeName = getPropertyTypeName(property.type, list.types, labels)
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        data-slot="properties-manager-row"
        data-dragging={isDragging}
        onLayout={onLayout}
        className="cn-properties-manager-row flex-row items-center"
        style={style}
      >
        <Button
          variant="ghost"
          size="sm"
          accessibilityLabel={`${labels.edit(property.name)}, ${typeName}`}
          {...getMoveActions(list, property)}
          className="cn-properties-manager-trigger flex-1 justify-start"
          onPress={() => list.openSettings(property.id)}
        >
          <PropertyIcon property={property} size={glyph} />
          <Text numberOfLines={1} className="cn-properties-sheet-text flex-1">
            {property.name}
          </Text>
          <Text className="cn-properties-kind">{typeName}</Text>
        </Button>
        {children}
        {card && (
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!card.canRun}
            accessibilityLabel={labels.show(property.name)}
            accessibilityState={{ selected: isVisible }}
            onPress={() =>
              list.runCommand("show-on-card", {
                property,
                isOnCard: !isVisible,
                source: "button",
              })
            }
          >
            {isVisible ? <EyeIcon /> : <EyeOffIcon />}
          </Button>
        )}
      </Animated.View>
    </GestureDetector>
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
  const glyph = useGlyphSize()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const text = name.trim()
  const command = onPropertyAdd ? undefined : list?.getCommand("add")
  if (!onPropertyAdd && !command) return null
  const label = ownLabel ?? command?.label ?? labels.addProperty
  const creatable = getCreatableTypes(
    types,
    creatableTypes ?? list?.creatableTypes
  )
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
    <>
      <Button
        variant="ghost"
        size="sm"
        className="cn-properties-add self-start"
        onPress={() => setOpen(true)}
      >
        <PlusIcon size={glyph} />
        {label}
      </Button>
      <Drawer
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setName("")
        }}
      >
        <DrawerContent>
          <View className="cn-properties-sheet">
            <DrawerTitle>{label}</DrawerTitle>
            <Input
              accessibilityLabel={labels.propertyName}
              placeholder={labels.propertyName}
              value={name}
              onChangeText={setName}
            />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="cn-properties-types max-h-96"
            >
              {groups.map((group) => (
                <View key={group.id}>
                  <Text className="cn-properties-type-heading">
                    {group.name}
                  </Text>
                  {group.items.map((definition) => (
                    <Button
                      key={definition.type}
                      variant="ghost"
                      className="cn-properties-sheet-row justify-start"
                      onPress={() => add(definition)}
                    >
                      <PropertyIcon property={{ type: definition.type }} />
                      <Text
                        numberOfLines={1}
                        className="cn-properties-sheet-text flex-1"
                      >
                        {labels.typeName(definition.type, definition.name)}
                      </Text>
                      {definition.description && (
                        <Text className="cn-properties-kind">
                          {labels.typeDescription(
                            definition.type,
                            definition.description
                          )}
                        </Text>
                      )}
                    </Button>
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

export {
  PropertyAdd,
  PropertyManager,
  PropertyManagerRow,
  PropertyManagerRows,
  type PropertyManagerProps,
}
