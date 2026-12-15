"use client"

import { Image, Text } from "@/styles/base-fabricator/lib/composite"

export function CompositeAvatar({
  shape = "squircle",
  initials = false,
}: { shape?: "pill" | "rounded" | "squircle"; initials?: boolean } = {}) {
  return (
    <Image
      src={initials ? undefined : "/avatars/01.png"}
      alt="Ana Martins"
      shape={shape}
      className="size-16"
      fallback={<Text variant="title">AM</Text>}
    />
  )
}
