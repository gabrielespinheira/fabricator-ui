import * as React from "react"

/** An alder leaf that reads as the whole tree. */
export function AlderMark(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M12 3c.9-.7 2.200-1 3.600-1 3.600 0 5.900 2.700 5.900 6.700 0 5.100-3.500 9.200-8.500 9.800V21a1 1 0 0 1-2 0v-2.500C6 17.900 2.500 13.800 2.500 8.700 2.500 4.700 4.800 2 8.400 2c1.400 0 2.700.3 3.600 1Zm1 4a1 1 0 0 0-2 0v3.600L8.700 8.300a1 1 0 0 0-1.400 1.400l3.700 3.700v5.100h2v-5.100l3.700-3.700a1 1 0 0 0-1.400-1.400L13 10.600V7Z"
      />
    </svg>
  )
}

export function AlderLogo() {
  return (
    <span className="flex items-center gap-(--density-gap-8) text-[21px] leading-none font-medium tracking-[-0.03em]">
      <AlderMark className="size-7 text-primary-mark" />
      Alder
    </span>
  )
}
