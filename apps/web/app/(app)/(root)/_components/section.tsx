import { cn } from "@/lib/utils"
import { TextMotion } from "@/styles/base-fabricator/ui/text-motion"

// One idea per section, up to 1152px wide (DESIGN.md, Website).
export function Section({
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
        "mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20",
        className
      )}
    >
      {children}
    </section>
  )
}

// Display heading and its lead. The heading plays in once as it arrives.
export function SectionHeading({
  id,
  title,
  lead,
  action,
  isCentered = false,
  className,
}: {
  id: string
  title: string
  lead?: React.ReactNode
  action?: React.ReactNode
  isCentered?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between",
        isCentered && "items-center text-center sm:flex-col sm:items-center",
        className
      )}
    >
      <div
        className={cn(
          "flex max-w-2xl flex-col gap-3",
          isCentered && "items-center"
        )}
      >
        <h2
          id={`${id}-title`}
          className="text-[28px] leading-[1.15] font-semibold tracking-[calc(var(--font-tracking,1)*-0.015em)] text-balance sm:text-[34px]"
        >
          <TextMotion trigger="view" effect={["fade", "rise"]}>
            {title}
          </TextMotion>
        </h2>
        {lead ? (
          <p className="max-w-[38rem] text-[15px] leading-relaxed text-pretty text-muted-foreground sm:text-base/relaxed">
            {lead}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
