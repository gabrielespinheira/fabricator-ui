import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Switch } from "@/styles/base-fabricator/ui/switch"

export function SwitchWithInput() {
  return (
    <FieldGroup className="w-full max-w-sm">
      <Field>
        <FieldLabel htmlFor="switch-input-forward">
          Forward replies to
        </FieldLabel>
        <div className="flex items-center gap-(--density-gap-12)">
          <Input
            id="switch-input-forward"
            type="email"
            defaultValue="support@acme.com"
          />
          <Switch
            id="switch-input-forward-on"
            aria-label="Forward replies"
            defaultChecked
          />
        </div>
        <FieldDescription>
          Replies go to this address while forwarding is on.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="switch-input-digest">Daily digest at</FieldLabel>
        <div className="flex items-center gap-(--density-gap-12)">
          <Input id="switch-input-digest" type="time" defaultValue="09:00" />
          <Input
            type="switch"
            id="switch-input-digest-on"
            name="digest"
            aria-label="Send the daily digest"
          />
        </div>
      </Field>
    </FieldGroup>
  )
}
