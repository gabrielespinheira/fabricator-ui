"use client"

import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@/styles/base-fabricator/ui/avatar"
export function OriginalAvatar() {
  return (
    <Avatar className="size-16">
      <AvatarImage alt="Ana Martins" src="/avatars/01.png" />
      <AvatarFallback>AM</AvatarFallback>
    </Avatar>
  )
}
