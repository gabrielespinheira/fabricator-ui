import { PlusIcon } from "lucide-react"

import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/styles/base-fabricator/ui/avatar"

export function AvatarGroupCountIconExample() {
  return (
    <AvatarGroup>
      <Avatar
        src="https://github.com/gabrielespinheira.png"
        alt="Gabriel Espinheira"
      />
      <Avatar src="https://github.com/maxleiter.png" alt="Max Leiter" />
      <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
      <AvatarGroupCount>
        <PlusIcon />
      </AvatarGroupCount>
    </AvatarGroup>
  )
}
