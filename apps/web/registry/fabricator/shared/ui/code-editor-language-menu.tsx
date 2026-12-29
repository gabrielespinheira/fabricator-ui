"use client"

// The list of languages, searched by name, alias or file extension. It loads
// with the first press of the button it hangs from.

import * as React from "react"

import { findLanguages } from "@/registry/bases/__base__/lib/code-editor-model"
import type { CodeLanguage } from "@/registry/bases/__base__/lib/code-editor-types"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/bases/__base__/ui/combobox"

function CodeEditorLanguageMenu({
  languages,
  current,
  anchor,
  open,
  onOpenChange,
  onPick,
}: {
  languages: readonly CodeLanguage[]
  /** The label of the one in use. */
  current: string
  /** The button it hangs from, which focus goes back to. */
  anchor: React.RefObject<HTMLButtonElement | null>
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (name: string) => void
}) {
  const [search, setSearch] = React.useState("")
  // The press that loads the list also asks for it open. It has to be drawn
  // shut first: a list born open doesn't scroll to the language in use.
  const [isDrawn, setIsDrawn] = React.useState(false)
  React.useEffect(() => setIsDrawn(true), [])
  const found = React.useMemo(
    () => findLanguages(languages, search),
    [languages, search]
  )
  return (
    <Combobox
      items={languages}
      filteredItems={found}
      value={languages.find(({ label }) => label === current) ?? null}
      onValueChange={(language: CodeLanguage | null) => {
        if (language) onPick(language.name)
      }}
      inputValue={search}
      onInputValueChange={setSearch}
      open={open && isDrawn}
      onOpenChange={(isOpen, { event }) => {
        // The button closes it with its own press.
        const { target } = event
        if (target instanceof Node && anchor.current?.contains(target)) return
        onOpenChange(isOpen)
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setSearch("")
      }}
      autoHighlight
    >
      <ComboboxContent
        anchor={anchor}
        side="top"
        align="end"
        finalFocus={anchor}
        aria-label="Language"
        className="cn-code-editor-language-menu"
      >
        <ComboboxInput showTrigger={false} placeholder="Search languages" />
        <ComboboxEmpty>No languages found.</ComboboxEmpty>
        <ComboboxList>
          {(language: CodeLanguage) => (
            <ComboboxItem key={language.name} value={language}>
              {language.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

export { CodeEditorLanguageMenu }
