// The language the file is read in, as a small button that opens the list of
// them. The page knows the languages; the list is the app's own.

import * as React from "react"
import { ChevronDownIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"

import {
  findLanguages,
  pickLanguages,
} from "@/registry/fabricator/shared/lib/code-editor-model"
import type { CodeLanguage } from "@/registry/fabricator/shared/lib/code-editor-types"
import { Button } from "@/registry/native/ui/button"
import { useCodeEditor } from "@/registry/native/ui/code-editor-context"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/native/ui/combobox"
import { Text } from "@/registry/native/ui/text"

type CodeEditorLanguageProps = Omit<
  React.ComponentProps<typeof Button>,
  "children"
> & {
  /** The names to choose from. Default: every language. With one, it's a label. */
  languages?: readonly string[]
}

/**
 * The file's language, and a list to read it in another. It changes the
 * colours, folding, comments and indents; the text stays as it is.
 */
function CodeEditorLanguage({
  languages: names,
  className,
  onPress,
  ...props
}: CodeEditorLanguageProps) {
  const { engine, languageLabel, setLanguage, isDisabled } = useCodeEditor()
  const [isOpen, setIsOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  // Asked for with the first press, then kept for the list's way out.
  const [languages, setLanguages] = React.useState<readonly CodeLanguage[]>([])

  const isLabel = names !== undefined && names.length < 2
  if (isLabel) {
    return (
      <Text data-slot="code-editor-language" className="shrink-0">
        {languageLabel}
      </Text>
    )
  }

  return (
    <>
      <Button
        size="xs"
        variant="ghost"
        disabled={isDisabled}
        accessibilityLabel={`Language: ${languageLabel}`}
        data-slot="code-editor-language"
        className={cn("cn-code-editor-language shrink-0", className)}
        onPress={(event) => {
          onPress?.(event)
          if (!engine) return
          setLanguages(pickLanguages(engine.getLanguages(), names))
          setIsOpen(true)
        }}
        {...props}
      >
        <Text numberOfLines={1} className="cn-code-editor-language-label">
          {languageLabel}
        </Text>
        <ChevronDownIcon data-icon="inline-end" />
      </Button>
      {languages.length > 0 ? (
        <Combobox
          items={languages}
          filteredItems={findLanguages(languages, search)}
          value={languages.find(({ label }) => label === languageLabel) ?? null}
          onValueChange={(language: CodeLanguage | null) => {
            if (language) setLanguage(language.name)
          }}
          inputValue={search}
          onInputValueChange={setSearch}
          open={isOpen}
          onOpenChange={setIsOpen}
        >
          <ComboboxContent aria-label="Language">
            <ComboboxInput placeholder="Search languages" />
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
      ) : null}
    </>
  )
}

export { CodeEditorLanguage }
export type { CodeEditorLanguageProps }
