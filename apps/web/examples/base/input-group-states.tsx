"use client"

import { CopyIcon, LinkIcon, MailIcon } from "lucide-react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/styles/base-fabricator/ui/input-group"

export function InputGroupStates() {
  return (
    <FieldGroup className="max-w-sm">
      <Field data-disabled>
        <FieldLabel htmlFor="input-group-disabled">Invite link</FieldLabel>
        <InputGroup>
          <InputGroupInput
            id="input-group-disabled"
            defaultValue="join/design"
            disabled
          />
          <InputGroupAddon>
            <LinkIcon />
            <InputGroupText>fabricator.dev/</InputGroupText>
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Copy link">
              <CopyIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <FieldDescription>
          Links turn on once the workspace is verified.
        </FieldDescription>
      </Field>
      <Field data-invalid>
        <FieldLabel htmlFor="input-group-invalid">Work email</FieldLabel>
        <InputGroup>
          <InputGroupInput
            id="input-group-invalid"
            defaultValue="jordan"
            aria-invalid
          />
          <InputGroupAddon>
            <MailIcon />
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">@fabricator.dev</InputGroupAddon>
        </InputGroup>
        <FieldError>
          Use your name only; the domain is added for you.
        </FieldError>
      </Field>
    </FieldGroup>
  )
}
