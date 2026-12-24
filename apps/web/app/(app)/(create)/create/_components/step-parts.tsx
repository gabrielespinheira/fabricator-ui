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

/** A question on a step: a legend, a hint and its answers. */
export function StepSection({
  title,
  description,
  children,
}: {
  title: string
  description?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <FieldSet className="min-w-0 gap-3">
      <FieldLegend className="text-[15px] font-semibold">{title}</FieldLegend>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {children}
    </FieldSet>
  )
}

/** A card's icon, in a soft square. */
export function CardIcon({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg]:size-4.5 [&>svg[fill=none][stroke=currentColor]]:size-(--density-icon-18) [&>svg[fill=none][stroke=currentColor]]:[stroke-width:var(--density-icon-stroke-18)]">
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
  example,
}: {
  value: string
  title: string
  description?: string
  icon?: React.ReactNode
  disabled?: boolean
  /** Marks an answer whose API may still change. */
  isBeta?: boolean
  /** A snippet that shows what the answer means in a project; newlines are kept. */
  example?: string
}) {
  const id = React.useId()

  return (
    <FieldLabel htmlFor={id}>
      {/* With an example, the card's content fills its height so examples
          share a baseline across a row of cards. */}
      <Field
        orientation="horizontal"
        className={cn("items-start", example && "flex-1")}
        data-disabled={disabled || undefined}
      >
        {icon ? <CardIcon>{icon}</CardIcon> : null}
        <FieldContent className={example ? "self-stretch" : undefined}>
          <FieldTitle>
            {title}
            {isBeta ? <Badge variant="outline">Beta</Badge> : null}
          </FieldTitle>
          {description ? <CardHint>{description}</CardHint> : null}
          {example ? (
            <code className="mt-auto pt-2 font-mono text-xs/relaxed wrap-anywhere whitespace-pre-wrap text-foreground/75">
              {example}
            </code>
          ) : null}
        </FieldContent>
        <RadioGroupItem value={value} id={id} disabled={disabled} />
      </Field>
    </FieldLabel>
  )
}

/** One of several answers that can all be true, as a card. */
export function CheckCard({
  title,
  description,
  icon,
  checked,
  disabled,
  onCheckedChange,
}: {
  title: string
  description?: string
  icon?: React.ReactNode
  checked: boolean
  disabled?: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const id = React.useId()

  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal" className="items-start">
        {icon ? <CardIcon>{icon}</CardIcon> : null}
        <FieldContent>
          <FieldTitle>{title}</FieldTitle>
          {description ? <CardHint>{description}</CardHint> : null}
        </FieldContent>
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
  description,
  icon,
  disabled,
}: {
  value: string
  title: string
  description: string
  icon: React.ReactNode
  disabled?: boolean
}) {
  const id = React.useId()

  return (
    <FieldLabel htmlFor={id}>
      <Field className="gap-2" data-disabled={disabled || undefined}>
        <div className="flex items-center gap-2.5">
          <CardIcon>{icon}</CardIcon>
          <FieldTitle className="flex-1">{title}</FieldTitle>
          <RadioGroupItem value={value} id={id} disabled={disabled} />
        </div>
        <CardHint>{description}</CardHint>
      </Field>
    </FieldLabel>
  )
}

/** Back and next, at the end of a step. */
export function StepFooter({
  onBack,
  onNext,
  nextLabel,
  className,
}: {
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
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
      {onNext && nextLabel ? (
        <Button onClick={onNext}>
          {nextLabel}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      ) : null}
    </div>
  )
}
