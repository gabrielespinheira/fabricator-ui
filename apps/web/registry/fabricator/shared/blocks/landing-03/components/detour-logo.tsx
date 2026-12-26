import * as React from "react"

/** A road that goes round something worth stopping for. */
export function DetourMark(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.500 17h1.600c1.900 0 2.500-1.300 2.700-3a5.230 5.230 0 0 1 10.400 0c.2 1.700.8 3 2.700 3h1.600"
      />
      <circle cx="12" cy="16.500" r="2.500" fill="currentColor" />
    </svg>
  )
}

export function DetourLogo() {
  return (
    <span className="flex items-center gap-(--density-gap-8) text-[22px] leading-none font-semibold tracking-[-0.035em]">
      <DetourMark className="size-8" />
      Detour
    </span>
  )
}
