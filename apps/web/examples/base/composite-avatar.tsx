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
      width={64}
      height={64}
      shape={shape}
      fallback={
        <Text as="span" variant="h3">
          AM
        </Text>
      }
    />
  )
}
