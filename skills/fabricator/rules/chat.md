# Chat & Messaging

Components for conversation and chat UI. Compose these instead of hand-rolling
bubbles, scroll containers, dividers, or attachment cards.

Install: `npx fabcli@latest add thread` for an AI chat,
`npx fabcli@latest add agent-chat agent-runtime` for a coding agent, or
`npx fabcli@latest add message-scroller message attachment marker` for
messaging between people.

Parts take another element through `render`. See [bases.md](./bases.md).

## Contents

- An AI chat is a Thread
- A coding agent's chat is AgentChat, on the user's own login
- An agent's work is a ChainOfThought; the app's own UI is a chat component
- Scrollable threads use MessageScroller
- Message rows use Message
- Message surfaces use MessageBubble
- Sent text uses MessageText; AI replies use MessageResponse
- Attachments use Attachment
- System notes and dividers use Marker
- Streaming, anchoring, and jump-to-latest are built in
- Escape hatch: the scroller hooks

---

## An AI chat is a Thread

A conversation with an assistant or an agent starts from `Thread`. It holds the
transcript, each reply's work and answer, and Chat Input, and it already does
what chat screens get wrong: edits and retries keep versions with a pager,
messages typed while a reply runs queue, Stop keeps what streamed, approvals
and questions wait at the end of the reply while the composer stays, and
nothing already written moves. Drive it with a controller: `useLocalThread` for your
own backend, `useAiSdkThread` for the AI SDK's `useChat`, or your own object.
Denying an approval in Thread asks for an optional reason, which goes back to
the model with the denial. What the agent is on now is one line over the
composer; add the goal or background tasks to it with `ThreadComposer`'s
`activity`, not with bars or cards of your own.

Compose its parts (`ThreadViewport`, `ThreadMessages`, `ThreadComposer`) only
where the screen needs something different, and the pieces below only for
messaging between people.

**Incorrect:**

```tsx
// A hand-built AI chat: scroller, bubbles, a spinner for tools, a composer.
<MessageScroller>…{messages.map(renderMessage)}…</MessageScroller>
<ChatInput onSubmit={send} />
```

**Correct:**

```tsx
const thread = useAiSdkThread(chat)

<Thread controller={thread} assistant={{ name: "Scout" }} />
```

---

## A coding agent's chat is AgentChat, on the user's own login

A chat with Claude Code, Codex, Antigravity, Grok Build, Cursor or another ACP
agent is `AgentChat` with `useAgentChat()`. The agents run in the
`agent-runtime` item, a server on the user's machine (a terminal, an Electron
main process) that starts each agent through the AI SDK's harnesses. Each agent
uses the login its user made in the agent's own CLI, so it runs on the user's
own plan.

- Never build a sign-in, an OAuth flow or a token field for an agent, and never
  read, copy or pass its credentials. An agent that isn't signed in ends its
  turn with a notice naming the command to run in a terminal (`codex login`).
- The runtime listens on loopback for one person's machine. Don't deploy it to
  run agents for other people: vendors' terms bar using subscription logins
  that way. A hosted product uses API keys and a sandbox per user.
- The agent and its mode (`ask`, `edit`, `full`) are fixed when the first
  message starts the agent's session. Start chats in `ask`.
- Previews, stories and tests replay recorded turns with
  `createReplayTransport` and pass `runtime` instead of a running runtime.
- On React Native, Expo's global `fetch` streams; pass `fetch` from
  `expo/fetch` only if the app opts out of it.
- In Electron, keep the runtime's packages out of the main-process bundle
  (`@ai-sdk/harness-acp` reads files beside its own code), and stop it on
  `will-quit` as `/docs/ai/agents` shows.

**Incorrect:**

```tsx
// A login form that asks for the user's Claude token, and a hand-wired chat.
<Input type="password" placeholder="Paste your Claude Code token" />
<Thread controller={useAiSdkThread(useChat({ api: "/api/claude" }))} />
```

**Correct:**

```tsx
// Server, on the user's machine: bun lib/agent-runtime-serve.ts ~/code/app
const controller = useAgentChat()

<AgentChat controller={controller} suggestions={["Fix the failing test"]} />
```

Docs: `/docs/components/agent-chat`, `/docs/ai` and `/docs/ai/agents`.

---

## An agent's work is a ChainOfThought; the app's own UI is a chat component

Inside Thread each reply's work is a `ChainOfThought`: one grey line per piece
of work, in order, with the agent's own words between them. A line opens on
press, and the work folds once the next message is sent. A reasoning model's
thinking alone is one `Reasoning` line. Adapters turn the AI SDK, ACP, the Claude Agent SDK
and the Codex SDK into its steps; don't map provider events to `ToolCall`s by
hand.

What the agent makes for the person to use (takes to choose from, a film to
note, a proposal to apply) is a chat component: `defineChatComponent` once,
shared by the server's tool and the client's renderer, passed to Thread's
`components`. It renders in every state of the call, keeps versions, opens in a
panel or full screen, and talks back with `send` and `draft` reference chips.
Draw it in an `Artifact`. Never render agent input as HTML, and keep
third-party UI in a sandboxed frame.

