import { Text } from "@/styles/base-fabricator/ui/text"

export default function TextTones() {
  return (
    <div className="flex flex-col gap-1.5">
      <Text>Default text for what people read and act on.</Text>
      <Text tone="muted">Muted text for descriptions and metadata.</Text>
      <Text tone="info">Syncing 3 files</Text>
      <Text tone="success">Payment received</Text>
      <Text tone="warning">Your trial ends in 3 days</Text>
      <Text tone="destructive">The card was declined</Text>
    </div>
  )
}
