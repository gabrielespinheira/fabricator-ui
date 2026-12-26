import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/styles/base-fabricator/ui/syntax-highlight"

export function SyntaxHighlightPlain() {
  return (
    <dl className="grid w-full max-w-md gap-(--density-gap-8) rounded-xl bg-muted p-3 type-xs">
      <div className="grid gap-0.5">
        <dt className="text-muted-foreground">Command</dt>
        <dd className="min-w-0">
          <SyntaxHighlight
            variant="plain"
            code="bun test tests/a11y.test.tsx --reporter=dot"
            language="bash"
          >
            <SyntaxHighlightContent wrap aria-label="Command" />
          </SyntaxHighlight>
        </dd>
      </div>
      <div className="grid gap-0.5">
        <dt className="text-muted-foreground">Directory</dt>
        <dd className="font-mono">~/dev/fabricator-ui</dd>
      </div>
    </dl>
  )
}
