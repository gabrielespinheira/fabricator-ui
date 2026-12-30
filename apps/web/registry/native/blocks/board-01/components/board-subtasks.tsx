import * as React from "react"
import { View } from "react-native"

import {
  type BoardSubtask,
  createBoardId,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { Input } from "@/registry/native/ui/input"
import { RecordViewSection } from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"

/** The steps inside a ticket: ticked off, and added in place. */
export function BoardSubtasks({
  subtasks,
  onSubtasksChange,
}: {
  subtasks: readonly BoardSubtask[]
  onSubtasksChange: (subtasks: BoardSubtask[]) => void
}) {
  const [title, setTitle] = React.useState("")
  const done = subtasks.filter(({ isDone }) => isDone).length

  function add() {
    if (!title.trim()) return
    onSubtasksChange([
      ...subtasks,
      { id: createBoardId(), title: title.trim(), isDone: false },
    ])
    setTitle("")
  }

  return (
    <RecordViewSection
      title={
        subtasks.length ? `Sub-tasks ${done}/${subtasks.length}` : "Sub-tasks"
      }
    >
      {subtasks.length > 0 ? (
        <View>
          {subtasks.map((subtask) => (
            <View
              key={subtask.id}
              className="min-h-(--density-32) flex-row items-center gap-(--density-12)"
            >
              <Checkbox
                accessibilityLabel={subtask.title}
                checked={subtask.isDone}
                onCheckedChange={(isDone) =>
                  onSubtasksChange(
                    subtasks.map((entry) =>
                      entry.id === subtask.id ? { ...entry, isDone } : entry
                    )
                  )
                }
              />
              <Text
                tone={subtask.isDone ? "muted" : "default"}
                className={subtask.isDone ? "shrink line-through" : "shrink"}
              >
                {subtask.title}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Input
        accessibilityLabel="New sub-task"
        placeholder="Add a sub-task"
        returnKeyType="done"
        // The field stays for the next one.
        submitBehavior="submit"
        value={title}
        onChangeText={setTitle}
        onSubmitEditing={add}
      />
    </RecordViewSection>
  )
}
