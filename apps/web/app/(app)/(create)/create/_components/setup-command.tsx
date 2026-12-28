import { cn } from "cn"

import { getCommandLines } from "@/app/(app)/(create)/lib/setup"

/** A command with a flag to a line, as it's copied. */
export function CommandText({
  command,
  className,
}: {
  command: string
  className?: string
}) {
  const [head, ...flags] = getCommandLines(command)

  return (
    <code
      className={cn(
        "block font-mono wrap-anywhere whitespace-pre-wrap text-foreground",
        className
      )}
    >
      {head}
      {flags.map((flag) => (
        <span key={flag} className="text-foreground/70">
          {"\n"}
          {flag}
        </span>
      ))}
    </code>
  )
}
