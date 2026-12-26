import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import { Label } from "@/styles/base-fabricator/ui/label"

export default function LabelDemo() {
  return (
    <div className="flex gap-(--density-gap-8)">
      <Checkbox id="terms" />
      <Label htmlFor="terms">Accept terms and conditions</Label>
    </div>
  )
}
