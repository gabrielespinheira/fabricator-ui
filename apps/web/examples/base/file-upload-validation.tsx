"use client"

import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import {
  FileUpload,
  FileUploadArea,
} from "@/styles/base-fabricator/ui/file-upload"

export function FileUploadValidation() {
  return (
    <Field className="w-full max-w-md">
      <FieldLabel htmlFor="receipts">Receipts</FieldLabel>
      <FileUpload
        inputId="receipts"
        accept="application/pdf,image/*"
        maxSize={2 * 1024 * 1024}
        maxFiles={3}
        multiple
        onError={(error) => console.warn(error.reason, error.file.name)}
      >
        <FileUploadArea />
      </FileUpload>
    </Field>
  )
}
