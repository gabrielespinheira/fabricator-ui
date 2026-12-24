import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ScanSearchIcon } from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"

import { Button } from "@/registry/native/ui/button"
import {
  Message,
  MessageContent,
  MessageMention,
} from "@/registry/native/ui/message"
import {
  MessageResponse,
  type MessageResponseMention,
} from "@/registry/native/ui/message-response"

const REPLY = `The tax is applied twice: \`applyTax\` runs in @checkout.ts and again in \`src/cart/totals.ts\`. I followed /review and made three changes:

1. Removed the second call from \`src/cart/totals.ts\`.
2. Added a regression test.
3. Rounded once, at the end, so cents never drift.

\`\`\`ts
const total = round(applyTax(sum(cart.items), cart.region))
\`\`\`

All 48 tests pass. Want me to open a pull request?`

const KNOWN = new Set(["@checkout.ts", "/review", "src/cart/totals.ts"])

function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

function renderMention(mention: MessageResponseMention) {
  return (
    <MessageMention
      kind={mention.kind}
      sigil={mention.sigil}
      icon={
        mention.sigil === "/" ? (
          <ScanSearchIcon />
        ) : (
          <FileTypeIcon name={mention.name} kind="file" size={16} />
        )
      }
    >
      {mention.label}
    </MessageMention>
  )
}

const CHUNK = 6
const THINKING_MS = 900

function StreamingReply() {
  const [run, setRun] = React.useState(0)
  const [length, setLength] = React.useState(0)

  React.useEffect(() => {
    setLength(0)
    let timer: ReturnType<typeof setInterval> | undefined
    const start = setTimeout(() => {
      timer = setInterval(() => {
        setLength((value) => {
          if (value + CHUNK >= REPLY.length) clearInterval(timer)
          return Math.min(value + CHUNK, REPLY.length)
        })
      }, 40)
    }, THINKING_MS)
    return () => {
      clearTimeout(start)
      clearInterval(timer)
    }
  }, [run])

  const isDone = length >= REPLY.length
  return (
    <>
      <Message className="min-h-96">
        <MessageContent>
          <MessageResponse
            streaming={!isDone}
            mentions={["@", "/"]}
            isKnownMention={isKnownMention}
            renderMention={renderMention}
          >
            {REPLY.slice(0, length)}
          </MessageResponse>
        </MessageContent>
      </Message>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!isDone}
        onPress={() => setRun((value) => value + 1)}
      >
        Replay
      </Button>
    </>
  )
}

function MessageResponseExample() {
  return (
    <ExampleWrapper>
      <Example title="Reply" className="items-stretch">
        <Message>
          <MessageContent>
            <MessageResponse
              mentions={["@", "/"]}
              isKnownMention={isKnownMention}
              renderMention={renderMention}
            >
              {REPLY}
            </MessageResponse>
          </MessageContent>
        </Message>
      </Example>
      <Example title="Streaming" className="items-stretch">
        <StreamingReply />
      </Example>
      <Example title="Thinking and empty" className="items-stretch">
        <Message>
          <MessageContent>
            <MessageResponse streaming>{""}</MessageResponse>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageResponse>{""}</MessageResponse>
          </MessageContent>
        </Message>
      </Example>
    </ExampleWrapper>
  )
}

export { MessageResponseExample }
