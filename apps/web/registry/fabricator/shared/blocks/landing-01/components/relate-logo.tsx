import * as React from "react"

/** Two speech bubbles that share a corner. */
export function RelateMark(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        fill="currentColor"
        d="M2 9.5A6.5 6.5 0 0 1 8.5 3h1A2.5 2.5 0 0 1 12 5.5V13H5.5A3.5 3.5 0 0 1 2 9.5Z"
      />
      <path
        fill="currentColor"
        fillOpacity=".55"
        d="M22 14.5a6.5 6.5 0 0 1-6.5 6.5h-1a2.5 2.5 0 0 1-2.5-2.5V11h6.5a3.5 3.5 0 0 1 3.5 3.5Z"
      />
    </svg>
  )
}

export function RelateLogo() {
  return (
    <span className="flex items-center gap-(--density-gap-8) text-[19px] leading-none font-semibold tracking-[-0.03em]">
      <RelateMark className="size-6 text-primary-mark" />
      Relate
    </span>
  )
}

/** Harbor & Pine, the customer the page follows. */
export function HarborMark(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        fill="currentColor"
        d="M12 2.5 18 10h-2.700l4.700 6H4l4.700-6H6l6-7.500Z"
      />
      <path
        fill="currentColor"
        d="M3 18.500c1.500 0 1.500 1 3 1s1.500-1 3-1 1.500 1 3 1 1.500-1 3-1 1.500 1 3 1 1.500-1 3-1v2.200c-1.500 0-1.500 1-3 1s-1.500-1-3-1-1.500 1-3 1-1.500-1-3-1-1.500 1-3 1-1.500-1-3-1v-2.200Z"
      />
    </svg>
  )
}

// Made-up customers. Replace them with yours, or delete the row.
const CUSTOMERS = [
  { name: "Harbor & Pine", mark: <HarborMark className="size-6" /> },
  {
    name: "Orrery",
    mark: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="size-6"
      >
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="3" />
        <circle cx="18" cy="6" r="4" fill="currentColor" />
      </svg>
    ),
  },
  {
    name: "Strata",
    mark: (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
        <path
          fill="currentColor"
          d="M3 4h12a6 6 0 0 1 6 6H9a6 6 0 0 1-6-6ZM3 14h12a6 6 0 0 1 6 6H9a6 6 0 0 1-6-6Z"
        />
      </svg>
    ),
  },
  {
    name: "Kiln & Co",
    mark: (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
        <path
          fill="currentColor"
          d="M3 21V11a9 9 0 0 1 18 0v10h-5.500v-9.500a3.500 3.500 0 0 0-7 0V21H3Z"
        />
      </svg>
    ),
  },
  {
    name: "Halfturn",
    mark: (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
        <path
          fill="currentColor"
          d="M12 2v10H2A10 10 0 0 1 12 2ZM12 22V12h10a10 10 0 0 1-10 10Z"
        />
      </svg>
    ),
  },
]

export function RelateCustomers() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-(--density-gap-24) px-5 sm:px-6">
      <p className="text-center text-[15px] text-muted-foreground">
        2,400 sales and support teams share a record in Relate
      </p>
      <ul className="flex flex-wrap items-center justify-center gap-x-(--density-gap-40) gap-y-(--density-gap-20) text-foreground/70 sm:justify-between">
        {CUSTOMERS.map(({ name, mark }) => (
          <li
            key={name}
            className="flex items-center gap-(--density-gap-8) text-[17px] font-semibold tracking-[-0.02em]"
          >
            {mark}
            {name}
          </li>
        ))}
      </ul>
    </div>
  )
}
