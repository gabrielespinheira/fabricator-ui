import { Badge } from "@/styles/base-fabricator/ui/badge"

export function BadgeVariants() {
  return (
    <div className="flex flex-wrap gap-(--density-gap-8)">
      <Badge>Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="destructive">Destructive</Badge>
      <Badge variant="outline">Outline</Badge>
      <Badge variant="ghost">Ghost</Badge>
    </div>
  )
}
