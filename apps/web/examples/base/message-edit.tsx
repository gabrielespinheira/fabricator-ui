"use client"

import * as React from "react"
import { PencilIcon, ScanSearchIcon } from "@fabricator-ui/icons"
import { FileTypeIcon } from "@fabricator-ui/icons/files"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
} from "@/styles/base-fabricator/ui/chat-input"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageMention,
  type MessageMentionData,
  MessageText,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageAction,
  MessageActionCopy,
  MessageActions,
  MessageBranch,
} from "@/styles/base-fabricator/ui/message-actions"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const MENTIONS = ["@", "/"]
const KNOWN = new Set(["@checkout.ts", "@totals.ts", "/review"])

function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

function renderMention(mention: MessageMentionData) {
  const isSkill = mention.sigil === "/"
  return (
    <MessageMention
      kind={isSkill ? "skill" : "file"}
      sigil={mention.sigil}
      icon={
        isSkill ? (
          <ScanSearchIcon />
        ) : (
          <FileTypeIcon name={mention.name} kind="file" />
        )
      }
    >
      {mention.label}
    </MessageMention>
  )
}

// A canned reply for each version of the question.
function getReply(question: string) {
  return question.includes("@totals.ts")
    ? "`totals.ts` adds tax a second time on line 42. I removed that call and kept the one in `checkout.ts`."
    : "`checkout.ts` applies tax once, in `getTotal`. The second pass must come from somewhere else: share the cart page's code and I'll trace it."
}

export function MessageEdit() {
  const [versions, setVersions] = React.useState([
    "Why is tax applied twice in @checkout.ts?",
  ])
  const [index, setIndex] = React.useState(0)
  const [draft, setDraft] = React.useState<string | null>(null)
  const question = versions[index]

  const send = (value: string) => {
    const text = value.trim()
    setDraft(null)
    if (text === "" || text === question) return
    setVersions((current) => [...current, text])
    setIndex(versions.length)
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-10">
      <Message align="end">
        <MessageContent>
          {draft === null ? (
            <>
              <MessageBubble>
                <MessageBubbleContent>
                  <MessageText
                    mentions={MENTIONS}
                    isKnownMention={isKnownMention}
                    renderMention={renderMention}
                  >
                    {question}
                  </MessageText>
                </MessageBubbleContent>
              </MessageBubble>
              <MessageFooter reveal="hover">
                <MessageActions>
                  <MessageAction
                    label="Edit"
                    onClick={() => setDraft(question)}
                  >
                    <PencilIcon />
                  </MessageAction>
                  <MessageActionCopy text={question} />
                </MessageActions>
              </MessageFooter>
            </>
          ) : (
            // Escape puts the message back as it was.
            <div
              className="w-full"
              onKeyDown={(event) => {
                if (event.key !== "Escape" || event.defaultPrevented) return
                event.preventDefault()
                setDraft(null)
              }}
            >
              <ChatInput
                layout="large"
                value={draft}
                // Sending clears the draft after onSubmit: by then the
                // message is back, so the clear is dropped.
                onValueChange={(value) =>
                  setDraft((current) => (current === null ? null : value))
                }
                onSubmit={send}
              >
                <ChatInputTextarea
                  autoFocus
                  aria-label="Edit message"
                  mentions={MENTIONS}
                  isKnownMention={isKnownMention}
                />
                <ChatInputFooter>
                  <ChatInputActions>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDraft(null)}
                    >
                      Cancel
                    </Button>
                    <ChatInputSubmit />
                  </ChatInputActions>
                </ChatInputFooter>
              </ChatInput>
            </div>
          )}
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <MessageResponse
            mentions={MENTIONS}
            isKnownMention={(mention, { code }) =>
              KNOWN.has(code ? `@${mention}` : mention)
            }
            renderMention={renderMention}
          >
            {getReply(question)}
          </MessageResponse>
          {/* Each edit asks again: the pager steps through the versions. */}
          <MessageFooter>
            <MessageActions>
              <MessageBranch
                index={index}
                count={versions.length}
                onIndexChange={setIndex}
              />
              <MessageActionCopy text={getReply(question)} />
            </MessageActions>
          </MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}
