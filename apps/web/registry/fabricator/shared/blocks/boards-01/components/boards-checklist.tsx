"use client"

import * as React from "react"

import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import {
  type ChecklistItem,
  countDone,
  createId,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import { Input } from "@/registry/bases/__base__/ui/input"
import { Progress } from "@/registry/bases/__base__/ui/progress"
import { RecordViewSection } from "@/registry/bases/__base__/ui/record-view"

/** The steps inside a card. The card on the board counts them as they're ticked. */
export function BoardsChecklist({
  checklist,
  onChecklistChange,
}: {
  checklist: readonly ChecklistItem[]
  onChecklistChange: (checklist: readonly ChecklistItem[]) => void
}) {
  const [draft, setDraft] = React.useState("")
  const addRef = React.useRef<HTMLInputElement>(null)
  const done = countDone(checklist)

  /** One item, or one for each line of a pasted list. */
  function add(text: string) {
    const items = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ id: createId(), text: line, isDone: false }))
    if (items.length > 0) onChecklistChange([...checklist, ...items])
  }

  const change = (id: string, update: Partial<ChecklistItem>) =>
    onChecklistChange(
      checklist.map((item) => (item.id === id ? { ...item, ...update } : item))
    )

  const remove = (id: string) =>
    onChecklistChange(checklist.filter((item) => item.id !== id))

  return (
    <RecordViewSection title="Checklist">
      {checklist.length > 0 && (
        <>
          <div className="flex items-center gap-(--density-12)">
            <Progress
              aria-label="Checklist"
              value={(done / checklist.length) * 100}
              className="flex-1"
            />
            <span className="type-sm text-muted-foreground tabular-nums">
              {done} of {checklist.length}
            </span>
          </div>
          <ul className="flex flex-col">
            {checklist.map((item) => (
              <li
                key={item.id}
                className="group/step flex min-h-(--density-36) items-start gap-(--density-4)"
              >
                <span className="flex h-(--density-36) shrink-0 items-center">
                  <Checkbox
                    aria-label={item.text}
                    checked={item.isDone}
                    onCheckedChange={(isDone) => change(item.id, { isDone })}
                  />
                </span>
                <textarea
                  key={item.text}
                  rows={1}
                  aria-label={`Edit ${item.text}`}
                  data-done={item.isDone || undefined}
                  className="field-sizing-content min-w-0 flex-1 resize-none rounded-(--radius-control) bg-transparent px-(--density-8) py-[calc((var(--density-36)-1lh)/2)] type-base outline-none focus-visible:bg-hover focus-visible:ring-1 focus-visible:ring-foreground/50 data-done:text-muted-foreground data-done:line-through"
                  defaultValue={item.text}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return
                    if (event.key === "Escape") {
                      event.stopPropagation()
                      event.currentTarget.value = item.text
                    } else if (event.key !== "Enter") return
                    event.preventDefault()
                    event.currentTarget.blur()
                  }}
                  onBlur={(event) => {
                    const text = event.target.value.trim()
                    if (!text) remove(item.id)
                    else if (text !== item.text) change(item.id, { text })
                  }}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${item.text}`}
                  className="mt-(--density-2) text-muted-foreground opacity-0 group-focus-within/step:opacity-100 group-hover/step:opacity-100 focus-visible:opacity-100"
                  // Pressing it would otherwise save the text it's about to lose.
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => {
                    remove(item.id)
                    addRef.current?.focus({ preventScroll: true })
                  }}
                >
                  {boardsIcons.remove}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          add(draft)
          setDraft("")
        }}
      >
        <Input
          ref={addRef}
          aria-label="New checklist item"
          placeholder={
            checklist.length > 0 ? "Add an item" : "Add a first step"
          }
          autoComplete="off"
          enterKeyHint="next"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onPaste={(event) => {
            const text = event.clipboardData.getData("text/plain")
            if (!text.trim().includes("\n")) return
            event.preventDefault()
            add(text)
          }}
        />
      </form>
    </RecordViewSection>
  )
}
