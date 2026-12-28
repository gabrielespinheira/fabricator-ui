import { Plus } from "lucide-react"

import { Avatar, AvatarGroup } from "@/styles/base-fabricator/ui/avatar"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"

export function ItemAvatar() {
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-24)">
      <Item variant="outline">
        <ItemMedia>
          <Avatar
            className="size-10"
            src="https://github.com/evilrabbit.png"
            alt="Evil Rabbit"
          />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Evil Rabbit</ItemTitle>
          <ItemDescription>Last seen 5 months ago</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            size="icon-sm"
            variant="outline"
            className="rounded-full"
            aria-label="Invite"
          >
            <Plus />
          </Button>
        </ItemActions>
      </Item>
      <Item variant="outline">
        <ItemMedia>
          <AvatarGroup>
            <Avatar
              className="hidden sm:flex"
              src="https://github.com/gabrielespinheira.png"
              alt="Gabriel Espinheira"
            />
            <Avatar
              className="hidden sm:flex"
              src="https://github.com/maxleiter.png"
              alt="Max Leiter"
            />
            <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
          </AvatarGroup>
        </ItemMedia>
        <ItemContent>
          <ItemTitle>No Team Members</ItemTitle>
          <ItemDescription>
            Invite your team to collaborate on this project.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button size="sm" variant="outline">
            Invite
          </Button>
        </ItemActions>
      </Item>
    </div>
  )
}
