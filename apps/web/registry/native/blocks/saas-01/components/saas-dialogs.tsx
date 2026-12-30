import * as React from "react"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  createId,
  createTicket,
  ME,
  type SaasMail,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { Textarea } from "@/registry/native/ui/textarea"

type DialogProps = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

type NameFormProps = {
  title: string
  label: string
  placeholder: string
  submitLabel: string
  /** Returns what is wrong with the name, or nothing once it is saved. */
  onSubmit: (name: string) => string | undefined
}

/** One line is enough to start a ticket; the rest is set on the board. */
export function SaasNameDialog({
  isOpen,
  onOpenChange,
  ...form
}: DialogProps & NameFormProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <NameForm {...form} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** Mounted with the dialog, so it opens empty every time. */
function NameForm({
  title,
  label,
  placeholder,
  submitLabel,
  onSubmit,
  onDone,
}: NameFormProps & { onDone: () => void }) {
  const [name, setName] = React.useState("")
  const [error, setError] = React.useState<string>()

  const submit = () => {
    const problem = name.trim()
      ? onSubmit(name.trim())
      : `Write a ${label.toLowerCase()} first`
    setError(problem)
    if (!problem) onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <Field data-invalid={error !== undefined}>
        <FieldLabel>{label}</FieldLabel>
        <Input
          autoFocus
          autoComplete="off"
          placeholder={placeholder}
          returnKeyType="done"
          submitBehavior="submit"
          value={name}
          onChangeText={(next) => {
            setName(next)
            setError(undefined)
          }}
          onSubmitEditing={submit}
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button onPress={submit}>{submitLabel}</Button>
      </DialogFooter>
    </>
  )
}

export function SaasNewTicket(props: DialogProps) {
  const { state, dispatch, open } = useSaas()

  return (
    <SaasNameDialog
      {...props}
      title="New ticket"
      label="Title"
      placeholder="What needs to be done?"
      submitLabel="Create ticket"
      onSubmit={(title) => {
        const ticket = createTicket(state, title)
        dispatch({
          type: "tickets",
          change: (tickets) => [ticket, ...tickets],
        })
        open("board")
        notifySaas(`${ticket.id} created in Planned`)
        return undefined
      }}
    />
  )
}

/** A new mail. It lists itself in the inbox, so the sample shows it went. */
export function SaasMailCompose({ isOpen, onOpenChange }: DialogProps) {
  const { dispatch } = useSaas()
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <MailForm
          onSend={(mail) => {
            dispatch({ type: "mail-send", mail })
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

/** A dialog draws outside the store's provider, so the form hands its mail up. */
function MailForm({ onSend }: { onSend: (mail: SaasMail) => void }) {
  const [to, setTo] = React.useState("")
  const [subject, setSubject] = React.useState("")
  const [text, setText] = React.useState("")
  const [errors, setErrors] = React.useState<{ to?: string; text?: string }>({})
  const subjectRef = React.useRef<React.ComponentRef<typeof Input>>(null)
  const textRef = React.useRef<React.ComponentRef<typeof Textarea>>(null)

  const send = () => {
    const problems = {
      to: to.trim() ? undefined : "Write who it is for",
      text: text.trim() ? undefined : "Write a message first",
    }
    setErrors(problems)
    if (problems.to || problems.text) return
    onSend({
      id: createId("mail"),
      from: `To ${to.trim()}`,
      personId: ME,
      subject: subject.trim() || "No subject",
      time: "Now",
      paragraphs: [text.trim()],
      isUnread: false,
      isArchived: false,
      replies: [],
    })
    notifySaas(`Sent to ${to.trim()}`)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>New mail</DialogTitle>
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={errors.to !== undefined}>
          <FieldLabel>To</FieldLabel>
          <Input
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="Name or email"
            returnKeyType="next"
            submitBehavior="submit"
            value={to}
            onChangeText={(next) => {
              setTo(next)
              setErrors((current) => ({ ...current, to: undefined }))
            }}
            onSubmitEditing={() => subjectRef.current?.focus()}
          />
          {errors.to ? <FieldError>{errors.to}</FieldError> : null}
        </Field>
        <Field>
          <FieldLabel>Subject</FieldLabel>
          <Input
            ref={subjectRef}
            autoComplete="off"
            returnKeyType="next"
            submitBehavior="submit"
            value={subject}
            onChangeText={setSubject}
            onSubmitEditing={() => textRef.current?.focus()}
          />
        </Field>
        <Field data-invalid={errors.text !== undefined}>
          <FieldLabel>Message</FieldLabel>
          <Textarea
            ref={textRef}
            className="max-h-40 min-h-24"
            value={text}
            onChangeText={(next) => {
              setText(next)
              setErrors((current) => ({ ...current, text: undefined }))
            }}
          />
          {errors.text ? <FieldError>{errors.text}</FieldError> : null}
        </Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button onPress={send}>Send</Button>
      </DialogFooter>
    </>
  )
}
