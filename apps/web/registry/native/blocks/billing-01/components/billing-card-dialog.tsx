// A new card: typed, checked, approved by the bank or declined by it. The
// website's form, with the card model's formats and checks; each field opens
// the number pad. The form's state lives here, above the dialog, so turning
// the device or switching the theme keeps a half-typed card.
import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type BillingCard,
  type BillingCardErrors,
  type BillingCardValues,
  formatCardNumber,
  formatExpiry,
  getCardBrand,
  getCardBrandName,
  getCardErrors,
  getCardOutcome,
  getCodeLength,
  toCard,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-card-model"
import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import { BillingCardBrandMark } from "@/registry/native/blocks/billing-01/components/billing-card-brand"
import {
  BillingButton,
  BillingDialog,
} from "@/registry/native/blocks/billing-01/components/billing-controls"
import { Alert, AlertDescription, AlertTitle } from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import { Spinner } from "@/registry/native/ui/spinner"

// Swap the timers for your payment provider: saving the card, then waiting for
// the bank when it asks the person to approve it. The sample bank declines
// 4000 0000 0000 0002.
const SAVE_TIME = 900
const APPROVAL_TIME = 2200

type Step = "form" | "saving" | "bank"
type CardField = keyof BillingCardValues
type InputHandle = React.ComponentRef<typeof InputGroupInput>

const EMPTY_VALUES: BillingCardValues = { number: "", expiry: "", code: "" }
const FIELDS: CardField[] = ["number", "expiry", "code"]

export function BillingCardDialog({
  isOpen,
  onOpenChange,
  amountDue,
  onSave,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** What the old card couldn't pay, already written. */
  amountDue?: string
  onSave: (card: BillingCard) => void
}) {
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const inputs = React.useRef<Partial<Record<CardField, InputHandle | null>>>(
    {}
  )
  const [values, setValues] = React.useState(EMPTY_VALUES)
  const [errors, setErrors] = React.useState<BillingCardErrors>({})
  const [step, setStep] = React.useState<Step>("form")
  const [isDeclined, setDeclined] = React.useState(false)

  React.useEffect(() => () => clearTimeout(timer.current), [])

  const brand = getCardBrand(values.number)
  const codeLength = getCodeLength(values.number)

  const change = (patch: Partial<BillingCardValues>) => {
    setValues((current) => ({ ...current, ...patch }))
    setErrors((current) => {
      const next = { ...current }
      if (patch.number !== undefined) delete next.number
      if (patch.expiry !== undefined) delete next.expiry
      if (patch.code !== undefined) delete next.code
      return next
    })
    setDeclined(false)
  }

  // Leaving a field reports it, unless it was left empty on the way past.
  const check = (field: CardField) => {
    if (values[field] === "") return
    const error = getCardErrors(values, SAMPLE_NOW)[field]
    if (error) setErrors((current) => ({ ...current, [field]: error }))
  }

  const close = () => {
    clearTimeout(timer.current)
    setStep("form")
    onOpenChange(false)
  }

  const submit = () => {
    const found = getCardErrors(values, SAMPLE_NOW)
    setErrors(found)
    const invalid = FIELDS.find((field) => found[field])
    if (invalid) {
      inputs.current[invalid]?.focus()
      return
    }
    setDeclined(false)
    setStep("saving")
    timer.current = setTimeout(() => {
      if (getCardOutcome(values.number) === "declined") {
        setStep("form")
        setDeclined(true)
        return
      }
      setStep("bank")
      timer.current = setTimeout(() => {
        const card = toCard(values)
        setStep("form")
        setValues(EMPTY_VALUES)
        onOpenChange(false)
        onSave(card)
      }, APPROVAL_TIME)
    }, SAVE_TIME)
  }

  const isSaving = step === "saving"
  const field = (name: CardField) => ({
    ref: (node: InputHandle | null) => {
      inputs.current[name] = node
    },
    editable: !isSaving,
    inputMode: "numeric" as const,
    "aria-invalid": Boolean(errors[name]),
    onBlur: () => check(name),
    className: "tabular-nums",
  })

  return (
    <BillingDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (open) onOpenChange(true)
        else close()
      }}
      title="Update card"
      description={
        amountDue
          ? `The new card pays ${amountDue} now and every invoice after.`
          : "The new card pays from the next invoice on."
      }
      footer={
        step === "bank" ? (
          <Button variant="outline" onPress={close}>
            Stop waiting
          </Button>
        ) : (
          <>
            <Button variant="outline" onPress={close}>
              Cancel
            </Button>
            <BillingButton isPending={isSaving} onPress={submit}>
              {amountDue ? `Pay ${amountDue}` : "Save card"}
            </BillingButton>
          </>
        )
      }
    >
      {step === "bank" ? (
        <View accessibilityLiveRegion="polite">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Spinner />
              </EmptyMedia>
              <EmptyTitle>Approve it in your bank&apos;s app</EmptyTitle>
              <EmptyDescription>
                {getCardBrandName(brand)} sent a request to your phone. This
                closes by itself once you approve it.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </View>
      ) : (
        <FieldGroup>
          {isDeclined ? (
            <Alert variant="error">
              <CircleAlertIcon />
              <AlertTitle>The bank declined this card</AlertTitle>
              <AlertDescription>
                Nothing was charged. Try another card, or ask the bank why.
              </AlertDescription>
            </Alert>
          ) : null}
          <Field data-invalid={Boolean(errors.number)}>
            <FieldLabel>Card number</FieldLabel>
            <InputGroup>
              <InputGroupInput
                {...field("number")}
                autoFocus
                autoComplete="cc-number"
                textContentType="creditCardNumber"
                placeholder="1234 1234 1234 1234"
                value={values.number}
                onChangeText={(text) =>
                  change({ number: formatCardNumber(text) })
                }
              />
              <InputGroupAddon align="inline-end">
                <BillingCardBrandMark brand={brand} />
              </InputGroupAddon>
            </InputGroup>
            {errors.number ? <FieldError>{errors.number}</FieldError> : null}
          </Field>
          <View className="flex-row items-start gap-(--density-12)">
            <Field
              data-invalid={Boolean(errors.expiry)}
              className="min-w-0 flex-1"
            >
              <FieldLabel>Expires</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  {...field("expiry")}
                  autoComplete="cc-exp"
                  textContentType="creditCardExpiration"
                  placeholder="MM/YY"
                  maxLength={5}
                  value={values.expiry}
                  onChangeText={(text) =>
                    change({ expiry: formatExpiry(text) })
                  }
                />
              </InputGroup>
              {errors.expiry ? <FieldError>{errors.expiry}</FieldError> : null}
            </Field>
            <Field
              data-invalid={Boolean(errors.code)}
              className="min-w-0 flex-1"
            >
              <FieldLabel>Security code</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  {...field("code")}
                  autoComplete="cc-csc"
                  textContentType="creditCardSecurityCode"
                  maxLength={codeLength}
                  placeholder={codeLength === 4 ? "1234" : "123"}
                  value={values.code}
                  onChangeText={(text) =>
                    change({ code: text.replace(/\D/g, "") })
                  }
                />
              </InputGroup>
              {errors.code ? <FieldError>{errors.code}</FieldError> : null}
            </Field>
          </View>
        </FieldGroup>
      )}
    </BillingDialog>
  )
}
