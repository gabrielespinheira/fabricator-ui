// A card written where it will live. Done adds it and starts the next, so a
// list of cards is typed without leaving the keyboard.
import * as React from "react"
import { View } from "react-native"

import { Input } from "@/registry/native/ui/input"

function KanbanComposer({
  label,
  placeholder,
  onCreate,
  onClose,
}: {
  label: string
  placeholder?: string
  onCreate: (title: string) => void
  onClose: () => void
}) {
  const [title, setTitle] = React.useState("")
  function commit() {
    const name = title.trim()
    setTitle("")
    if (name) onCreate(name)
    return !!name
  }
  return (
    <View data-slot="kanban-composer" className="cn-kanban-composer">
      <Input
        autoFocus
        accessibilityLabel={label}
        placeholder={placeholder}
        value={title}
        submitBehavior="submit"
        onChangeText={setTitle}
        onSubmitEditing={() => {
          if (!commit()) onClose()
        }}
        onBlur={() => {
          commit()
          onClose()
        }}
      />
    </View>
  )
}

export { KanbanComposer }
