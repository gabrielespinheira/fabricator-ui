"use client"

import * as React from "react"

import {
  notifySaas,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { ME } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"

/** One line is enough to start a ticket; the rest is set on the board. */
export function SaasNameDialog({
  isOpen,
  onOpenChange,
  title,
  label,
  placeholder,
  submitLabel,
  onSubmit,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  title: string
  label: string
  placeholder: string
  submitLabel: string
  /** Returns what is wrong with the name, or nothing once it is saved. */
  onSubmit: (name: string) => string | undefined
}) {
  const id = React.useId()
  const [error, setError] = React.useState<string>()

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        setError(undefined)
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          className="contents"
          onSubmit={(event) => {
            event.preventDefault()
            const name = String(
              new FormData(event.currentTarget).get("name")
            ).trim()
            const problem = name
              ? onSubmit(name)
              : `Write a ${label.toLowerCase()} first`
            setError(problem)
            if (!problem) onOpenChange(false)
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
              id={id}
              name="name"
              autoComplete="off"
              placeholder={placeholder}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={() => setError(undefined)}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit">{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function SaasNewTicket({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const { state, dispatch, open } = useSaas()

  return (
    <SaasNameDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="New ticket"
      label="Title"
      placeholder="What needs to be done?"
      submitLabel="Create ticket"
      onSubmit={(title) => {
        const last = Math.max(
          ...state.tickets.map(({ id }) => Number(id.split("-")[1]))
        )
        const id = `ACME-${last + 1}`
        dispatch({
          type: "tickets",
          change: (tickets) => [
            {
              id,
              title,
              status: "planned",
              priority: "medium",
              assignee: ME,
              labels: [],
              due: state.today,
            },
            ...tickets,
          ],
        })
        open("board")
        notifySaas(`${id} created in Planned`)
        return undefined
      }}
    />
  )
}

type MailErrors = { to?: string; text?: string }

/** A new mail. It lists itself in the inbox, so the sample shows it went. */
export function SaasMailCompose({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const { dispatch } = useSaas()
  const id = React.useId()
  const [errors, setErrors] = React.useState<MailErrors>({})

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        setErrors({})
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <form
          noValidate
          className="contents"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const read = (name: string) => String(data.get(name)).trim()
            const problems: MailErrors = {
              to: read("to") ? undefined : "Write who it is for",
              text: read("text") ? undefined : "Write a message first",
            }
            setErrors(problems)
            if (problems.to || problems.text) return
            dispatch({
              type: "mail-send",
              mail: {
                id: crypto.randomUUID(),
                from: `To ${read("to")}`,
                personId: ME,
                subject: read("subject") || "No subject",
                time: "Now",
                paragraphs: [read("text")],
                isUnread: false,
                isArchived: false,
                replies: [],
              },
            })
            notifySaas(`Sent to ${read("to")}`)
            onOpenChange(false)
          }}
        >
          <DialogHeader>
            <DialogTitle>New mail</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={errors.to ? true : undefined}>
              <FieldLabel htmlFor={`${id}-to`}>To</FieldLabel>
              <Input
                id={`${id}-to`}
                name="to"
                autoComplete="off"
                placeholder="Name or email"
                aria-invalid={errors.to ? true : undefined}
                aria-describedby={errors.to ? `${id}-to-error` : undefined}
              />
              {errors.to && (
                <FieldError id={`${id}-to-error`}>{errors.to}</FieldError>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-subject`}>Subject</FieldLabel>
              <Input id={`${id}-subject`} name="subject" autoComplete="off" />
            </Field>
            <Field data-invalid={errors.text ? true : undefined}>
              <FieldLabel htmlFor={`${id}-text`}>Message</FieldLabel>
              <Textarea
                id={`${id}-text`}
                name="text"
                rows={6}
                aria-invalid={errors.text ? true : undefined}
                aria-describedby={errors.text ? `${id}-text-error` : undefined}
              />
              {errors.text && (
                <FieldError id={`${id}-text-error`}>{errors.text}</FieldError>
              )}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit">Send</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
