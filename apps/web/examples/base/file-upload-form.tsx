"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import {
  FileUpload,
  FileUploadArea,
} from "@/styles/base-fabricator/ui/file-upload"
import { Input } from "@/styles/base-fabricator/ui/input"

// With `name`, the hidden input carries the file, so the form posts it with
// the other fields. No `onUpload`: nothing is sent until Apply.
export function FileUploadForm() {
  const [submitted, setSubmitted] = React.useState("")

  return (
    <form
      className="w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const name = data.get("name")
        const resume = data
          .getAll("resume")
          .filter((entry): entry is File => entry instanceof File)
          .filter((file) => file.name !== "")
        setSubmitted(
          `${typeof name === "string" && name ? name : "Someone"} sent ${resume.map((file) => file.name).join(", ") || "no file"}.`
        )
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="applicant-name">Name</FieldLabel>
          <Input id="applicant-name" name="name" autoComplete="name" />
        </Field>
        <Field>
          <FieldLabel htmlFor="resume">Résumé</FieldLabel>
          <FileUpload inputId="resume" name="resume" accept=".pdf,.doc,.docx">
            <FileUploadArea
              title="Drop your résumé or choose it"
              className="[--file-upload-area-height:calc(var(--density-24)*6)]"
            />
          </FileUpload>
          <FieldDescription>
            One file. We only read it for this role.
          </FieldDescription>
        </Field>
        <Field orientation="horizontal">
          <Button type="submit">Apply</Button>
          <p role="status" className="truncate text-sm text-muted-foreground">
            {submitted}
          </p>
        </Field>
      </FieldGroup>
    </form>
  )
}
