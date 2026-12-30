import * as React from "react"
import { XIcon } from "@fabricator-ui/icons-react-native"
import { TextInput, View } from "react-native"

import {
  type ChecklistItem,
  countDone,
  createId,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { Button } from "@/registry/native/ui/button"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { Input } from "@/registry/native/ui/input"
import { Progress } from "@/registry/native/ui/progress"
import { RecordViewSection } from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"

/** The steps inside a card. The card on the board counts them as they're ticked. */
export function BoardsChecklist({
  checklist,
  onChecklistChange,
}: {
  checklist: readonly ChecklistItem[]
  onChecklistChange: (checklist: readonly ChecklistItem[]) => void
}) {
  const [draft, setDraft] = React.useState("")
  const done = countDone(checklist)

  const change = (id: string, update: Partial<ChecklistItem>) =>
    onChecklistChange(
      checklist.map((item) => (item.id === id ? { ...item, ...update } : item))
    )

  const remove = (id: string) =>
    onChecklistChange(checklist.filter((item) => item.id !== id))

  function add() {
    if (!draft.trim()) return
    onChecklistChange([
      ...checklist,
      { id: createId(), text: draft.trim(), isDone: false },
    ])
    setDraft("")
  }

  return (
    <RecordViewSection title="Checklist">
      {checklist.length > 0 ? (
        <>
          <View className="flex-row items-center gap-(--density-12)">
            <Progress
              accessibilityLabel="Checklist"
              value={(done / checklist.length) * 100}
              className="flex-1"
            />
            <Text variant="sm" tone="muted" className="tabular-nums">
              {done} of {checklist.length}
            </Text>
          </View>
          <View>
            {checklist.map((item) => (
              <BoardsStep
                key={item.id}
                item={item}
                onChange={(update) => change(item.id, update)}
                onRemove={() => remove(item.id)}
              />
            ))}
          </View>
        </>
      ) : null}
      <Input
        accessibilityLabel="New checklist item"
        placeholder={checklist.length > 0 ? "Add an item" : "Add a first step"}
        returnKeyType="next"
        // The field stays for the next one.
        submitBehavior="submit"
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={add}
      />
    </RecordViewSection>
  )
}

/** One step: ticked, reworded where it's read, or taken out while it's edited. */
function BoardsStep({
  item,
  onChange,
  onRemove,
}: {
  item: ChecklistItem
  onChange: (update: Partial<ChecklistItem>) => void
  onRemove: () => void
}) {
  const [isEditing, setIsEditing] = React.useState(false)
  const draft = React.useRef(item.text)
  const save = React.useEffectEvent(() => {
    const text = draft.current.trim()
    if (!text) onRemove()
    else if (text !== item.text) onChange({ text })
  })
  return (
    <View className="min-h-(--density-40) flex-row items-center gap-(--density-12)">
      <Checkbox
        accessibilityLabel={item.text}
        checked={item.isDone}
        onCheckedChange={(isDone) => onChange({ isDone })}
      />
      <TextInput
        accessibilityLabel={`Edit ${item.text}`}
        defaultValue={item.text}
        multiline
        scrollEnabled={false}
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        selectionColorClassName="accent-primary"
        data-done={item.isDone}
        className="min-w-0 flex-1 p-0 pb-(--density-4) font-sans text-(length:--type-base-size) leading-(--type-base-leading) text-foreground data-[done=true]:text-muted-foreground data-[done=true]:line-through"
        onChangeText={(text) => {
          draft.current = text
        }}
        onFocus={() => setIsEditing(true)}
        onEndEditing={() => {
          setIsEditing(false)
          save()
        }}
      />
      {isEditing ? (
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={`Remove ${item.text}`}
          onPress={() => {
            // The field reports the end of its editing as it goes.
            draft.current = item.text
            onRemove()
          }}
        >
          <XIcon />
        </Button>
      ) : null}
    </View>
  )
}
