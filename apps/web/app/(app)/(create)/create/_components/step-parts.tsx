import * as React from "react"
import { cn } from "cn"

import { ArrowLeftIcon, ArrowRightIcon } from "@/lib/site-icons"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/styles/base-fabricator/ui/field"
import { RadioGroupItem } from "@/styles/base-fabricator/ui/radio-group"

/** A question on a step: a legend and its answers. */
export function StepSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <FieldSet className="min-w-0 gap-3">
      <FieldLegend className="text-[15px] font-semibold">{title}</FieldLegend>
      {children}
    </FieldSet>
  )
}

/** A card's icon, in a soft square. */
export function CardIcon({ children }: { children: React.ReactNode }) {
  return (
    <span
      data-card-icon=""
      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg]:size-4.5 [&>svg[fill=none][stroke=currentColor]]:size-(--density-icon-18) [&>svg[fill=none][stroke=currentColor]]:[stroke-width:var(--density-icon-stroke-18)]"
    >
      {children}
    </span>
  )
}

/** A card's hint. Muted text is too faint on a checked card in light mode. */
export function CardHint({ children }: { children: React.ReactNode }) {
  return (
    <FieldDescription className="in-[[data-slot=field-label]:has([data-checked])]:text-foreground/70">
      {children}
    </FieldDescription>
  )
}

/** One answer of a RadioGroup, as a card: icon, title and a short hint. */
export function ChoiceCard({
  value,
  title,
  description,
  icon,
  disabled,
  isBeta = false,
}: {
  value: string
  title: string
  description?: string
  icon?: React.ReactNode
  disabled?: boolean
  /** Marks an answer whose API may still change. */
  isBeta?: boolean
}) {
  const id = React.useId()

  return (
    <FieldLabel htmlFor={id}>
      <Field
        orientation="horizontal"
        className="items-start"
        data-disabled={disabled || undefined}
      >
        {icon ? <CardIcon>{icon}</CardIcon> : null}
        <FieldContent>
          <FieldTitle>
            {title}
            {isBeta ? <Badge variant="outline">Beta</Badge> : null}
          </FieldTitle>
          {description ? <CardHint>{description}</CardHint> : null}
        </FieldContent>
        <RadioGroupItem value={value} id={id} disabled={disabled} />
      </Field>
    </FieldLabel>
  )
}

/** One of several answers that can all be true, as a card. */
export function CheckCard({
  title,
  icon,
  checked,
  disabled,
  onCheckedChange,
}: {
  title: string
  icon?: React.ReactNode
  checked: boolean
  disabled?: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const id = React.useId()

  return (
    <FieldLabel htmlFor={id}>
      <Field
        orientation="horizontal"
        className="items-center"
        data-disabled={disabled || undefined}
      >
        {icon ? <CardIcon>{icon}</CardIcon> : null}
        <FieldTitle className="flex-1">{title}</FieldTitle>
        <Checkbox
          id={id}
          checked={checked}
          disabled={disabled}
          onCheckedChange={onCheckedChange}
        />
      </Field>
    </FieldLabel>
  )
}

/** One answer of a RadioGroup, as a compact tile for a row of two or three. */
export function ChoiceTile({
  value,
  title,
  icon,
  disabled,
}: {
  value: string
  title: string
  icon: React.ReactNode
  disabled?: boolean
}) {
  const id = React.useId()

  return (
    <FieldLabel htmlFor={id}>
      <Field
        orientation="horizontal"
        className="items-center"
        data-disabled={disabled || undefined}
      >
        <CardIcon>{icon}</CardIcon>
        <FieldTitle className="flex-1">{title}</FieldTitle>
        <RadioGroupItem value={value} id={id} disabled={disabled} />
      </Field>
    </FieldLabel>
  )
}

/** Back and next, at the end of a step. */
export function StepFooter({
  onBack,
  onNext,
  className,
}: {
  onBack?: () => void
  onNext?: () => void
  className?: string
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      {onBack ? (
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back
        </Button>
      ) : (
        <span />
      )}
      {onNext ? (
        <Button onClick={onNext}>
          Next
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      ) : null}
    </div>
  )
}
