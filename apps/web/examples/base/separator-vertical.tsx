import { Separator } from "@/styles/base-fabricator/ui/separator"

export function SeparatorVertical() {
  return (
    <div className="flex h-5 items-center gap-4 type-sm">
      <div>Blog</div>
      <Separator orientation="vertical" />
      <div>Docs</div>
      <Separator orientation="vertical" />
      <div>Source</div>
    </div>
  )
}
