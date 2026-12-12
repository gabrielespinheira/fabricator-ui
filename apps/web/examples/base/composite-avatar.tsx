"use client"

import { Surface, Text, Image } from "@/styles/base-fabricator/lib/composite"

export function CompositeAvatar({
  shape = "squircle",
  initials = false,
}: { shape?: "pill" | "rounded" | "squircle"; initials?: boolean } = {}) {
  const fallback = (
    <Surface
      level={3}
      shape={shape}
      align="center"
      justify="center"
      className="size-16"
    >
      <Text variant="title">AM</Text>
    </Surface>
  )
  return initials ? (
    fallback
  ) : (
    <Image
      src="/avatars/01.png"
      alt="Ana Martins"
      shape={shape}
      className="size-16"
      fallback={fallback}
    />
  )
}
