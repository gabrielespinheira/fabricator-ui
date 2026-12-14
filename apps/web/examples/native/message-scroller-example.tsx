import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ScrollView, View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { Marker, MarkerContent } from "@/registry/native/ui/marker"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/registry/native/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerUnread,
  useMessageScrollerVisibility,
} from "@/registry/native/ui/message-scroller"
import { Text } from "@/registry/native/ui/text"

type ChatMessage = { id: string; role: "user" | "assistant"; text: string }

const CONVERSATION: ChatMessage[] = Array.from({ length: 12 }, (_, index) => ({
  id: `message-${index + 1}`,
  role: index % 2 === 0 ? "user" : "assistant",
  text:
    index % 2 === 0
      ? `Check section ${index + 1} of the transcript.`
      : `Section ${index + 1} is ready. Scroll state updates without rerendering the rows.`,
}))

const HISTORY: ChatMessage[] = Array.from({ length: 24 }, (_, index) => ({
  id: `history-${index + 1}`,
  role: index % 3 === 0 ? "user" : "assistant",
  text: `Message ${index + 1} of the ticket.`,
}))

function Row({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user"
  return (
    <Message align={isUser ? "end" : "start"}>
      <MessageContent>
        <MessageBubble variant={isUser ? "default" : "muted"}>
          <MessageBubbleContent>{message.text}</MessageBubbleContent>
        </MessageBubble>
      </MessageContent>
    </Message>
  )
}

function Transcript({ messages }: { messages: ChatMessage[] }) {
  // A conversation normally fills a screen. This demo's page scrolls too, and a
  // list warns when it finds a scrolling parent in its context.
  return (
    <ScrollView.Context value={null}>
      <MessageScrollerContent className="p-4">
        {messages.map((message) => (
          <MessageScrollerItem
            key={message.id}
            messageId={message.id}
            scrollAnchor={message.role === "user"}
          >
            <Row message={message} />
          </MessageScrollerItem>
        ))}
      </MessageScrollerContent>
    </ScrollView.Context>
  )
}

function JumpToLatest({ messages }: { messages: ChatMessage[] }) {
  // Replies count as new; what the reader sends doesn't.
  const unreadCount = useMessageScrollerUnread(
    messages
      .filter((message) => message.role === "assistant")
      .map((message) => message.id)
  )
  return <MessageScrollerButton unreadCount={unreadCount} />
}

function LoadHistory() {
  const [shownCount, setShownCount] = React.useState(8)
  const [isLoading, setIsLoading] = React.useState(false)
  React.useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => {
      setShownCount((count) => Math.min(count + 8, HISTORY.length))
      setIsLoading(false)
    }, 900)
    return () => clearTimeout(timer)
  }, [isLoading])
  return (
    <MessageScrollerProvider>
      <View className="h-80 rounded-lg border border-border">
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerHistory
              hasMore={shownCount < HISTORY.length}
              loading={isLoading}
              onLoad={() => setIsLoading(true)}
            >
              <Marker className="justify-center">
                <MarkerContent>Ticket opened</MarkerContent>
              </Marker>
            </MessageScrollerHistory>
            <Transcript messages={HISTORY.slice(-shownCount)} />
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </View>
    </MessageScrollerProvider>
  )
}

function ScrollStatus() {
  const { start, end } = useMessageScrollerScrollable()
  const { currentAnchorId, visibleMessageIds } = useMessageScrollerVisibility()
  return (
    <Text className="text-xs text-muted-foreground">
      {`Older above: ${start}. Newer below: ${end}. Anchor: ${currentAnchorId ?? "none"}. Showing ${visibleMessageIds.length}.`}
    </Text>
  )
}

function Commands() {
  const scroller = useMessageScroller()
  return (
    <View className="flex-row flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        onPress={() => scroller.scrollToStart({ behavior: "smooth" })}
      >
        Start
      </Button>
      <Button
        variant="outline"
        size="sm"
        onPress={() =>
          scroller.scrollToMessage("message-5", { behavior: "smooth" })
        }
      >
        Message 5
      </Button>
      <Button
        variant="outline"
        size="sm"
        onPress={() => scroller.scrollToEnd({ behavior: "smooth" })}
      >
        End
      </Button>
    </View>
  )
}

function MessageScrollerExample() {
  const [messages, setMessages] = React.useState(CONVERSATION)
  const addMessage = () =>
    setMessages((current) => [
      ...current,
      {
        id: `message-${current.length + 1}`,
        role: current.length % 2 === 0 ? "user" : "assistant",
        text: `Message ${current.length + 1} just arrived.`,
      },
    ])
  return (
    <ExampleWrapper fit>
      <Example
        title="Follows new messages, counts them while you read above"
        className="items-stretch"
      >
        <MessageScrollerProvider>
          <View className="h-80 rounded-lg border border-border">
            <MessageScroller>
              <MessageScrollerViewport>
                <Transcript messages={messages} />
              </MessageScrollerViewport>
              <JumpToLatest messages={messages} />
            </MessageScroller>
          </View>
        </MessageScrollerProvider>
        <Button variant="outline" onPress={addMessage}>
          Add a message
        </Button>
      </Example>
      <Example title="Loads earlier messages" className="items-stretch">
        <LoadHistory />
      </Example>
      <Example
        title="Scroll state, opening at the start"
        className="items-stretch"
      >
        <MessageScrollerProvider defaultScrollPosition="start">
          <ScrollStatus />
          <View className="h-80 rounded-lg border border-border">
            <MessageScroller>
              <MessageScrollerViewport>
                <Transcript messages={CONVERSATION} />
              </MessageScrollerViewport>
              <MessageScrollerButton direction="start" />
              <MessageScrollerButton />
            </MessageScroller>
          </View>
        </MessageScrollerProvider>
      </Example>
      <Example
        title="Driven from outside, opening at the last anchor"
        className="items-stretch"
      >
        <MessageScrollerProvider defaultScrollPosition="last-anchor">
          <Commands />
          <View className="h-80 rounded-lg border border-border">
            <MessageScroller>
              <MessageScrollerViewport>
                <Transcript messages={CONVERSATION} />
              </MessageScrollerViewport>
            </MessageScroller>
          </View>
        </MessageScrollerProvider>
      </Example>
      <Example
        title="Doesn't follow new messages, with a custom button"
        className="items-stretch"
      >
        <MessageScrollerProvider autoScroll={false}>
          <View className="h-80 rounded-lg border border-border">
            <MessageScroller>
              <MessageScrollerViewport>
                <Transcript messages={messages} />
              </MessageScrollerViewport>
              <MessageScrollerButton variant="outline" size="default">
                Jump to the latest
              </MessageScrollerButton>
            </MessageScroller>
          </View>
        </MessageScrollerProvider>
        <Button variant="outline" onPress={addMessage}>
          Add a message
        </Button>
      </Example>
    </ExampleWrapper>
  )
}

export { MessageScrollerExample }
