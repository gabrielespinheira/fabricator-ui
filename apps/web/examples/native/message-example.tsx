import { Example, ExampleWrapper } from "@/examples/native/example"
import { CopyIcon, FileTextIcon } from "@fabricator-ui/icons-react-native"
import {
  ClappingHandsEmoji,
  EyesEmoji,
  PartyPopperEmoji,
  ThumbsUpEmoji,
} from "@fabricator-ui/icons-react-native/emoji"
import { Pressable } from "react-native"

import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/native/ui/attachment"
import { Avatar } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
  MessageReactions,
} from "@/registry/native/ui/message"
import { Text } from "@/registry/native/ui/text"

const VARIANTS = [
  "default",
  "secondary",
  "muted",
  "tinted",
  "outline",
  "ghost",
  "destructive",
] as const

function MessageExample() {
  return (
    <ExampleWrapper>
      <Example title="Alignment" className="items-stretch">
        <Message align="start">
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>Did the build pass?</MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                It did, on the first try.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </Example>
      <Example title="Avatar" className="items-stretch">
        <Message>
          <MessageAvatar>
            <Avatar
              src="https://github.com/gabrielespinheira.png"
              alt="Gabriel Espinheira"
            />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                The component and example JSON now live under the UI registry.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageAvatar>
            <Avatar alt="Evil Rabbit" />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>Good. Ship it.</MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </Example>
      <Example title="Header and footer" className="items-stretch">
        <Message>
          <MessageAvatar>
            <Avatar alt="Olivia" fallback="OL" />
          </MessageAvatar>
          <MessageContent>
            <MessageHeader>Olivia</MessageHeader>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                I already checked the logs.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter>Delivered 9:41</MessageFooter>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                Send the report to the team.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter>Read yesterday</MessageFooter>
          </MessageContent>
        </Message>
      </Example>
      <Example title="Ghost reply and attachment" className="items-stretch">
        <Message>
          <MessageContent>
            <MessageHeader>Assistant</MessageHeader>
            <MessageBubble variant="ghost">
              <MessageBubbleContent>
                Here is the summary. Plain text runs the full width, with no
                frame around it.
              </MessageBubbleContent>
            </MessageBubble>
            <Attachment>
              <AttachmentMedia>
                <FileTextIcon />
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>summary.pdf</AttachmentTitle>
                <AttachmentDescription>PDF · 1.4 MB</AttachmentDescription>
              </AttachmentContent>
            </Attachment>
            <MessageFooter>
              <Button size="icon-xs" variant="ghost" accessibilityLabel="Copy">
                <CopyIcon />
              </Button>
              <Text className="text-xs text-muted-foreground">12 seconds</Text>
            </MessageFooter>
          </MessageContent>
        </Message>
      </Example>
      <Example title="Group" className="items-stretch">
        <MessageGroup>
          <Message>
            <MessageContent>
              <MessageBubble variant="muted">
                <MessageBubbleContent>
                  I checked the registry addresses.
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
          <Message>
            <MessageContent>
              <MessageBubble variant="muted">
                <MessageBubbleContent>They all resolve.</MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
        </MessageGroup>
      </Example>
      <Example title="Time and actions on press" className="items-stretch">
        <Message align="end">
          <MessageContent>
            <MessageBubbleGroup>
              <MessageBubble>
                <MessageBubbleContent>
                  It went out ten minutes ago.
                </MessageBubbleContent>
              </MessageBubble>
              <MessageBubble>
                <MessageBubbleContent>
                  Try a hard refresh, the CDN holds the old bundle for a bit.
                </MessageBubbleContent>
              </MessageBubble>
            </MessageBubbleGroup>
            <MessageFooter reveal="hover">
              <Button size="icon-xs" variant="ghost" accessibilityLabel="Copy">
                <CopyIcon />
              </Button>
              <Text>9:43 AM · Read</Text>
            </MessageFooter>
          </MessageContent>
        </Message>
      </Example>
      <Example title="Bubble variants" className="items-stretch">
        {VARIANTS.map((variant) => (
          <MessageBubble key={variant} variant={variant}>
            <MessageBubbleContent>
              A {variant} bubble, in the chat.
            </MessageBubbleContent>
          </MessageBubble>
        ))}
      </Example>
      <Example title="Bubble alignment" className="items-stretch">
        <MessageBubble variant="muted" align="start">
          <MessageBubbleContent>Did the build pass?</MessageBubbleContent>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>
            It did, and this reply is long enough to wrap so the bubble's width
            shows.
          </MessageBubbleContent>
        </MessageBubble>
      </Example>
      <Example title="Bubble group" className="items-stretch">
        <MessageBubbleGroup>
          <MessageBubble variant="muted">
            <MessageBubbleContent>
              I checked the registry addresses.
            </MessageBubbleContent>
          </MessageBubble>
          <MessageBubble variant="muted">
            <MessageBubbleContent>They all resolve.</MessageBubbleContent>
          </MessageBubble>
        </MessageBubbleGroup>
      </Example>
      <Example title="Pressable bubbles" className="items-stretch">
        <MessageBubble variant="tinted" align="end">
          <MessageBubbleContent render={<Pressable onPress={() => {}} />}>
            I forgot my password
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="outline" align="end">
          <MessageBubbleContent asChild>
            <Pressable onPress={() => {}}>
              <Text>Talk to a person</Text>
            </Pressable>
          </MessageBubbleContent>
        </MessageBubble>
      </Example>
      <Example title="Reactions" className="items-stretch gap-10 py-10">
        <MessageBubble variant="muted" align="end">
          <MessageBubbleContent>
            I don't need tests, I know my code works.
          </MessageBubbleContent>
          <MessageReactions
            align="start"
            accessible
            role="img"
            aria-label="Reactions: thumbs up"
          >
            <ThumbsUpEmoji />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="muted">
          <MessageBubbleContent>Bold.</MessageBubbleContent>
          <MessageReactions
            accessible
            role="img"
            aria-label="Reactions: eyes, and 2 more"
          >
            <EyesEmoji />
            <Text>+2</Text>
          </MessageReactions>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>
            Tests passed on the first try.
          </MessageBubbleContent>
          <MessageReactions
            side="top"
            align="start"
            accessible
            role="img"
            aria-label="Reactions: party"
          >
            <PartyPopperEmoji />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble>
          <MessageBubbleContent>
            Reactions sit on the bubble's edge.
          </MessageBubbleContent>
          <MessageReactions
            side="bottom"
            align="end"
            accessible
            role="img"
            aria-label="Reactions: clap"
          >
            <ClappingHandsEmoji />
          </MessageReactions>
        </MessageBubble>
      </Example>
    </ExampleWrapper>
  )
}

export { MessageExample }