An MCP server's own UI (an MCP App, a tool with `_meta.ui.resourceUri`) is
`McpApp`: pass `mcpAppComponent({ tools, resolve, callTool })` to Thread's
`components`. It draws the page in a sandboxed frame themed by the app's
tokens and carries the spec's bridge: tool calls, messages, links and size.
On the website, serve the sandbox page from another origin and pass `sandbox`.

---

## Scrollable threads use MessageScroller

A conversation that scrolls, follows new messages, restores position, or jumps
to a message uses `MessageScroller`. Don't build a raw overflow container with
manual scroll wiring, and don't reach for `ScrollArea`.

The parts nest in a fixed order. Every direct child of the content is wrapped in
a `MessageScrollerItem` so the scroller can measure, anchor, preserve position,
track visibility, and jump to it. `MessageScrollerButton` sits inside
`MessageScroller`, after the viewport.

**Incorrect:**

```tsx
// Hand-rolled scroll container with manual stick-to-bottom logic.
<div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto">
  <div className="flex flex-col gap-6 p-4">
    {messages.map((m) => (
      <ChatMessage key={m.id} message={m} />
    ))}
  </div>
</div>
```

**Correct:**

```tsx
<MessageScrollerProvider autoScroll>
  <MessageScroller>
    <MessageScrollerViewport>
      <MessageScrollerContent>
        {messages.map((message) => (
          <MessageScrollerItem
            key={message.id}
            messageId={message.id}
            scrollAnchor={message.role === "user"}
          >
            <Message align={message.role === "user" ? "end" : "start"}>
              {/* ...message content... */}
            </Message>
          </MessageScrollerItem>
        ))}
      </MessageScrollerContent>
    </MessageScrollerViewport>
    <MessageScrollerButton />
  </MessageScroller>
</MessageScrollerProvider>
```

---

## Message rows use Message

`Message` lays out a single row: avatar, header, content, footer, with
alignment. Group consecutive rows from one sender with `MessageGroup`. Don't
rebuild the row from flex divs.

`align="end"` is the current user's side; `align="start"` is everyone else.

```tsx
<Message align="start">
  <MessageAvatar>
    <Avatar src={sender.avatar} alt={sender.name} />
  </MessageAvatar>
  <MessageContent>
    <MessageHeader>{sender.name}</MessageHeader>
    <MessageBubble>
      <MessageBubbleContent>{text}</MessageBubbleContent>
    </MessageBubble>
    <MessageFooter>{time}</MessageFooter>
  </MessageContent>
</Message>
```

---

## Message surfaces use MessageBubble

The colored message surface is `MessageBubble` + `MessageBubbleContent`, never a styled `div`
with `bg-muted` / `bg-primary` and hand-managed corners.

- `variant`: `default`, `secondary`, `muted`, `tinted`, `outline`, `ghost`, `destructive`.
- `align`: `start` or `end` (matches the `Message` side). Stack consecutive bubbles in `MessageBubbleGroup`.

`MessageReactions` renders the reaction cluster. `side` (`top` | `bottom`) and
`align` (`start` | `end`) position it against the bubble. Don't lay reactions out
with absolutely-positioned `Badge`s. Draw emoji with `Emoji` from
`@fabricator-ui/icons/emoji` (`@fabricator-ui/icons-react-native/emoji` on React
Native): it takes the character, looks the same on every platform and sizes itself
like an icon.

**Incorrect:**

```tsx
<div className="w-fit rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
  {text}
</div>
```

**Correct:**

```tsx
<MessageBubble variant="default" align="end">
  <MessageBubbleContent>{text}</MessageBubbleContent>
  <MessageReactions side="bottom" align="end">
    <Emoji emoji="👍" aria-label="2 thumbs up" />
    <span aria-hidden>2</span>
  </MessageReactions>
</MessageBubble>
```

---

## Sent text uses MessageText; AI replies use MessageResponse

Transcript text reads at 16px (`size` on `Message`: `sm` 14 for side panels,
`lg` 18 for reading modes). Don't shrink it to interface size, and don't
wrap a reply in a ghost bubble with `<Markdown size="sm">`.

- The person's text goes in `MessageText`: line breaks kept, long pastes
  folded past 12 lines with Show more. Pass Chat Input's `onSubmit` parts as
  `parts`, or stored text with the same `mentions` and `isKnownMention` the
  composer uses: files, skills, artifacts and cards become the composer's
  chips. `renderMention` makes a chip a link or button with its icon.
- The assistant's reply is `MessageResponse`: Markdown, unframed, the row's
  width. `streaming` shows "Thinking…" until the first token, then reveals
  words at a steady pace (a dot shows only if it stalls); done and empty
  shows "No response". Wrap a composer of your own in `memo` so it skips
  the reply's per-token renders. The same `mentions` and
  `isKnownMention` (which is also asked about inline code) chip files and
  skills in the reply. `components={{ cite: CitationGroup }}` for sources.
  Keep `isKnownMention` and `components` stable (module scope or
  `useCallback`/`useMemo`): a new one each token redraws the whole reply.
- Reasoning and tools sit above the reply in a `ChainOfThought` (or one
  `Reasoning` line); actions under it as `MessageActions`. Thread places both.

