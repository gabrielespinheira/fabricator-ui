"use client"

import { Image } from "@/styles/base-fabricator/lib/composite"

export function CompositeImage({
  fit = "cover",
  ratio = "16/9",
  position = "center",
}: {
  position?: "left" | "center" | "right"
  fit?: "cover" | "contain"
  ratio?: "16/9" | "1/1" | "3/2"
} = {}) {
  return (
    <Image
      src="/media/image-compare-after.webp"
      alt="Landscape study"
      width={240}
      ratio={ratio}
      fit={fit}
      position={position}
      className="bg-surface-1"
    />
  )
}
