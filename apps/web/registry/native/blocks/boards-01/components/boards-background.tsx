import * as React from "react"
import { Image, Pressable, View } from "react-native"

import { BACKGROUNDS } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import { BoardsDialog } from "@/registry/native/blocks/boards-01/components/boards-controls"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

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
  return (
    <View
      role="radiogroup"
      accessibilityLabel="Picture"
      className="-m-(--density-2) flex-row flex-wrap"
    >
      {CHOICES.map((choice) => (
        <Pressable
          key={choice.name}
          accessibilityRole="radio"
          accessibilityLabel={choice.name}
          accessibilityState={{ checked: value === choice.id }}
          onPress={() => onValueChange(choice.id)}
          data-checked={value === choice.id}
          className="corner-curve w-1/3 rounded-[calc(var(--radius-control)+4px)] border-2 border-transparent p-0.5 data-[checked=true]:border-primary-mark"
        >
          <View className="corner-curve aspect-8/5 items-center justify-center overflow-hidden rounded-(--radius-control) bg-hover">
            {choice.thumbnail ? (
              <Image
                source={{ uri: choice.thumbnail }}
                resizeMode="cover"
                className="absolute inset-0 size-full"
              />
            ) : (
              <Text variant="sm" tone="muted">
                None
              </Text>
            )}
          </View>
        </Pressable>
      ))}
    </View>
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
  const nameRef = React.useRef<React.ComponentRef<typeof Input>>(null)
  const [name, setName] = React.useState("")
  const [error, setError] = React.useState("")
  const [backgroundId, setBackgroundId] = React.useState<string | null>(
    BACKGROUNDS[4]?.id ?? null
  )

  function submit() {
    if (name.trim()) {
      onCreate(name.trim(), backgroundId)
      return
    }
    setError("Give the board a name.")
    nameRef.current?.focus()
  }

  return (
    <FieldGroup>
      <Field data-invalid={error !== ""}>
        <FieldLabel>Name</FieldLabel>
        <Input
          ref={nameRef}
          autoComplete="off"
          placeholder="What is it for?"
          returnKeyType="done"
          submitBehavior="submit"
          value={name}
          onChangeText={(next) => {
            setName(next)
            setError("")
          }}
          onSubmitEditing={submit}
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      <BoardsPictures value={backgroundId} onValueChange={setBackgroundId} />
      <Button onPress={submit}>Create board</Button>
    </FieldGroup>
  )
}
