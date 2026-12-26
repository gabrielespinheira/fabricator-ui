import { Button } from "@/styles/base-fabricator/ui/button"
import { Textarea } from "@/styles/base-fabricator/ui/textarea"

export function TextareaButton() {
  return (
    <div className="grid w-full gap-(--density-gap-8)">
      <Textarea placeholder="Type your message here." />
      <Button>Send message</Button>
    </div>
  )
}
