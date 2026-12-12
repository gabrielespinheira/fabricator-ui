"use client"

import { Scroll, Image, Text } from "@/styles/base-fabricator/lib/composite"

export function CompositeScroll({
  axis = "y",
  fade = true,
  fadeSize = 48,
}: { fade?: boolean; axis?: "y" | "x"; fadeSize?: number } = {}) {
  const photos = [
    ["Pragser Wildsee", "Lake", "1501785888041-af3ef285b470"],
    ["Above the clouds", "Mountains", "1506905925346-21bda4d32df4"],
    ["First light", "Valley", "1470071459604-3b5ec3a7fe05"],
    ["Milky Way", "Night sky", "1519681393784-d120267933ba"],
    ["Morning tide", "Beach", "1507525428034-b723cf961d3e"],
  ]
  const horizontal = axis === "x"
  return (
    <Scroll
      aria-label="Photo collection"
      axis={axis}
      className="size-full"
      fade={fade}
      fadeSize={fadeSize}
    >
      <ol className={horizontal ? "flex h-full gap-3 py-2" : "grid gap-1 pe-6"}>
        {photos.map(([title, category, id], index) => (
          <li
            key={id}
            className={
              horizontal
                ? "flex h-full w-52 shrink-0 flex-col gap-2"
                : "flex items-center gap-4 py-2"
            }
          >
            <Image
              alt=""
              loading="lazy"
              src={
                "https://images.unsplash.com/photo-" +
                id +
                "?w=600&auto=format&fit=crop&q=80"
              }
              className={
                horizontal
                  ? "min-h-0 w-full flex-1 rounded-(--radius-surface)"
                  : "h-14 w-20 shrink-0 rounded-(--radius-control)"
              }
            />
            <div className="grid gap-1">
              <Text variant="label">{title}</Text>
              <Text variant="caption">{category}</Text>
            </div>
            {!horizontal && (
              <Text variant="caption" className="ms-auto tabular-nums">
                0{index + 1}
              </Text>
            )}
          </li>
        ))}
      </ol>
    </Scroll>
  )
}
