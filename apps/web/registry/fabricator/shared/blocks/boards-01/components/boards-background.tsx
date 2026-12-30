"use client"

import * as React from "react"

import { BoardsDialog } from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { BACKGROUNDS } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"

const CHOICES = [
  ...BACKGROUNDS,
  { id: null, name: "No picture", thumbnail: undefined },
]

/** The pictures, as one choice. */
function BoardsPictures({
  value,
  onValueChange,
}: {
  value: string | null
  onValueChange: (value: string | null) => void
}) {
  const name = React.useId()
  return (
    <fieldset className="grid min-w-0 grid-cols-3 gap-(--density-8)">
      <legend className="sr-only">Picture</legend>
      {CHOICES.map((choice) => (
        <label
          key={choice.name}
          className="group/picture relative cursor-default"
        >
          <input
            type="radio"
            name={name}
            className="peer absolute inset-0 size-full appearance-none rounded-(--radius-control) outline-none"
            checked={value === choice.id}
            onChange={() => onValueChange(choice.id)}
          />
          <span className="pointer-events-none flex aspect-8/5 items-center justify-center overflow-hidden rounded-(--radius-control) bg-hover ring-offset-2 ring-offset-popover transition-shadow duration-feedback ease-feedback peer-checked:ring-2 peer-checked:ring-primary-mark peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
            {choice.thumbnail ? (
              <img
                src={choice.thumbnail}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <span aria-hidden className="type-sm text-muted-foreground">
                None
              </span>
            )}
          </span>
          <span className="sr-only">{choice.name}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** Another picture behind a board. The board shows it as it's picked. */
export function BoardsPictureDialog({
  open,
  onOpenChange,
  value,
  onValueChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: string | null
  onValueChange: (value: string | null) => void
}) {
  return (
    <BoardsDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Change picture"
      description="Everyone on the board sees it."
    >
      <BoardsPictures value={value} onValueChange={onValueChange} />
    </BoardsDialog>
  )
}

/** A name and a picture are all a board needs to start. */
export function BoardsNewDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (name: string, backgroundId: string | null) => void
}) {
  return (
    <BoardsDialog
      open={open}
      onOpenChange={onOpenChange}
      title="New board"
      description="It starts with three columns. Rename or add to them any time."
    >
      <BoardsNewForm
        onCreate={(name, backgroundId) => {
          onOpenChange(false)
          onCreate(name, backgroundId)
        }}
      />
    </BoardsDialog>
  )
}

function BoardsNewForm({
  onCreate,
}: {
  onCreate: (name: string, backgroundId: string | null) => void
}) {
  const id = React.useId()
  const nameRef = React.useRef<HTMLInputElement>(null)
  const [name, setName] = React.useState("")
  const [error, setError] = React.useState("")
  const [backgroundId, setBackgroundId] = React.useState<string | null>(
    BACKGROUNDS[4]?.id ?? null
  )
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (name.trim()) {
          onCreate(name.trim(), backgroundId)
          return
        }
        setError("Give the board a name.")
        nameRef.current?.focus()
      }}
    >
      <FieldGroup>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor={id}>Name</FieldLabel>
          <Input
            ref={nameRef}
            id={id}
            autoFocus
            autoComplete="off"
            placeholder="What is it for?"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setError("")
            }}
          />
          <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
        <BoardsPictures value={backgroundId} onValueChange={setBackgroundId} />
        <Button type="submit" className="sm:self-end">
          Create board
        </Button>
      </FieldGroup>
    </form>
  )
}
