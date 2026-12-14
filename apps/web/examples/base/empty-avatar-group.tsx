import { PlusIcon } from "lucide-react"

import { Avatar, AvatarGroup } from "@/styles/base-fabricator/ui/avatar"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/styles/base-fabricator/ui/empty"

export default function EmptyAvatarGroup() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <AvatarGroup>
            <Avatar
              size="lg"
              src="https://github.com/gabrielespinheira.png"
              alt="Gabriel Espinheira"
            />
            <Avatar
              size="lg"
              src="https://github.com/maxleiter.png"
              alt="Max Leiter"
            />
            <Avatar
              size="lg"
              src="https://github.com/evilrabbit.png"
              alt="Evil Rabbit"
            />
          </AvatarGroup>
        </EmptyMedia>
        <EmptyTitle>No Team Members</EmptyTitle>
        <EmptyDescription>
          Invite your team to collaborate on this project.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="sm">
          <PlusIcon />
          Invite Members
        </Button>
      </EmptyContent>
    </Empty>
  )
}
