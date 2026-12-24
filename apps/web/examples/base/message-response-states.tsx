import { Message, MessageContent } from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

export function MessageResponseStates() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-10">
      <section className="flex flex-col gap-(--density-8)">
        <p className="type-xs font-medium text-muted-foreground">
          Streaming, nothing yet
        </p>
        <Message>
          <MessageContent>
            <MessageResponse streaming>{""}</MessageResponse>
          </MessageContent>
        </Message>
      </section>
      <section className="flex flex-col gap-(--density-8)">
        <p className="type-xs font-medium text-muted-foreground">
          Custom placeholder
        </p>
        <Message>
          <MessageContent>
            <MessageResponse streaming placeholder="Searching 12 files…">
              {""}
            </MessageResponse>
          </MessageContent>
        </Message>
      </section>
      <section className="flex flex-col gap-(--density-8)">
        <p className="type-xs font-medium text-muted-foreground">
          Finished with no text
        </p>
        <Message>
          <MessageContent>
            <MessageResponse>{""}</MessageResponse>
          </MessageContent>
        </Message>
      </section>
    </div>
  )
}
