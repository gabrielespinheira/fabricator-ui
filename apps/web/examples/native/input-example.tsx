import { Example, ExampleWrapper } from "@/examples/native/example"
import { SearchIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Field, FieldLabel } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"

function InputExample() {
  return (
    <ExampleWrapper fit>
      <Example title="Default">
        <Input placeholder="Email" type="email" />
      </Example>
      <Example title="With a value">
        <Input defaultValue="gabs@fabricator.dev" />
      </Example>
      <Example title="Addons">
        <Input
          accessibilityLabel="Search"
          placeholder="Search docs"
          startAddon={<SearchIcon />}
        />
        <Input
          accessibilityLabel="Website"
          placeholder="fabricator.dev"
          autoCapitalize="none"
          startAddon="https://"
        />
        <Input
          accessibilityLabel="Price"
          inputMode="decimal"
          placeholder="0.00"
          startAddon="$"
          endAddon="USD"
        />
      </Example>
      <Example title="Password">
        <Input type="password" placeholder="Password" />
      </Example>
      <Example title="Invalid">
        <Input aria-invalid defaultValue="not an email" />
      </Example>
      <Example title="Disabled">
        <Input
          editable={false}
          defaultValue="Read only"
          className="opacity-50"
        />
      </Example>
      <Example title="Number">
        <Input
          type="number"
          defaultValue={3}
          min={0}
          max={10}
          accessibilityLabel="Quantity"
        />
        <Input
          type="number"
          steppers="end"
          defaultValue={19.95}
          min={0}
          step={0.05}
          format={{ style: "currency", currency: "EUR" }}
          accessibilityLabel="Price"
        />
      </Example>
      <Example title="Number with stacked arrows">
        <View className="w-full flex-row gap-4">
          <Field className="flex-1">
            <FieldLabel>Weight</FieldLabel>
            <Input
              type="number"
              steppers="stacked"
              defaultValue={2.5}
              min={0}
              max={30}
              step={0.5}
              format={{ style: "unit", unit: "kilogram", unitDisplay: "short" }}
              accessibilityLabel="Weight"
            />
          </Field>
          <Field className="flex-1">
            <FieldLabel>Opacity</FieldLabel>
            <Input
              type="number"
              steppers="stacked"
              defaultValue={1}
              min={0}
              max={1}
              step={0.05}
              format={{ style: "percent" }}
              accessibilityLabel="Opacity"
            />
          </Field>
        </View>
      </Example>
      <Example title="Number, drag the addon">
        <Input
          type="number"
          startAddon="Angle"
          scrub
          steppers="stacked"
          defaultValue={0}
          min={-180}
          max={180}
          format={{ style: "unit", unit: "degree", unitDisplay: "narrow" }}
          accessibilityLabel="Rotation"
        />
      </Example>
      <Example title="Number, disabled and read only">
        <View className="w-full gap-4">
          <Input
            type="number"
            defaultValue={5}
            disabled
            accessibilityLabel="Disabled quantity"
          />
          <Input
            type="number"
            defaultValue={5}
            readOnly
            accessibilityLabel="Read only quantity"
          />
        </View>
      </Example>
      <Example title="Checkbox, switch and radio">
        <Field orientation="horizontal">
          <Input type="switch" aria-label="Push alerts" />
          <FieldLabel>Push alerts</FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <Input type="checkbox" defaultChecked aria-label="Weekly digest" />
          <FieldLabel>Weekly digest</FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <Input
            type="radio"
            name="input-example-plan"
            value="pro"
            defaultChecked
            aria-label="Pro"
          />
          <FieldLabel>Pro</FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <Input
            type="radio"
            name="input-example-plan"
            value="team"
            aria-label="Team"
          />
          <FieldLabel>Team</FieldLabel>
        </Field>
      </Example>
    </ExampleWrapper>
  )
}

export { InputExample }
