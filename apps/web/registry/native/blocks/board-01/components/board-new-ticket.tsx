import * as React from "react"

import {
  BOARD_FORM_PROPERTIES,
  type BoardProject,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import { type BoardTicketDraft } from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import {
  BoardDialog,
  BoardDialogBody,
  BoardDialogFooter,
} from "@/registry/native/blocks/board-01/components/board-controls"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  type PropertyDefinition,
  PropertyList,
} from "@/registry/native/ui/properties"
import { Switch } from "@/registry/native/ui/switch"
import { Textarea } from "@/registry/native/ui/textarea"

/** A ticket from its title and a few choices. */
export function BoardNewTicket({
  open,
  onOpenChange,
  project,
  properties,
  initialValues,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BoardProject
  properties: readonly PropertyDefinition[]
  initialValues: BoardTicketDraft["values"]
  onCreate: (draft: BoardTicketDraft) => void
}) {
  const { size } = useAppShell()
  return (
    <BoardDialog
      open={open}
      onOpenChange={onOpenChange}
      title="New ticket"
      description={`In ${project.name}`}
    >
      <BoardTicketForm
        properties={properties}
        initialValues={initialValues}
        // A phone's drawer is swiped away, which leaves the line to the task.
        hasCancel={size !== "phone"}
        onCreate={onCreate}
        onClose={() => onOpenChange(false)}
      />
    </BoardDialog>
  )
}

function BoardTicketForm({
  properties,
  initialValues,
  hasCancel,
  onCreate,
  onClose,
}: {
  properties: readonly PropertyDefinition[]
  initialValues: BoardTicketDraft["values"]
  hasCancel: boolean
  onCreate: (draft: BoardTicketDraft) => void
  onClose: () => void
}) {
  const titleRef = React.useRef<React.ComponentRef<typeof Input>>(null)
  const [title, setTitle] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [values, setValues] = React.useState(initialValues)
  const [error, setError] = React.useState("")
  const [isAnother, setIsAnother] = React.useState(false)

  function submit() {
    if (!title.trim()) {
      setError("Give the ticket a title.")
      titleRef.current?.focus()
      return
    }
    onCreate({
      title: title.trim(),
      description: description.trim(),
      values,
    })
    if (!isAnother) {
      onClose()
      return
    }
    // The choices stay for the next one.
    setTitle("")
    setDescription("")
    titleRef.current?.focus()
  }

  return (
    <>
      <BoardDialogBody>
        <FieldGroup>
          <Field data-invalid={error !== ""}>
            <FieldLabel>Title</FieldLabel>
            <Input
              ref={titleRef}
              autoFocus
              autoComplete="off"
              placeholder="What needs to happen?"
              value={title}
              onChangeText={(next) => {
                setTitle(next)
                setError("")
              }}
            />
            {error ? <FieldError>{error}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel>Description</FieldLabel>
            <Textarea
              placeholder="Context, steps or a link"
              className="max-h-48 min-h-20"
              value={description}
              onChangeText={setDescription}
            />
          </Field>
          <PropertyList
            properties={properties.filter((property) =>
              BOARD_FORM_PROPERTIES.includes(property.id)
            )}
            getValue={(propertyId) => values[propertyId]}
            onValueChange={(propertyId, value) =>
              setValues((current) => ({ ...current, [propertyId]: value }))
            }
          />
        </FieldGroup>
      </BoardDialogBody>
      <BoardDialogFooter>
        <Field orientation="horizontal" className="w-auto min-w-0 flex-1">
          <Switch
            size="sm"
            checked={isAnother}
            onCheckedChange={setIsAnother}
          />
          <FieldLabel>Create another</FieldLabel>
        </Field>
        {hasCancel ? (
          <Button variant="ghost" onPress={onClose}>
            Cancel
          </Button>
        ) : null}
        <Button onPress={submit}>Create ticket</Button>
      </BoardDialogFooter>
    </>
  )
}
