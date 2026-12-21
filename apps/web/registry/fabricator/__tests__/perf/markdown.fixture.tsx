import * as React from "react"

import { Markdown } from "@/registry/bases/__base__/ui/markdown"
import { Message, MessageContent } from "@/registry/bases/__base__/ui/message"
import { MessageResponse } from "@/registry/bases/__base__/ui/message-response"

import { mountFixture } from "./mount"

const SECTION = (index: number) => `## Step ${index}: reading the request

The handler takes a **request** and returns a \`Response\`. It reads the body once, checks the [session](https://example.com/session/${index}) and hands the rest to the *router* in \`src/router.ts\`, which @maya wrote with /review, so most of the time goes there.

- Parse the body and reject anything over the limit
- Look the session up in the cache before the database
  - A miss falls through to the store
  - A hit refreshes its expiry
- Hand the request to the router

\`\`\`ts title="handler-${index}.ts"
export async function handle(request: Request) {
  const session = await readSession(request.headers.get("cookie"))
  if (!session) return new Response("Unauthorized", { status: 401 })
  const body = await request.json()
  const route = router.match(new URL(request.url).pathname)
  return route.run({ session, body, attempt: ${index} })
}
\`\`\`

| Stage | Time | Share |
| --- | ---: | ---: |
| Parse | ${index + 2} ms | 8% |
| Session | ${index + 5} ms | 21% |
| Router | ${index + 30} ms | 71% |

1. Measure the route on its own
2. Cache what the session lookup returns
3. Stream the response when it is large

`

// About 20,000 characters of a reply: prose, lists, code and tables.
const REPLY = Array.from({ length: 20 }, (_, index) => SECTION(index + 1))
  .join("")
  .slice(0, 20000)

function Reply() {
  const [length, setLength] = React.useState(0)
  React.useEffect(() => {
    window.__perf.stream = setLength
  }, [])
  return (
    <Markdown streaming={length < REPLY.length}>
      {REPLY.slice(0, length)}
    </Markdown>
  )
}

const SIGILS = ["@", "/"]
const KNOWN = new Set(["src/router.ts", "@maya", "/review"])
function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

// The same reply as an AI message: Markdown plus mention scanning on every run.
function Response() {
  const [length, setLength] = React.useState(0)
  React.useEffect(() => {
    window.__perf.stream = setLength
  }, [])
  return (
    <Message>
      <MessageContent>
        <MessageResponse
          streaming={length < REPLY.length}
          mentions={SIGILS}
          isKnownMention={isKnownMention}
        >
          {REPLY.slice(0, length)}
        </MessageResponse>
      </MessageContent>
    </Message>
  )
}

function Thread() {
  const [count, setCount] = React.useState(0)
  React.useEffect(() => {
    window.__perf.render = () => setCount((current) => current + 1)
  }, [])
  // A parent that renders again with the same replies: a thread while one
  // message streams, a page with a clock.
  return (
    <div data-count={count}>
      {Array.from({ length: 5 }, (_, index) => (
        <Markdown key={index}>{REPLY}</Markdown>
      ))}
    </div>
  )
}

mountFixture({
  reply: () => <Reply />,
  response: () => <Response />,
  thread: () => <Thread />,
})
