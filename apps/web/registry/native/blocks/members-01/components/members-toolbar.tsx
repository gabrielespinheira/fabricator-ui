import * as React from "react"
import {
  ListFilterIcon,
  ShieldIcon,
  UserRoundXIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type MemberRole,
  type MembersFilter,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import {
  MembersButton,
  MembersRoleFilter,
  MembersRolePicker,
  MembersViewList,
} from "@/registry/native/blocks/members-01/components/members-controls"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { InputSearch } from "@/registry/native/ui/input-group"
import { Text } from "@/registry/native/ui/text"

/** What the list shows, and how much of it. */
export function MembersToolbar({
  filter,
  count,
  total,
  onFilterChange,
  onClear,
}: {
  filter: MembersFilter
  count: number
  total: number
  onFilterChange: (filter: MembersFilter) => void
  onClear: () => void
}) {
  const { size } = useAppShell()
  const isFiltered = filter.query.trim() !== "" || filter.roles.length > 0

  return (
    <View className="min-h-(--density-36) flex-row flex-wrap items-center gap-(--density-8)">
      <MembersViewList />
      <InputSearch
        // A phone's larger type would cut the placeholder at the website's
        // width: there the field takes the rest of its line, and the count
        // has the next to itself (or shares it with Clear), as the website's
        // wraps there.
        className={size === "phone" ? "grow basis-52" : "w-52 max-w-full"}
        accessibilityLabel="Search members"
        placeholder="Name, email or team"
        value={filter.query}
        onValueChange={(query) => onFilterChange({ ...filter, query })}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        submitBehavior="blurAndSubmit"
      />
      <MembersRoleFilter
        value={[...filter.roles]}
        icon={ListFilterIcon}
        onValueChange={(roles) => onFilterChange({ ...filter, roles })}
      />
      {isFiltered ? (
        <MembersButton variant="ghost" onPress={onClear}>
          <XIcon />
          Clear
        </MembersButton>
      ) : null}
      {count > 0 ? (
        <Text
          variant="sm"
          tone="muted"
          tabular
          accessibilityLiveRegion="polite"
          className={
            size === "phone" && !isFiltered ? "basis-full text-end" : "ms-auto"
          }
        >
          {count} of {total}
        </Text>
      ) : null}
    </View>
  )
}

/** Takes the toolbar's place while people are selected. */
export function MembersSelectionBar({
  count,
  total,
  onRoleChange,
  onRemove,
  onSelectAll,
  onClear,
}: {
  count: number
  total: number
  onRoleChange: (role: MemberRole) => void
  onRemove: () => void
  onSelectAll: () => void
  onClear: () => void
}) {
  return (
    <View
      role="toolbar"
      accessibilityLabel="Selection"
      className="min-h-(--density-36) flex-row flex-wrap items-center gap-(--density-8)"
    >
      <Text
        weight="medium"
        tabular
        accessibilityLiveRegion="polite"
        className="me-(--density-4)"
      >
        {count} selected
      </Text>
      <MembersRolePicker
        label="Change role"
        value={null}
        canBeOwner={false}
        onValueChange={onRoleChange}
        trigger={{
          variant: "outline",
          content: (
            <>
              <ShieldIcon />
              <Text>Change role</Text>
            </>
          ),
        }}
      />
      <MembersButton variant="destructive" size="sm" onPress={onRemove}>
        <UserRoundXIcon />
        Remove…
      </MembersButton>
      <View className="ms-auto flex-row items-center gap-(--density-4)">
        {count < total ? (
          <MembersButton variant="ghost" size="sm" onPress={onSelectAll}>
            Select all {total}
          </MembersButton>
        ) : null}
        <MembersButton variant="ghost" size="sm" onPress={onClear}>
          Clear
        </MembersButton>
      </View>
    </View>
  )
}
