import { Text } from "@/styles/base-fabricator/ui/text"

export default function TextDemo() {
  return (
    <div className="flex max-w-md flex-col gap-(--density-gap-4)">
      <Text variant="h2">Workspace</Text>
      <Text tone="muted">How members and customers recognize you.</Text>
      <Text variant="sm" tone="muted" className="mt-3">
        Last changed by Maya Chen yesterday at 4:12 PM.
      </Text>
    </div>
  )
}
