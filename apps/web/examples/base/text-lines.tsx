import { Text } from "@/styles/base-fabricator/ui/text"

export default function TextLines() {
  return (
    <div className="flex max-w-sm flex-col gap-(--density-gap-16)">
      <Text lines={1}>
        Q4 planning: draft for Thursday, with the budget and the hiring plan
      </Text>
      <Text lines={2} tone="muted">
        Good call. I set it to 40% of new revenue next week, which keeps the
        launch budget intact and leaves room for the conference in March.
      </Text>
    </div>
  )
}
