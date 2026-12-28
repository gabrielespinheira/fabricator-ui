import { Text } from "@/styles/base-fabricator/ui/text"

export default function TextSizes() {
  return (
    <div className="flex max-w-md flex-col gap-(--density-gap-12)">
      <Text variant="lg">Large: introductions under a title.</Text>
      <Text>Base: everything people read and act on.</Text>
      <Text variant="sm">Small: descriptions, helpers and metadata.</Text>
      <Text variant="xs">Extra small: badges, keys and counters.</Text>
    </div>
  )
}
