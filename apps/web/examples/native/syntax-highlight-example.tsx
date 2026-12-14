import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightLanguage,
  SyntaxHighlightTitle,
} from "@/registry/native/ui/syntax-highlight"
import { Text } from "@/registry/native/ui/text"

const badge = `import { cn } from "@/lib/utils"

// Every look lives in the style map.
export function Badge({ className, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn("cn-badge inline-flex", className)}
      {...props}
    />
  )
}`

const manifest = `{
  "name": "acme-dashboard",
  "private": true,
  "dependencies": { "fabricator-ui": "^0.6.0" }
}`

const workflow = `name: CI
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: bun install && bun run test`

const seed = `@dataclass
class Member:
    email: str
    is_admin: bool = False

def seed() -> list[Member]:
    return [Member("gabs@fabricator.dev", True)]`

const patch = `@@ -1,4 +1,4 @@
 {
-  "version": "0.5.1",
+  "version": "0.6.0",
 }`

const message = `const message = "Long lines wrap at the panel's edge instead of scrolling sideways."`

const output = `$ bun test registry
bun test v1.3.4

registry/syntax-highlight.test.tsx:
✓ colours every token kind [4.12ms]
✓ wraps long lines at the panel's edge [1.08ms]

 2 pass
 0 fail
Ran 2 tests across 1 file. [38.00ms]`

const streamed = `import { Button } from "@/components/ui/button"

export function Save({ onSave }: { onSave: () => void }) {
  return <Button onPress={onSave}>Save changes</Button>
}`

const CHUNK = 4
const TICK_MS = 40

function SyntaxHighlightStreaming() {
  const [length, setLength] = React.useState(0)
  const isStreaming = length < streamed.length

  React.useEffect(() => {
    if (!isStreaming) return
    const timeout = setTimeout(
      () => setLength((current) => Math.min(current + CHUNK, streamed.length)),
      TICK_MS
    )
    return () => clearTimeout(timeout)
  }, [isStreaming, length])

  return (
    <View className="items-start gap-3 self-stretch">
      <SyntaxHighlight
        code={streamed.slice(0, length)}
        filename="components/save.tsx"
      >
        <SyntaxHighlightHeader>
          <SyntaxHighlightIcon />
          <SyntaxHighlightTitle />
          <SyntaxHighlightCopy disabled={isStreaming} />
        </SyntaxHighlightHeader>
        <SyntaxHighlightContent streaming={isStreaming} />
      </SyntaxHighlight>
      <Button
        variant="outline"
        size="sm"
        disabled={isStreaming}
        onPress={() => setLength(0)}
      >
        Stream again
      </Button>
    </View>
  )
}

function SyntaxHighlightExample() {
  return (
    <ExampleWrapper>
      <Example title="File">
        <SyntaxHighlight code={badge} filename="components/ui/badge.tsx">
          <SyntaxHighlightHeader>
            <SyntaxHighlightIcon />
            <SyntaxHighlightTitle />
            <SyntaxHighlightCopy />
          </SyntaxHighlightHeader>
          <SyntaxHighlightContent showLineNumbers highlightLines={[[6, 7]]} />
        </SyntaxHighlight>
      </Example>
      <Example title="Languages">
        {[
          { filename: "package.json", code: manifest },
          { filename: ".github/workflows/ci.yml", code: workflow },
          { filename: "seed.py", code: seed },
        ].map((file) => (
          <SyntaxHighlight
            key={file.filename}
            code={file.code}
            filename={file.filename}
          >
            <SyntaxHighlightHeader>
              <SyntaxHighlightIcon />
              <SyntaxHighlightTitle />
              <SyntaxHighlightLanguage />
              <SyntaxHighlightCopy />
            </SyntaxHighlightHeader>
            <SyntaxHighlightContent />
          </SyntaxHighlight>
        ))}
      </Example>
      <Example title="Diff">
        <SyntaxHighlight code={patch} language="diff" filename="package.json">
          <SyntaxHighlightHeader>
            <SyntaxHighlightIcon />
            <SyntaxHighlightTitle />
          </SyntaxHighlightHeader>
          <SyntaxHighlightContent />
        </SyntaxHighlight>
      </Example>
      <Example title="Wrapping">
        <SyntaxHighlight code={message} language="js">
          <SyntaxHighlightContent showLineNumbers wrap />
        </SyntaxHighlight>
      </Example>
      <Example title="Well">
        <SyntaxHighlight variant="well" code={output} language="bash">
          <SyntaxHighlightContent wrap accessibilityLabel="Output" />
          <SyntaxHighlightCopy accessibilityLabel="Copy output" />
        </SyntaxHighlight>
      </Example>
      <Example title="Plain">
        <View className="gap-2 self-stretch rounded-xl bg-muted p-3">
          <View className="gap-0.5">
            <Text className="text-xs text-muted-foreground">Command</Text>
            <SyntaxHighlight
              variant="plain"
              code="bun test tests/a11y.test.tsx --reporter=dot"
              language="bash"
            >
              <SyntaxHighlightContent wrap accessibilityLabel="Command" />
            </SyntaxHighlight>
          </View>
          <View className="gap-0.5">
            <Text className="text-xs text-muted-foreground">Directory</Text>
            <Text className="font-mono text-xs">~/dev/fabricator-ui</Text>
          </View>
        </View>
      </Example>
      <Example title="Streaming">
        <SyntaxHighlightStreaming />
      </Example>
      <Example title="Command">
        <SyntaxHighlight
          code="npx fabricator-ui@latest add syntax-highlight"
          language="bash"
          className="flex-row items-center pe-1"
        >
          <SyntaxHighlightContent className="flex-1" />
          <SyntaxHighlightCopy />
        </SyntaxHighlight>
      </Example>
    </ExampleWrapper>
  )
}

export { SyntaxHighlightExample }
