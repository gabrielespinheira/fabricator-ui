"use client"

import * as React from "react"
import { cn } from "cn"

import { alderIcons } from "@/registry/bases/__base__/blocks/landing-02/components/alder-icons"
import { AlderMark } from "@/registry/bases/__base__/blocks/landing-02/components/alder-logo"
import { HOLDER } from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"

const MAX_TILT = 9

/** The card. It leans towards the pointer and frosts over when frozen. */
export function AlderBankCard({
  surface,
  ink,
  isFrozen,
  className,
}: {
  surface: string
  ink: string
  isFrozen: boolean
  className?: string
}) {
  const ref = React.useRef<HTMLDivElement>(null)

  function lean(event: React.PointerEvent<HTMLDivElement>) {
    const card = ref.current
    if (!card || event.pointerType !== "mouse") return
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - left) / width - 0.5
    const y = (event.clientY - top) / height - 0.5
    card.style.setProperty("--lean-x", `${(-y * MAX_TILT).toFixed(2)}deg`)
    card.style.setProperty("--lean-y", `${(x * MAX_TILT).toFixed(2)}deg`)
    card.style.setProperty("--glare-x", `${((x + 0.5) * 100).toFixed(1)}%`)
  }

  function settle() {
    ref.current?.style.removeProperty("--lean-x")
    ref.current?.style.removeProperty("--lean-y")
    ref.current?.style.removeProperty("--glare-x")
  }

  return (
    <div
      onPointerMove={lean}
      onPointerLeave={settle}
      className={cn("[perspective:1100px]", className)}
    >
      <div
        ref={ref}
        role="img"
        aria-label={`Alder debit card ending 4821, ${HOLDER}${isFrozen ? ", frozen" : ""}`}
        style={{ backgroundColor: surface, color: ink }}
        className="@container relative isolate aspect-[1.586] w-full [transform:rotateX(var(--lean-x,0deg))_rotateY(var(--lean-y,0deg))] overflow-hidden rounded-[5%/7.900%] shadow-[0_30px_50px_-20px_rgb(0_0_0/0.45)] transition-[transform,background-color,color] duration-settle ease-settle"
      >
        <AlderMark className="absolute -end-[12%] -bottom-[34%] -z-10 w-[72%] opacity-10" />
        <div className="flex h-full flex-col justify-between p-[6.500cqw]">
          <div className="flex items-start justify-between">
            <span className="flex items-center gap-[1.800cqw] text-[6.500cqw] leading-none font-medium tracking-[-0.03em]">
              <AlderMark className="size-[8cqw]" />
              Alder
            </span>
            <ContactlessMark className="size-[8cqw]" />
          </div>
          <ChipMark className="w-[12.500cqw]" />
          <div className="flex items-end justify-between text-[4.600cqw] leading-none font-medium">
            <span>{HOLDER}</span>
            <span className="tabular-nums">•••• 4821</span>
          </div>
        </div>
        <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_120%_at_var(--glare-x,30%)_0%,rgb(255_255_255/0.28),transparent)]" />
        <span
          data-frozen={isFrozen || undefined}
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[oklch(0.93_0.03_220/0.72)] text-[oklch(0.3_0.05_230)] opacity-0 backdrop-blur-[6px] transition-opacity duration-sheet ease-enter data-frozen:opacity-100"
        >
          <span className="flex items-center gap-[2cqw] text-[6cqw] leading-none font-medium [&>svg]:size-[6cqw]">
            {alderIcons.lock}
            Frozen
          </span>
        </span>
      </div>
    </div>
  )
}

function ContactlessMark(props: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      {...props}
    >
      <path d="M7 9a6 6 0 0 1 0 6M11 6.500a11 11 0 0 1 0 11M15 4a16 16 0 0 1 0 16" />
    </svg>
  )
}

function ChipMark(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 40 30" fill="none" {...props}>
      <rect width="40" height="30" rx="5" fill="currentColor" opacity=".22" />
      <path
        d="M0 10h13M0 20h13M27 10h13M27 20h13M13 0v30M27 0v30"
        stroke="currentColor"
        strokeOpacity=".45"
        strokeWidth="1.200"
      />
    </svg>
  )
}
