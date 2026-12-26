import * as React from "react"
import { cn } from "cn"

import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

/** One idea, up to 1152px wide. */
export function DetourSection({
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
        "mx-auto w-full max-w-6xl scroll-mt-10 px-5 py-14 sm:px-6 sm:py-24",
        className
      )}
    >
      {children}
    </section>
  )
}

export function DetourHeading({
  id,
  title,
  className,
  children,
}: {
  id: string
  title: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn("flex max-w-xl flex-col gap-(--density-gap-16)", className)}
    >
      <h2
        id={`${id}-title`}
        className="text-[40px] leading-[0.98] font-semibold tracking-[-0.045em] text-balance sm:text-[64px]"
      >
        <TextMotion trigger="view" effect={["fade", "rise"]}>
          {title}
        </TextMotion>
      </h2>
      {children && (
        <p className="max-w-md text-[17px] leading-relaxed text-pretty text-muted-foreground">
          {children}
        </p>
      )}
    </div>
  )
}
