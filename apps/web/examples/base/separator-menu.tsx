import { Separator } from "@/styles/base-fabricator/ui/separator"

export function SeparatorMenu() {
  return (
    <div className="flex items-center gap-(--density-gap-8) type-sm md:gap-(--density-gap-16)">
      <div className="flex flex-col gap-(--density-gap-4)">
        <span className="font-medium">Settings</span>
        <span className="type-xs text-muted-foreground">
          Manage preferences
        </span>
      </div>
      <Separator orientation="vertical" />
      <div className="flex flex-col gap-(--density-gap-4)">
        <span className="font-medium">Account</span>
        <span className="type-xs text-muted-foreground">
          Profile & security
        </span>
      </div>
      <Separator orientation="vertical" className="hidden md:block" />
      <div className="hidden flex-col gap-(--density-gap-4) md:flex">
        <span className="font-medium">Help</span>
        <span className="type-xs text-muted-foreground">Support & docs</span>
      </div>
    </div>
  )
}
