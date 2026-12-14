import { Button } from "@/styles/base-fabricator/ui/button"
import { Field } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

export function InputInline() {
  return (
    <Field orientation="horizontal">
      <Input type="search" placeholder="Search..." />
      <Button>Search</Button>
    </Field>
  )
}
