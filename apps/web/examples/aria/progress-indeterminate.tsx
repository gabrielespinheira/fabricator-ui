import { Progress, ProgressLabel } from "@/styles/aria-nova/ui/progress"

export function ProgressIndeterminate() {
  return (
    <Progress isIndeterminate className="w-full max-w-sm">
      <ProgressLabel>Preparing the export</ProgressLabel>
    </Progress>
  )
}
