import { Text } from "@/styles/base-fabricator/ui/text"

export default function TextStat() {
  return (
    <div className="flex flex-col gap-(--density-gap-4)">
      <Text variant="sm" tone="muted">
        Cash balance
      </Text>
      <Text variant="h1" tabular render={<p />}>
        $1,284,310
      </Text>
      <Text variant="sm" tone="muted" tabular>
        from $1.33M
      </Text>
    </div>
  )
}
