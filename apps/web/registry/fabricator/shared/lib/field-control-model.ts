// What a Field tells the control inside it: the id its label points at, the
// description and error to read after the name (error first), and whether
// it is invalid. An author's own props always win.

type FieldControlState = {
  controlId: string
  descriptionId: string | undefined
  errorId: string | undefined
  isInvalid: boolean
}

type FieldControlAriaProps = {
  id?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling"
}

function getFieldControlProps(
  field: FieldControlState | null,
  own: FieldControlAriaProps
): FieldControlAriaProps {
  if (!field) {
    return {
      id: own.id,
      "aria-describedby": own["aria-describedby"],
      "aria-invalid": own["aria-invalid"],
    }
  }
  const describedBy = [field.errorId, field.descriptionId]
    .filter(Boolean)
    .join(" ")
  return {
    id: own.id ?? field.controlId,
    "aria-describedby": own["aria-describedby"] ?? (describedBy || undefined),
    "aria-invalid": own["aria-invalid"] ?? (field.isInvalid || undefined),
  }
}

export { getFieldControlProps }
export type { FieldControlAriaProps, FieldControlState }
