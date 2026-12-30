import * as React from "react"
import { Pressable } from "react-native"

import { type Person } from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerAvatar } from "@/registry/native/blocks/messenger-01/components/messenger-avatar"
import { MessengerNoResults } from "@/registry/native/blocks/messenger-01/components/messenger-conversation-list"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"

function PersonRow({
  person,
  onPick,
}: {
  person: Person
  onPick: (person: Person) => void
}) {
  const pick = () => onPick(person)
  const { rowProps } = useFluidRow({ itemKey: person.id, onActivate: pick })
  const isOnline = person.presence.kind === "online"
  return (
    <Item
      size="sm"
      render={
        <Pressable
          role="button"
          accessibilityLabel={[
            person.name,
            isOnline ? "online" : undefined,
            person.role,
          ]
            .filter(Boolean)
            .join(", ")}
          {...rowProps}
          onPress={pick}
        />
      }
      className="flex-nowrap gap-(--density-10) px-(--density-8)"
    >
      <ItemMedia>
        <MessengerAvatar
          name={person.name}
          src={person.avatar}
          isOnline={isOnline}
          size="lg"
        />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle className="font-normal">{person.name}</ItemTitle>
        {person.role ? (
          <ItemDescription numberOfLines={1}>{person.role}</ItemDescription>
        ) : null}
      </ItemContent>
    </Item>
  )
}

/** Who a new message goes to: a press picks them. */
export function MessengerPeopleList({
  people,
  query,
  onPick,
  onClearQuery,
}: {
  people: Person[]
  query: string
  onPick: (person: Person) => void
  onClearQuery: () => void
}) {
  if (people.length === 0) {
    return (
      <MessengerNoResults
        title="Nobody found"
        description={`No name or role matches “${query.trim()}”.`}
        onClearQuery={onClearQuery}
      />
    )
  }

  return (
    <FluidHoverList
      track="hold"
      role="list"
      aria-label="People"
      className="gap-px px-(--density-8) pb-(--density-12)"
    >
      {people.map((person) => (
        <PersonRow key={person.id} person={person} onPick={onPick} />
      ))}
    </FluidHoverList>
  )
}
