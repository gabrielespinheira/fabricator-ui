import * as React from "react"
import { CircleCheckIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  type BillingAccount,
  type BillingDetails,
  canHaveVatId,
  formatMoney,
  getNextInvoice,
  getTax,
  getVatIdError,
  getVatIdExample,
  isVatIdValid,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import {
  BillingCountrySelect,
  BillingSheet,
  BillingWell,
} from "@/registry/native/blocks/billing-01/components/billing-controls"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import { Text, TextStyle } from "@/registry/native/ui/text"

type InputHandle = React.ComponentRef<typeof Input>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function TaxEffect({
  account,
  details,
}: {
  account: BillingAccount
  details: BillingDetails
}) {
  const before = getNextInvoice(account, SAMPLE_NOW)
  const after = getNextInvoice({ ...account, details }, SAMPLE_NOW)
  const tax = getTax(details)
  const difference = after.total - before.total
  return (
    <BillingWell accessibilityLiveRegion="polite" className="gap-(--density-4)">
      <View className="flex-row justify-between gap-(--density-8)">
        <Text>Next invoice</Text>
        <Text weight="semibold" tabular>
          {formatMoney(after.total)}
        </Text>
      </View>
      <Text variant="sm" tabular className="text-foreground/70">
        VAT: {tax.detail}
        {difference !== 0 &&
          `. ${formatMoney(Math.abs(difference))} ${difference < 0 ? "less" : "more"} than now`}
        .
      </Text>
    </BillingWell>
  )
}

/** The details on invoices. Country and VAT ID change what is charged. */
export function BillingDetailsSheet({
  account,
  isOpen,
  onOpenChange,
  onSave,
}: {
  account: BillingAccount
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onSave: (details: BillingDetails) => void
}) {
  const inputs = React.useRef<Record<string, InputHandle | null>>({})
  const [draft, setDraft] = React.useState(account.details)
  const [hasTried, setTried] = React.useState(false)
  const [wasOpen, setWasOpen] = React.useState(isOpen)

  // Each opening starts from what is saved.
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) {
      setDraft(account.details)
      setTried(false)
    }
  }

  const errors = {
    company:
      draft.company.trim() === "" ? "Enter the company's name." : undefined,
    vatId: getVatIdError(draft.country, draft.vatId),
    email: EMAIL.test(draft.email)
      ? undefined
      : "Enter an email address like billing@acme.com.",
  }
  const shown = hasTried
    ? errors
    : { company: undefined, vatId: undefined, email: undefined }

  const ref = (name: string) => (node: InputHandle | null) => {
    inputs.current[name] = node
  }

  const submit = () => {
    setTried(true)
    const invalid = (["company", "vatId", "email"] as const).find(
      (name) => errors[name]
    )
    if (invalid) {
      inputs.current[invalid]?.focus()
      return
    }
    onOpenChange(false)
    onSave({
      ...draft,
      vatId: canHaveVatId(draft.country) ? draft.vatId.trim() : "",
    })
  }

  return (
    <BillingSheet
      open={isOpen}
      onOpenChange={onOpenChange}
      title="Billing details"
      description="Used from the next invoice on."
      footer={
        <>
          <Button variant="outline" onPress={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onPress={submit}>Save details</Button>
        </>
      }
    >
      <FieldGroup>
        <Field data-invalid={Boolean(shown.company)}>
          <FieldLabel>Company</FieldLabel>
          <Input
            ref={ref("company")}
            autoComplete="organization"
            textContentType="organizationName"
            value={draft.company}
            aria-invalid={Boolean(shown.company)}
            onChangeText={(company) => setDraft({ ...draft, company })}
          />
          {shown.company ? <FieldError>{shown.company}</FieldError> : null}
        </Field>
        <Field>
          <FieldLabel>Address</FieldLabel>
          <Input
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            value={draft.address}
            onChangeText={(address) => setDraft({ ...draft, address })}
          />
        </Field>
        <Field>
          <FieldLabel>Country</FieldLabel>
          <BillingCountrySelect
            label="Country"
            value={draft.country}
            onValueChange={(country) => setDraft({ ...draft, country })}
          />
        </Field>
        {canHaveVatId(draft.country) ? (
          <Field data-invalid={Boolean(shown.vatId)}>
            <FieldLabel>VAT ID</FieldLabel>
            <InputGroup>
              <InputGroupInput
                ref={ref("vatId")}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect={false}
                spellCheck={false}
                value={draft.vatId}
                placeholder={getVatIdExample(draft.country)}
                aria-invalid={Boolean(shown.vatId)}
                onChangeText={(vatId) => setDraft({ ...draft, vatId })}
              />
              {isVatIdValid(draft.country, draft.vatId) ? (
                <InputGroupAddon align="inline-end">
                  <TextStyle className="text-success-mark">
                    <CircleCheckIcon accessibilityLabel="Valid" />
                  </TextStyle>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
            {shown.vatId ? (
              <FieldError>{shown.vatId}</FieldError>
            ) : (
              <FieldDescription>
                A valid one takes VAT off, except in Ireland.
              </FieldDescription>
            )}
          </Field>
        ) : null}
        <Field data-invalid={Boolean(shown.email)}>
          <FieldLabel>Send invoices to</FieldLabel>
          <Input
            ref={ref("email")}
            type="email"
            autoComplete="email"
            textContentType="emailAddress"
            value={draft.email}
            aria-invalid={Boolean(shown.email)}
            onChangeText={(email) => setDraft({ ...draft, email })}
          />
          {shown.email ? <FieldError>{shown.email}</FieldError> : null}
        </Field>
        <TaxEffect account={account} details={draft} />
      </FieldGroup>
    </BillingSheet>
  )
}
