import { Text } from "@/styles/base-fabricator/ui/text"

export default function TextHeadings() {
  return (
    <div className="flex flex-col gap-(--density-gap-12)">
      <Text variant="h1">Heading 1</Text>
      <Text variant="h2">Heading 2</Text>
      <Text variant="h3">Heading 3</Text>
      <Text variant="h4">Heading 4</Text>
      <Text variant="h5">Heading 5</Text>
      <Text variant="h6">Heading 6</Text>
    </div>
  )
}
