import * as React from "react"
import { cn } from "cn"

import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

/** One idea, up to 1152px wide. */
export function RelateSection({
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
        "mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-14 sm:px-6 sm:py-20",
        className
      )}
    >
      {children}
    </section>
  )
}

/** A section's headline, with the line that explains it. */
export function RelateHeading({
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
      className={cn("flex max-w-xl flex-col gap-(--density-gap-16)", className)}
    >
      <h2
        id={`${id}-title`}
        className="text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[44px]"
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
