import { Progress, ProgressLabel } from "@/styles/base-fabricator/ui/progress"

export function ProgressIndeterminate() {
  return (
    <Progress value={null} className="w-full max-w-sm">
      <ProgressLabel>Preparing the export</ProgressLabel>
    </Progress>
  )
}
