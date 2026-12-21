// Renaming and deleting a chat.
import * as React from "react"
import { Trash2Icon } from "@fabricator-ui/icons-react-native"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import { Field, FieldError } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { TextStyle } from "@/registry/native/ui/text"

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
}

function AssistantRenameDialog({
  open,
  onOpenChange,
  title,
  onRename,
}: DialogProps & { onRename: (title: string) => void }) {
  const [name, setName] = React.useState(title)
  const [error, setError] = React.useState<string>()
  // Each opening starts from the chat's name, as the website's form does.
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName(title)
      setError(undefined)
    }
  }

  const submit = () => {
    const next = name.trim()
    if (!next) {
      setError("Enter a name for the chat.")
      return
    }
    onRename(next)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-96">
        <DialogHeader>
          <DialogTitle>Rename chat</DialogTitle>
          <DialogDescription>
            The name shows in your chat history.
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={error ? true : undefined}>
          <Input
            type="text"
            accessibilityLabel="Name"
            value={name}
            onChangeText={(text) => {
              setName(text)
              if (error) setError(undefined)
            }}
            autoComplete="off"
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={submit}
            aria-invalid={error ? true : undefined}
          />
          <FieldError>{error}</FieldError>
        </Field>
        <DialogFooter>
          <Button variant="outline" onPress={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onPress={submit}>Rename</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AssistantDeleteDialog({
  open,
  onOpenChange,
  title,
  onDelete,
}: DialogProps & { onDelete: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10">
            <TextStyle className="text-destructive-text">
              <Trash2Icon />
            </TextStyle>
          </AlertDialogMedia>
          <AlertDialogTitle>Delete “{title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            The chat and the files in it are deleted for good.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onPress={() => {
              onDelete()
              onOpenChange(false)
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export type AssistantChatDialog = {
  kind: "rename" | "delete"
  chatId: string
  title: string
  open: boolean
}

export function AssistantChatDialogs({
  dialog,
  onClose,
  onRename,
  onDelete,
}: {
  dialog: AssistantChatDialog
  onClose: () => void
  onRename: (title: string) => void
  onDelete: () => void
}) {
  const close = (open: boolean) => {
    if (!open) onClose()
  }
  return (
    <>
      <AssistantRenameDialog
        open={dialog.open && dialog.kind === "rename"}
        onOpenChange={close}
        title={dialog.title}
        onRename={onRename}
      />
      <AssistantDeleteDialog
        open={dialog.open && dialog.kind === "delete"}
        onOpenChange={close}
        title={dialog.title}
        onDelete={onDelete}
      />
    </>
  )
}
