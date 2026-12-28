import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

export function InputNumberForm() {
  return (
    <form className="w-full max-w-sm">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="input-number-form-name">Product</FieldLabel>
          <Input
            id="input-number-form-name"
            name="product"
            defaultValue="Fabricator Pro seat"
          />
        </Field>
        <div className="grid grid-cols-2 gap-(--density-gap-16)">
          <Field>
            <FieldLabel htmlFor="input-number-form-price">Price</FieldLabel>
            <Input
              type="number"
              steppers="stacked"
              id="input-number-form-price"
              name="price"
              defaultValue={24}
              min={0}
              step={0.5}
              format={{ style: "currency", currency: "USD" }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="input-number-form-quantity">
              Quantity
            </FieldLabel>
            <Input
              type="number"
              id="input-number-form-quantity"
              name="quantity"
              defaultValue={3}
              min={1}
              max={99}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-(--density-gap-16)">
          <Field>
            <FieldLabel htmlFor="input-number-form-sku">SKU</FieldLabel>
            <Input
              id="input-number-form-sku"
              name="sku"
              defaultValue="FAB-PRO"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="input-number-form-discount">
              Discount
            </FieldLabel>
            <Input
              type="number"
              steppers="end"
              id="input-number-form-discount"
              name="discount"
              defaultValue={0.1}
              min={0}
              max={1}
              step={0.05}
              format={{ style: "percent" }}
            />
          </Field>
        </div>
        <FieldDescription>
          Prices are in US dollars. The discount applies at checkout.
        </FieldDescription>
        <Field orientation="horizontal">
          <Button type="submit">Save product</Button>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </Field>
      </FieldGroup>
    </form>
  )
}
