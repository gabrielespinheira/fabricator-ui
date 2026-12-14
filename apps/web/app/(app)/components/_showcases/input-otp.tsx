"use client"

import * as React from "react"

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/styles/base-fabricator/ui/input-otp"

// A code half typed in, so the filled, active and empty slots show at once.
export function InputOtpShowcase() {
  const [value, setValue] = React.useState("482")

  return (
    <Field className="w-auto items-center gap-3 text-center">
      <FieldLabel htmlFor="otp-showcase">Verification code</FieldLabel>
      <InputOTP
        id="otp-showcase"
        maxLength={6}
        value={value}
        onChange={setValue}
      >
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>
      <FieldDescription>
        Sent to ana@acme.com. It expires in 10 minutes.
      </FieldDescription>
    </Field>
  )
}
