import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Label } from "@/styles/base-fabricator/ui/label"

export function LabelShowcase() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="label-workspace">Workspace name</Label>
        <Input id="label-workspace" placeholder="Acme Inc" />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="label-terms" defaultChecked />
        <Label htmlFor="label-terms">Accept the terms</Label>
      </div>
    </div>
  )
}
