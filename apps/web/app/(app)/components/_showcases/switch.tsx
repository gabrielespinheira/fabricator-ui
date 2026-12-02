import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Switch } from "@/styles/base-fabricator/ui/switch"

export function SwitchShowcase() {
  return (
    <FieldGroup className="w-full max-w-xs gap-5">
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="switch-notifications">Notifications</FieldLabel>
          <FieldDescription>A push for every mention.</FieldDescription>
        </FieldContent>
        <Switch id="switch-notifications" defaultChecked />
      </Field>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="switch-digest">Weekly digest</FieldLabel>
          <FieldDescription>Small, for dense rows.</FieldDescription>
        </FieldContent>
        <Switch id="switch-digest" size="sm" />
      </Field>
      <Field orientation="horizontal" data-disabled>
        <FieldContent>
          <FieldLabel htmlFor="switch-sso">Single sign-on</FieldLabel>
          <FieldDescription>On the Business plan.</FieldDescription>
        </FieldContent>
        <Switch id="switch-sso" disabled />
      </Field>
    </FieldGroup>
  )
}
