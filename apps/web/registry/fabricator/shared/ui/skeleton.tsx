import { cn } from "cn"

// Fabricator override of the upstream skeleton. Same exports, props and
// data-slots. A placeholder is hidden from assistive tech: the loading
// region around it says it is busy (aria-busy) and a status names the wait,
// so a screen reader doesn't walk through empty boxes.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="skeleton"
      className={cn("cn-skeleton animate-pulse", className)}
      {...props}
    />
  )
}

export { Skeleton }
