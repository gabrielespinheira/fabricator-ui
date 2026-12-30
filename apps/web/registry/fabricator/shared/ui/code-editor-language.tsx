"use client"

// The language the file is read in, as a small button that opens the list of
// them. The list loads when someone reaches for it, so an editor that only
// says "TypeScript" pays for a button.

import * as React from "react"
import { cn } from "cn"

import { pickLanguages } from "@/registry/bases/__base__/lib/code-editor-model"
import { createLoader } from "@/registry/bases/__base__/lib/code-editor-store"
import type { CodeLanguage } from "@/registry/bases/__base__/lib/code-editor-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  useCodeEditor,
  useCodeEditorOptions,
} from "@/registry/bases/__base__/ui/code-editor-context"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const menuLoader = createLoader(
  () => import("@/registry/bases/__base__/ui/code-editor-language-menu")
)

type CodeEditorLanguageProps = Omit<
  React.ComponentProps<typeof Button>,
  "children"
> & {
  /** The names to choose from. Default: every language. With one, it's a label. */
  languages?: readonly string[]
}

/**
 * The file's language, and a menu to read it in another. It changes the
 * colours, folding, comments and indents; the text stays as it is.
 */
function CodeEditorLanguage({
  languages: names,
  className,
  onClick,
  onFocus,
  onPointerEnter,
  ...props
}: CodeEditorLanguageProps) {
  const { languageLabel, setLanguage, isDisabled } = useCodeEditor()
  const { engineModule, highlighter } = useCodeEditorOptions()
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = React.useState(false)
  const [isNeeded, setIsNeeded] = React.useState(false)

  const isLabel = names !== undefined && names.length < 2
  if (isLabel) {
    return (
      <span
        data-slot="code-editor-language"
        className="cn-code-editor-status-item shrink-0"
      >
        {languageLabel}
      </span>
    )
  }

  const prepare = () => setIsNeeded(true)
  return (
    <>
      <Button
        ref={triggerRef}
        size="xs"
        variant="ghost"
        disabled={isDisabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Language: ${languageLabel}`}
        data-slot="code-editor-language"
        className={cn("cn-code-editor-language shrink-0", className)}
        onPointerEnter={(event) => {
          onPointerEnter?.(event)
          prepare()
        }}
        onFocus={(event) => {
          onFocus?.(event)
          prepare()
        }}
        onClick={(event) => {
          onClick?.(event)
          prepare()
          setIsOpen(!isOpen)
        }}
        {...props}
      >
        {languageLabel}
        <IconPlaceholder
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
          data-icon="inline-end"
          aria-hidden
        />
      </Button>
      {isNeeded && engineModule ? (
        <LanguageMenu
          names={names}
          getLanguages={() => engineModule.getLanguages(highlighter)}
          current={languageLabel}
          anchor={triggerRef}
          open={isOpen}
          onOpenChange={setIsOpen}
          onPick={setLanguage}
        />
      ) : null}
    </>
  )
}

function LanguageMenu({
  names,
  getLanguages,
  ...props
}: {
  names: readonly string[] | undefined
  getLanguages: () => CodeLanguage[]
  current: string
  anchor: React.RefObject<HTMLButtonElement | null>
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (name: string) => void
}) {
  const Menu = menuLoader.useModule()?.CodeEditorLanguageMenu
  const [languages] = React.useState(getLanguages)
  return Menu ? (
    <Menu languages={pickLanguages(languages, names)} {...props} />
  ) : null
}

export { CodeEditorLanguage }
export type { CodeEditorLanguageProps }
