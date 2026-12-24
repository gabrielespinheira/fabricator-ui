import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/styles/base-fabricator/ui/syntax-highlight"

const code = `import { useTransition } from "react"
import { Button } from "@/components/ui/button"

export function SaveButton({ onSave }: { onSave: () => Promise<void> }) {
  const [isSaving, startSaving] = useTransition()
  return (
    <Button loading={isSaving} onClick={() => startSaving(onSave)}>
      Save changes
    </Button>
  )
}`

export function SyntaxHighlightHighlightLines() {
  return (
    <SyntaxHighlight
      code={code}
      filename="save-button.tsx"
      className="w-full max-w-2xl"
    >
      <SyntaxHighlightHeader>
        <SyntaxHighlightIcon />
        <SyntaxHighlightTitle />
        <SyntaxHighlightCopy />
      </SyntaxHighlightHeader>
      <SyntaxHighlightContent showLineNumbers highlightLines={[2, [7, 9]]} />
    </SyntaxHighlight>
  )
}
