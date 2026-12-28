import { Avatar } from "@/styles/base-fabricator/ui/avatar"
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"

export function MessageAvatarDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-24) py-12">
      <Message>
        <MessageAvatar>
          <Avatar src="/avatars/03.png" alt="Olivia Martin" />
        </MessageAvatar>
        <MessageContent>
          <MessageBubble variant="muted">
            <MessageBubbleContent>
              The build failed during dependency installation.
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message align="end">
        <MessageAvatar>
          <Avatar src="/avatars/10.png" alt="Gabriel Espinheira" />
        </MessageAvatar>
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              Can you share the exact error?
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageAvatar>
          <Avatar src="/avatars/03.png" alt="Olivia Martin" />
        </MessageAvatar>
        <MessageContent>
          <MessageBubbleGroup>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Here&apos;s the error from the logs
              </MessageBubbleContent>
            </MessageBubble>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Something went wrong with the build. The libraries are not
                installed correctly. Try running the build again.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageBubbleGroup>
        </MessageContent>
      </Message>
    </div>
  )
}
