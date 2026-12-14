import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Switch } from "@/styles/base-fabricator/ui/switch"

export function SwitchSizes() {
  return (
    <FieldGroup className="w-full max-w-[10rem]">
      <Field orientation="horizontal">
        <Switch id="switch-size-sm" size="sm" />
        <FieldLabel htmlFor="switch-size-sm">Small</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Switch id="switch-size-default" size="default" defaultChecked />
        <FieldLabel htmlFor="switch-size-default">Default</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Switch id="switch-size-lg" size="lg" />
        <FieldLabel htmlFor="switch-size-lg">Large</FieldLabel>
      </Field>
    </FieldGroup>
  )
}
