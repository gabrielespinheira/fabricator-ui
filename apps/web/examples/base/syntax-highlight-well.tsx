import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/styles/base-fabricator/ui/syntax-highlight"

const output = `$ bun test registry
bun test v1.3.4

registry/syntax-highlight.test.tsx:
✓ colours every token kind [4.12ms]
✓ wraps long lines at the panel's edge [1.08ms]

 2 pass
 0 fail
Ran 2 tests across 1 file. [38.00ms]`

export function SyntaxHighlightWell() {
  return (
    <SyntaxHighlight
      variant="well"
      code={output}
      language="bash"
      className="w-full max-w-md"
    >
      <SyntaxHighlightContent wrap aria-label="Output" />
      <SyntaxHighlightCopy aria-label="Copy output" />
    </SyntaxHighlight>
  )
}
