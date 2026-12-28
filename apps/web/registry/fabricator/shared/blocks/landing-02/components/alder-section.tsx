import * as React from "react"
import { cn } from "cn"

import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

/** One idea, up to 1152px wide. */
export function AlderSection({
  id,
  className,
  children,
}: {
  id: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6 sm:py-24",
        className
      )}
    >
      {children}
    </section>
  )
}

/** A section's headline, with the line that explains it. */
export function AlderHeading({
  id,
  title,
  className,
  children,
}: {
  id: string
  title: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn("flex max-w-lg flex-col gap-(--density-gap-20)", className)}
    >
      <h2
        id={`${id}-title`}
        className="text-[36px] leading-[1.02] font-medium tracking-[-0.04em] text-balance sm:text-[56px]"
      >
        <TextMotion trigger="view" effect={["fade", "rise"]}>
          {title}
        </TextMotion>
      </h2>
      <p className="text-[17px] leading-relaxed text-pretty text-muted-foreground">
        {children}
      </p>
    </div>
  )
}