**Incorrect:**

```tsx
<MessageBubble variant="ghost">
  <MessageBubbleContent className="border-0">
    <Markdown size="sm">{reply}</Markdown>
  </MessageBubbleContent>
</MessageBubble>
```

**Correct:**

```tsx
<Message align="end">
  <MessageContent>
    <MessageBubble>
      <MessageBubbleContent>
        <MessageText parts={question.parts} renderMention={renderMention} />
      </MessageBubbleContent>
    </MessageBubble>
  </MessageContent>
</Message>
<Message>
  <MessageContent>
    <MessageResponse
      streaming={status === "streaming"}
      mentions={["@", "/"]}
      isKnownMention={isKnownMention}
    >
      {reply}
    </MessageResponse>
  </MessageContent>
</Message>
```

---

## Attachments use Attachment

File and image attachments use `Attachment`, not `Item` or a custom card. It
carries upload state, so wire `state` to the real status rather than rendering a
separate spinner.

- `state`: `idle`, `uploading`, `processing`, `error`, `done`. `uploading` and
  `processing` apply the `motion-shimmer` animation to the title automatically.
- `size`: `default`, `sm`, `xs`. `orientation`: `horizontal`, `vertical`.
- Use `AttachmentGroup` to lay out several attachments in a scrolling row.

```tsx
<Attachment state="done">
  <AttachmentMedia variant="icon">
    <FileTextIcon />
  </AttachmentMedia>
  <AttachmentContent>
    <AttachmentTitle>homepage-feedback.pdf</AttachmentTitle>
    <AttachmentDescription>PDF · 2.4 MB</AttachmentDescription>
  </AttachmentContent>
  <AttachmentActions>
    <AttachmentAction>
      <DownloadIcon />
    </AttachmentAction>
  </AttachmentActions>
</Attachment>
```

For an image, use `<AttachmentMedia variant="image">` with an `img` child.

---

## System notes and dividers use Marker

Status lines ("Sarah joined the conversation"), date dividers ("Today"), and
labeled separators are `Marker`, not a `Separator` plus a centered span.

- `variant`: `default` (plain row), `separator` (centered label with rules on
  each side), `border` (bottom-bordered row).
- `MarkerIcon` holds a leading icon; `MarkerContent` holds the label.

**Incorrect:**

```tsx
<div className="flex items-center gap-3 py-2">
  <Separator className="flex-1" />
  <span className="text-xs text-muted-foreground">Today</span>
  <Separator className="flex-1" />
</div>
```

**Correct:**

```tsx
<Marker variant="separator">
  <MarkerContent>Today</MarkerContent>
</Marker>
```

---

## Streaming, anchoring, and jump-to-latest are built in

`MessageScroller` handles the behavior that chat UIs usually reinvent. Don't
write a `useStickToBottom` hook, a `ResizeObserver`, or manual `scrollTop` math.

- **Follow the live edge while streaming.** `MessageScrollerProvider` with
  `autoScroll` keeps the view pinned to new content and yields the moment the
  user scrolls up. Streaming token updates that grow the last message are
  followed automatically.
- **Anchor a turn.** `scrollAnchor` on a `MessageScrollerItem` marks the row to
  hold in view (typically the user's message that started the turn).
- **Jump to latest.** `MessageScrollerButton` appears when the user scrolls away
  and scrolls back on click. `direction="end"` (default) or `direction="start"`.
  It is a self-managing control, so don't gate it behind your own scroll-position
  state.
- **Open a saved transcript without a flash.** `defaultScrollPosition` applies
  after mount. When it is `"end"` or `"last-anchor"`, the viewport has
  `data-pending-scroll` until that position is applied. The styled viewport
  hides. For `"end"` on first paint when messages are in the server HTML, copy
  this script into the page, not into the primitive. Skip it for `"last-anchor"`
  and for client-fetched messages. Keep `suppressHydrationWarning` on the
  viewport. Pass a `nonce` if you use a Content Security Policy.

```tsx
const scrollToEndScript = `(function () {
  var viewport = document.getElementById("messages")
  if (!viewport) {
    return
  }
  viewport.scrollTop = viewport.scrollHeight
  viewport.removeAttribute("data-pending-scroll")
})()`

<MessageScroller>
  <MessageScrollerViewport id="messages" suppressHydrationWarning>
    <MessageScrollerContent>{/* transcript */}</MessageScrollerContent>
  </MessageScrollerViewport>
  <script dangerouslySetInnerHTML={{ __html: scrollToEndScript }} />
  <MessageScrollerButton />
</MessageScroller>
```

For a "thinking…" indicator while the model generates, apply the
`motion-shimmer` utility to text. Don't author a custom keyframe animation. See
[styling.md](./styling.md).

---

## Escape hatch: the scroller hooks

For behavior the parts don't expose, read state from the hooks rather than
re-implementing the scroller: `useMessageScroller`,
`useMessageScrollerVisibility`, and `useMessageScrollerScrollable`. They come
from the auto-installed `@shadcn/react` dependency, so there's nothing extra to
install. Reach for them only when composition can't express what you need.
