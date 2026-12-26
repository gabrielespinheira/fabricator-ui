import { PlusIcon } from "lucide-react"

import { Avatar, AvatarBadge } from "@/styles/base-fabricator/ui/avatar"

export function AvatarBadgeIconExample() {
  return (
    <div className="flex items-center gap-(--density-gap-16)">
      <Avatar src="https://github.com/pranathip.png" alt="Pranathi Peri">
        <AvatarBadge>
          <PlusIcon />
        </AvatarBadge>
      </Avatar>
      <Avatar
        size="lg"
        src="https://github.com/pranathip.png"
        alt="Pranathi Peri"
      >
        <AvatarBadge>
          <PlusIcon />
        </AvatarBadge>
      </Avatar>
    </div>
  )
}
