"use client"

import * as React from "react"
import { Emoji } from "@fabricator-ui/icons/emoji"
import type { UIMessage } from "ai"
import { toast } from "sonner"

import { createChat } from "@/lib/ai"
import { type MessagePartRenderProps } from "@/components/message-parts"
import {
  Example,
  ExampleWrapper,
} from "@/registry/bases/base/components/example"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/bases/base/ui/attachment"
import { Avatar } from "@/registry/bases/base/ui/avatar"
import { Button } from "@/registry/bases/base/ui/button"
import {
  Collapsible,
  CollapsibleTrigger,
} from "@/registry/bases/base/ui/collapsible"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@/registry/bases/base/ui/marker"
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
} from "@/registry/bases/base/ui/message"
import { Spinner } from "@/registry/bases/base/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type MessagePartsData = {
  deployment: {
    status: "healthy" | "degraded"
    region: string
    latency: number
  }
}

type MessagePartsTools = {
  getDeploymentHealth: {
    input: {
      project: string
      region: string
    }
    output: {
      status: "healthy" | "degraded"
      p95: number
      errors: number
      recommendation: string
    }
  }
}

type MessagePartsMessage = UIMessage<
  unknown,
  MessagePartsData,
  MessagePartsTools
>

const messagePartsChat = createChat<MessagePartsMessage>()
  .user("Can you review this screenshot and check the deployment?", {
    files: [
      {
        mediaType: "image/jpeg",
        filename: "checkout-error.jpg",
        url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=900&auto=format&fit=crop&q=80",
      },
    ],
  })
  .assistant(({ writer }) => {
    writer.reasoning(
      "The user included an image and asked for deployment status, so I should inspect the screenshot context and call the deployment health tool before answering."
    )

    const deployment = writer.tool("getDeploymentHealth", {
      title: "Checking deployment health",
      input: {
        project: "checkout",
        region: "iad1",
      },
    })

    deployment.output({
      status: "healthy",
      p95: 186,
      errors: 2,
      recommendation: "Keep the deployment live and monitor error rate.",
    })

    writer.data({
      type: "data-deployment",
      id: "deployment-health",
      data: {
        status: "healthy",
        region: "iad1",
        latency: 186,
      },
    })
    writer.text(
      "The deployment looks healthy. P95 latency is **186ms** with **2 recent errors**, so I would keep it live and monitor error rate for the next 15 minutes."
    )
    writer.sourceUrl({
      sourceId: "source-deployment-docs",
      title: "Deployment health checks",
      url: "https://vercel.com/docs/deployments",
    })
    writer.sourceDocument({
      sourceId: "source-runbook",
      title: "Checkout release runbook",
      filename: "checkout-release-runbook.md",
      mediaType: "text/markdown",
    })
  })

const messagePartsMessages = messagePartsChat.get()

type MessagePartsPart = MessagePartsMessage["parts"][number]

export default function MessageExample() {
  return (
    <ExampleWrapper>
      <MessageDefault />
      <MessageWithAvatar />
      <MessageGroupExample />
      <MessageGroupChat />
      <MessageHeaderFooter />
      <MessageActions />
      <MessageAttachment />
      <MessageAttachmentGroup />
      <MessageBubbleSizes />
      <MessageBubbleVariants />
      <MessageBubbleAlignment />
      <MessageBubbleGrouped />
      <MessageBubbleCollapsible />
      <MessageBubbleButtonLinks />
      <MessageBubbleWithReactions />
      <MessageReactionsButtons />
    </ExampleWrapper>
  )
}

function MessageTextPart({
  part,
  message,
}: MessagePartRenderProps<MessagePartsPart, MessagePartsMessage>) {
  if (part.type !== "text") {
    return null
  }

  return (
    <MessageBubble
      align={message.role === "user" ? "end" : "start"}
      variant={message.role === "user" ? "default" : "ghost"}
    >
      <MessageBubbleContent>
        <span className="whitespace-pre-wrap">{part.text}</span>
      </MessageBubbleContent>
    </MessageBubble>
  )
}

function MessageDefault() {
  return (
    <Example title="Message">
      <div className="flex w-full max-w-md min-w-0 flex-col gap-10">
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                Deploying to prod real quick.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                It&apos;s 4:55 PM. On a Friday.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                It&apos;s a one-line change.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubbleGroup>
              <MessageBubble variant="muted">
                <MessageBubbleContent>
                  It&apos;s always a one-line change 😭. Make sure to run the
                  tests this time.
                </MessageBubbleContent>
              </MessageBubble>
              <MessageBubble variant="muted">
                <MessageBubbleContent>Alright, go for it.</MessageBubbleContent>
              </MessageBubble>
            </MessageBubbleGroup>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageWithAvatar() {
  return (
    <Example title="Avatar">
      <div className="flex w-full max-w-md flex-col gap-10">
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
                Something went wrong. Any idea?
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageAvatar>
            <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                I checked the latest deployment and found the build failed
                during dependency installation.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageAvatar>
            <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Something went wrong. Any idea?
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageAvatar>
            <Avatar
              src="https://avatar.vercel.sh/fabricator"
              alt="Gabriel Espinheira"
            />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent className="space-y-2">
                <div>
                  I checked the latest deployment and found the build failed
                  during dependency installation.
                </div>
                <div>Can you share the exact error message from the logs?</div>
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageAvatar>
            <Avatar alt="Ana Costa" />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble variant="destructive">
              <MessageBubbleContent>
                Something went wrong. Any idea?
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageGroupExample() {
  return (
    <Example title="Group">
      <div className="flex w-full max-w-md flex-col gap-10">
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
                <MessageBubbleContent>
                  The component and example JSON now live under the UI registry.
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
        </MessageGroup>
        <MessageGroup>
          <Message align="end">
            <MessageContent>
              <MessageBubble>
                <MessageBubbleContent>
                  I checked the registry addresses.
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
          <Message align="end">
            <MessageContent>
              <MessageBubble>
                <MessageBubbleContent>
                  The component and example JSON now live under the UI registry.
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
        </MessageGroup>
      </div>
    </Example>
  )
}

function MessageGroupChat() {
  return (
    <Example title="Group Chat">
      <div className="flex w-full max-w-md flex-col gap-10">
        <Message align="end">
          <MessageContent>
            <MessageBubble variant="tinted">
              <MessageBubbleContent>
                Why is the dashboard showing zero users
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <MessageGroup>
          <Message>
            <MessageContent>
              <MessageBubble variant="muted">
                <MessageBubbleContent>
                  Define &quot;zero.&quot;
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
          <Message>
            <MessageContent>
              <MessageBubble variant="muted">
                <MessageBubbleContent>What do you mean?</MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
        </MessageGroup>
        <Message align="end">
          <MessageContent>
            <MessageBubble variant="tinted">
              <MessageBubbleContent>
                <span className="font-medium">@eve</span> can you check?
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <Marker role="status">
            <MarkerIcon>
              <Spinner />
            </MarkerIcon>
            <MarkerContent>Checking the logs...</MarkerContent>
          </Marker>
        </Message>
        <Message>
          <MessageContent>
            <MessageHeader>Eve</MessageHeader>
            <MessageBubble variant="ghost">
              <MessageBubbleContent>
                <span className="whitespace-pre-wrap">
                  {`I found the following error in the logs:

- Error: No users found
- Stack trace:
  - at src/users/services/user-service.ts:123
  - at src/users/services/get-user.ts:230

Can you check if the users are being created?`}
                </span>
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageHeaderFooter() {
  return (
    <Example title="Header and Footer">
      <div className="flex w-full max-w-md flex-col gap-12">
        <Message align="end">
          <MessageContent>
            <MessageHeader className="justify-end">You</MessageHeader>
            <MessageBubble>
              <MessageBubbleContent>
                Can we keep this style quiet and send the update today?
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter className="gap-2">
              <span>Delivered</span>
              <Button variant="ghost" size="xs">
                Undo
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
        <Message align="start">
          <MessageContent>
            <MessageHeader>
              <span>Olivia</span>
              <span className="ml-auto font-normal">1m ago</span>
            </MessageHeader>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                I checked the logs. The retry finished and the missing invoices
                are included now.
              </MessageBubbleContent>
              <MessageReactions>
                <Button variant="ghost" size="xs">
                  Thanks
                </Button>
              </MessageReactions>
            </MessageBubble>
            <MessageFooter className="gap-2">
              <span>From Support queue</span>
              <Button variant="ghost" size="xs">
                Copy
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageHeader>Marina</MessageHeader>
            <MessageBubble variant="outline">
              <MessageBubbleContent>
                I drafted the reply with the exact filter path and a link to the
                export history.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter className="gap-2">
              <span>Draft ready</span>
              <Button variant="outline" size="xs">
                Review
              </Button>
              <Button size="xs">Send</Button>
            </MessageFooter>
          </MessageContent>
        </Message>
        <Message align="start">
          <MessageContent>
            <MessageHeader>Assistant note</MessageHeader>
            <MessageBubble variant="ghost">
              <MessageBubbleContent>
                Ghost messages keep long-form assistant notes aligned with the
                surrounding text instead of adding a frame.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter className="gap-2">
              <span>Internal only</span>
              <Button variant="ghost" size="xs">
                Pin
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageHeader className="justify-end">
              Automation warning
            </MessageHeader>
            <MessageBubble variant="destructive">
              <MessageBubbleContent>
                The old export link expires in 10 minutes. Regenerate before
                sending this transcript externally.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter className="gap-2">
              <span>Needs action</span>
              <Button variant="destructive" size="xs">
                Regenerate
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageAttachment() {
  return (
    <Example title="Attachment">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Message align="end">
          <MessageContent>
            <Attachment orientation="vertical">
              <AttachmentMedia variant="image">
                <img
                  src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900&auto=format&fit=crop&q=80"
                  alt="Workspace"
                />
              </AttachmentMedia>
            </Attachment>
            <MessageBubble>
              <MessageBubbleContent>
                Here&apos;s the image. Can you add it to the PDF? Use it for the
                cover page.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Done. Here&apos;s the PDF with the image added as the cover
                page.
              </MessageBubbleContent>
            </MessageBubble>
            <Attachment>
              <AttachmentMedia>
                <IconPlaceholder
                  lucide="FileTextIcon"
                  tabler="IconFileText"
                  hugeicons="FileIcon"
                  phosphor="FileTextIcon"
                  remixicon="RiFileTextLine"
                />
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>sales-dashboard.pdf</AttachmentTitle>
                <AttachmentDescription>PDF · 2.4 MB</AttachmentDescription>
              </AttachmentContent>
              <AttachmentActions>
                <AttachmentAction
                  type="button"
                  title="Download"
                  aria-label="Download"
                  size="icon-sm"
                  variant="secondary"
                >
                  <IconPlaceholder
                    lucide="DownloadIcon"
                    tabler="IconDownload"
                    hugeicons="Download01Icon"
                    phosphor="DownloadIcon"
                    remixicon="RiDownloadLine"
                  />
                </AttachmentAction>
              </AttachmentActions>
            </Attachment>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>Thanks. Looks good.</MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageAttachmentGroup() {
  return (
    <Example title="Attachment Group">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Message align="end">
          <MessageContent>
            <AttachmentGroup className="w-[80%]">
              <Attachment orientation="vertical">
                <AttachmentMedia variant="image">
                  <img
                    src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900&auto=format&fit=crop&q=80"
                    alt="Workspace"
                  />
                </AttachmentMedia>
              </Attachment>
              <Attachment orientation="vertical">
                <AttachmentMedia variant="image">
                  <img
                    src="https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=900&auto=format&fit=crop&q=80"
                    alt="Desk"
                  />
                </AttachmentMedia>
              </Attachment>
              <Attachment orientation="vertical">
                <AttachmentMedia variant="image">
                  <img
                    src="https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=900&auto=format&fit=crop&q=80"
                    alt="Office"
                  />
                </AttachmentMedia>
              </Attachment>
            </AttachmentGroup>
            <MessageBubble>
              <MessageBubbleContent>
                Here are the brand photos. Can you add them to the deck?
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Done. Here&apos;s the draft deck and the exported assets.
              </MessageBubbleContent>
            </MessageBubble>
            <AttachmentGroup className="w-full">
              <Attachment className="w-64">
                <AttachmentMedia>
                  <IconPlaceholder
                    lucide="FileTextIcon"
                    tabler="IconFileText"
                    hugeicons="FileIcon"
                    phosphor="FileTextIcon"
                    remixicon="RiFileTextLine"
                  />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>brand-deck.pdf</AttachmentTitle>
                  <AttachmentDescription>PDF · 3.1 MB</AttachmentDescription>
                </AttachmentContent>
                <AttachmentActions>
                  <AttachmentAction
                    type="button"
                    title="Download"
                    aria-label="Download brand-deck.pdf"
                    size="icon-sm"
                    variant="secondary"
                  >
                    <IconPlaceholder
                      lucide="DownloadIcon"
                      tabler="IconDownload"
                      hugeicons="Download01Icon"
                      phosphor="DownloadIcon"
                      remixicon="RiDownloadLine"
                    />
                  </AttachmentAction>
                </AttachmentActions>
              </Attachment>
              <Attachment className="w-64">
                <AttachmentMedia>
                  <IconPlaceholder
                    lucide="PresentationIcon"
                    tabler="IconPresentation"
                    hugeicons="Presentation01Icon"
                    phosphor="PresentationIcon"
                    remixicon="RiSlideshowLine"
                  />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>brand-deck.key</AttachmentTitle>
                  <AttachmentDescription>Keynote · 9 MB</AttachmentDescription>
                </AttachmentContent>
                <AttachmentActions>
                  <AttachmentAction
                    type="button"
                    title="Download"
                    aria-label="Download brand-deck.key"
                    size="icon-sm"
                    variant="secondary"
                  >
                    <IconPlaceholder
                      lucide="DownloadIcon"
                      tabler="IconDownload"
                      hugeicons="Download01Icon"
                      phosphor="DownloadIcon"
                      remixicon="RiDownloadLine"
                    />
                  </AttachmentAction>
                </AttachmentActions>
              </Attachment>
              <Attachment className="w-64">
                <AttachmentMedia>
                  <IconPlaceholder
                    lucide="FileArchiveIcon"
                    tabler="IconFileZip"
                    hugeicons="File01Icon"
                    phosphor="FileZipIcon"
                    remixicon="RiFileZipLine"
                  />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>brand-assets.zip</AttachmentTitle>
                  <AttachmentDescription>ZIP · 4.2 MB</AttachmentDescription>
                </AttachmentContent>
                <AttachmentActions>
                  <AttachmentAction
                    type="button"
                    title="Download"
                    aria-label="Download brand-assets.zip"
                    size="icon-sm"
                    variant="secondary"
                  >
                    <IconPlaceholder
                      lucide="DownloadIcon"
                      tabler="IconDownload"
                      hugeicons="Download01Icon"
                      phosphor="DownloadIcon"
                      remixicon="RiDownloadLine"
                    />
                  </AttachmentAction>
                </AttachmentActions>
              </Attachment>
            </AttachmentGroup>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageActions() {
  return (
    <Example title="Actions">
      <div className="flex w-full max-w-md flex-col gap-10">
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                What is the status of the deployment?
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Copy"
                title="Copy"
              >
                <IconPlaceholder
                  lucide="CopyIcon"
                  tabler="IconCopy"
                  hugeicons="Copy01Icon"
                  phosphor="CopyIcon"
                  remixicon="RiFileCopyLine"
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Retry"
                title="Retry"
              >
                <IconPlaceholder
                  lucide="RefreshCcwIcon"
                  tabler="IconRefresh"
                  hugeicons="ReloadIcon"
                  phosphor="ArrowClockwiseIcon"
                  remixicon="RiRefreshLine"
                />
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
        <Message>
          <MessageAvatar>
            <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
          </MessageAvatar>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                The install failure is coming from the workspace package. I can
                open the exact log line or retry the deployment.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Copy"
                title="Copy"
              >
                <IconPlaceholder
                  lucide="CopyIcon"
                  tabler="IconCopy"
                  hugeicons="Copy01Icon"
                  phosphor="CopyIcon"
                  remixicon="RiFileCopyLine"
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Like: thumbs up"
                title="Like: thumbs up"
              >
                <IconPlaceholder
                  lucide="ThumbsUpIcon"
                  tabler="IconThumbUp"
                  hugeicons="ThumbsUpIcon"
                  phosphor="ThumbsUpIcon"
                  remixicon="RiThumbUpLine"
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Like: thumbs down"
                title="Like: thumbs down"
              >
                <IconPlaceholder
                  lucide="ThumbsDownIcon"
                  tabler="IconThumbDown"
                  hugeicons="ThumbsDownIcon"
                  phosphor="ThumbsDownIcon"
                  remixicon="RiThumbDownLine"
                />
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                Okay drop me a link. I&apos;ll check it out.
              </MessageBubbleContent>
            </MessageBubble>
            <MessageFooter className="gap-2">
              <span className="font-normal text-destructive-text">
                Failed to send
              </span>
              <Button variant="secondary" size="xs">
                Retry
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
      </div>
    </Example>
  )
}

function MessageBubbleVariants() {
  return (
    <Example title="Bubble Variants">
      <div className="flex w-full max-w-md flex-col gap-8">
        <MessageBubble>
          <MessageBubbleContent>
            Default bubbles use the primary color for the active user side of a
            chat.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="secondary">
          <MessageBubbleContent>
            Secondary bubbles are the standard neutral surface for assistant and
            conversation content.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="muted">
          <MessageBubbleContent>
            Muted bubbles lower the emphasis for quiet system notes or for
            displaying supporting content.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="tinted" align="end">
          <MessageBubbleContent>
            Tinted bubbles use a softer primary tint when primary fill is too
            strong.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="outline">
          <MessageBubbleContent>
            Outline bubbles can be used to frame message content and give it a
            border.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="destructive">
          <MessageBubbleContent>
            Destructive bubbles flag errors or failed actions in a conversation.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="ghost">
          <MessageBubbleContent>
            <span className="whitespace-pre-wrap">
              {`Ghost bubbles work for assistant text and other content that should not be framed.

This is perfect for assistant messages that should not have a frame and can take the full width of the container.

Ghost bubbles are full width and can take the full width of the container.
`}
            </span>
          </MessageBubbleContent>
        </MessageBubble>
      </div>
    </Example>
  )
}

function MessageBubbleSizes() {
  return (
    <Example title="Bubble Sizes">
      <div className="flex w-full max-w-md flex-col gap-8">
        <MessageBubble>
          <MessageBubbleContent>
            This is a one line bubble.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble>
          <MessageBubbleContent>
            This bubble has multiple lines. It should wrap to the next line and
            you should see a different radius on the corners.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble>
          <MessageBubbleContent>
            <p>This bubble has multiple lines.</p>
            <p>
              It should wrap to the next line and you should see a different
              radius on the corners.
            </p>
            <p>Here is some more text to see how it wraps.</p>
          </MessageBubbleContent>
        </MessageBubble>
      </div>
    </Example>
  )
}

function MessageBubbleGrouped() {
  return (
    <Example title="Bubble Group">
      <div className="flex w-full max-w-md flex-col gap-8">
        <MessageBubbleGroup>
          <MessageBubble variant="secondary">
            <MessageBubbleContent>
              I finished the audit pass.
            </MessageBubbleContent>
          </MessageBubble>
          <MessageBubble variant="secondary">
            <MessageBubbleContent>
              The registry output looks clean, but I found one stale route.
            </MessageBubbleContent>
          </MessageBubble>
          <MessageBubble variant="secondary">
            <MessageBubbleContent>
              Want me to remove it now?
            </MessageBubbleContent>
          </MessageBubble>
        </MessageBubbleGroup>
        <MessageBubbleGroup>
          <MessageBubble variant="tinted" align="end">
            <MessageBubbleContent>Yes, clean that up.</MessageBubbleContent>
          </MessageBubble>
          <MessageBubble variant="tinted" align="end">
            <MessageBubbleContent>
              Then rerun the registry build.
            </MessageBubbleContent>
          </MessageBubble>
        </MessageBubbleGroup>
      </div>
    </Example>
  )
}

const text = `The accessibility review found two focus states that were visually too subtle in dark mode.

I checked the dialog, menu, and drawer paths because each one renders focusable controls inside a layered surface.

The dialog and drawer are fine. The menu needs the hover and focus tokens split so keyboard focus stays visible when the pointer is not involved.

I also recommend keeping the change in the style file instead of the primitive so the other themes can choose their own focus treatment later.`

const previewLength = 180

function MessageBubbleCollapsible() {
  const [open, setOpen] = React.useState(false)
  const isLong = text.length > previewLength
  const preview = `${text.slice(0, previewLength)}...`

  return (
    <Example title="Bubble Collapsible">
      <div className="flex w-full max-w-md flex-col gap-8">
        <Collapsible open={open} onOpenChange={setOpen}>
          <MessageBubble variant="muted" align="end">
            <MessageBubbleContent className="whitespace-pre-line">
              <div>{open || !isLong ? text : preview}</div>
              {isLong ? (
                <CollapsibleTrigger
                  render={
                    <Button
                      variant="link"
                      className="gap-1 p-0 text-muted-foreground"
                    />
                  }
                >
                  {open ? "Show less" : "Show more"}
                  <IconPlaceholder
                    lucide="ChevronDownIcon"
                    tabler="IconChevronDown"
                    hugeicons="ArrowDown01Icon"
                    phosphor="CaretDownIcon"
                    remixicon="RiArrowDownSLine"
                    data-icon="inline-end"
                    className="group-data-panel-open/button:rotate-180"
                  />
                </CollapsibleTrigger>
              ) : null}
            </MessageBubbleContent>
          </MessageBubble>
        </Collapsible>
        <MessageBubble variant="ghost">
          <MessageBubbleContent>
            <span className="whitespace-pre-wrap">
              {`Ghost bubbles work for assistant text and other content that should not be framed.

This is perfect for assistant messages that should not have a frame and can take the full width of the container.

Use this for content that needs the whole row.`}
            </span>
          </MessageBubbleContent>
        </MessageBubble>
      </div>
    </Example>
  )
}

function MessageBubbleWithReactions() {
  return (
    <Example title="Reaction Placement">
      <div className="flex w-full max-w-md flex-col gap-12">
        <Marker variant="separator">
          <MarkerContent>side=bottom align=end</MarkerContent>
        </Marker>
        <MessageBubble>
          <MessageBubbleContent>
            This is a one line message.
          </MessageBubbleContent>
          <MessageReactions
            side="bottom"
            align="end"
            role="img"
            aria-label="Reaction: thumbs up"
          >
            <Emoji emoji="👍" />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="secondary" align="end">
          <MessageBubbleContent>
            A longer message that wraps across lines so the reaction offset is
            easier to inspect.
          </MessageBubbleContent>
          <MessageReactions
            side="bottom"
            align="start"
            role="img"
            aria-label="Reactions: thumbs up, surprised"
          >
            <Emoji emoji="👍" />
            <Emoji emoji="😮" />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="tinted">
          <MessageBubbleContent>
            A longer message that wraps across lines so the reaction offset is
            easier to inspect.
          </MessageBubbleContent>
          <MessageReactions
            side="bottom"
            align="end"
            role="img"
            aria-label="Reactions: thumbs up, surprised, fire, eyes, and 8 more"
          >
            <Emoji emoji="👍" />
            <Emoji emoji="😮" />
            <Emoji emoji="🔥" />
            <Emoji emoji="👀" />
            <span>+8</span>
          </MessageReactions>
        </MessageBubble>
        <Marker variant="separator">
          <MarkerContent>side=bottom align=start</MarkerContent>
        </Marker>
        <MessageBubble variant="secondary">
          <MessageBubbleContent>
            This is a one line message.
          </MessageBubbleContent>
          <MessageReactions
            side="bottom"
            align="start"
            role="img"
            aria-label="Reaction: fire"
          >
            <Emoji emoji="🔥" />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="secondary">
          <MessageBubbleContent>
            A longer message that wraps across lines so the reaction offset is
            easier to inspect.
          </MessageBubbleContent>
          <MessageReactions
            side="bottom"
            align="start"
            role="img"
            aria-label="Reactions: thumbs up, surprised, fire, eyes"
          >
            <Emoji emoji="👍" />
            <Emoji emoji="😮" />
            <Emoji emoji="🔥" />
            <Emoji emoji="👀" />
          </MessageReactions>
        </MessageBubble>
        <Marker variant="separator">
          <MarkerContent>side=top align=start</MarkerContent>
        </Marker>
        <MessageBubble variant="secondary">
          <MessageBubbleContent>
            This is a one line message.
          </MessageBubbleContent>
          <MessageReactions
            side="top"
            align="start"
            role="img"
            aria-label="Reaction: fire"
          >
            <Emoji emoji="🔥" />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="secondary">
          <MessageBubbleContent>
            A longer message that wraps across lines so the reaction offset is
            easier to inspect.
          </MessageBubbleContent>
          <MessageReactions
            side="top"
            align="start"
            role="img"
            aria-label="Reactions: thumbs up, surprised, fire, eyes"
          >
            <Emoji emoji="👍" />
            <Emoji emoji="😮" />
            <Emoji emoji="🔥" />
            <Emoji emoji="👀" />
          </MessageReactions>
        </MessageBubble>
        <Marker variant="separator">
          <MarkerContent>side=bottom align=end</MarkerContent>
        </Marker>
        <MessageBubble variant="muted">
          <MessageBubbleContent>
            This is a one line message.
          </MessageBubbleContent>
          <MessageReactions
            side="top"
            align="end"
            role="img"
            aria-label="Reaction: thumbs up"
          >
            <Emoji emoji="👍" />
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="muted">
          <MessageBubbleContent>
            A longer message that wraps across lines so the reaction offset.
          </MessageBubbleContent>
          <MessageReactions
            side="top"
            align="end"
            role="img"
            aria-label="Reactions: thumbs up, surprised, fire, eyes"
            className="px-1.5 py-0.5"
          >
            <Emoji emoji="👍" />
            <Emoji emoji="😮" />
            <Emoji emoji="🔥" />
            <Emoji emoji="👀" />
          </MessageReactions>
        </MessageBubble>
      </div>
    </Example>
  )
}

function MessageReactionsButtons() {
  return (
    <Example title="Reaction Buttons">
      <div className="flex w-full max-w-md flex-col gap-8">
        <MessageBubble>
          <MessageBubbleContent>
            This is a one line message.
          </MessageBubbleContent>
          <MessageReactions>
            <Button
              variant="outline"
              size="xs"
              onClick={() =>
                toast("You clicked the button in the bubble reaction")
              }
            >
              Button
            </Button>
          </MessageReactions>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>
            This is a one line message.
          </MessageBubbleContent>
          <MessageReactions align="start">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => toast("Confetti!")}
            >
              <Emoji emoji="🎉" />
            </Button>
          </MessageReactions>
        </MessageBubble>
        <MessageBubble variant="tinted">
          <MessageBubbleContent>
            We are going to the movies first then dinner. Are you in?
          </MessageBubbleContent>
          <MessageReactions className="gap-1 bg-background">
            <Button
              variant="secondary"
              size="icon-xs"
              aria-label="Thumbs up"
              onClick={() => toast("You agree!")}
            >
              <IconPlaceholder
                lucide="ThumbsUpIcon"
                tabler="IconThumbUp"
                hugeicons="ThumbsUpIcon"
                phosphor="ThumbsUpIcon"
                remixicon="RiThumbUpLine"
              />
            </Button>
            <Button
              variant="secondary"
              size="icon-xs"
              aria-label="Thumbs down"
              onClick={() => toast("You disagree!")}
            >
              <IconPlaceholder
                lucide="ThumbsDownIcon"
                tabler="IconThumbDown"
                hugeicons="ThumbsDownIcon"
                phosphor="ThumbsDownIcon"
                remixicon="RiThumbDownLine"
              />
            </Button>
          </MessageReactions>
        </MessageBubble>
      </div>
    </Example>
  )
}

function MessageBubbleAlignment() {
  return (
    <Example title="Bubble Alignment">
      <div className="flex w-full max-w-md flex-col gap-8">
        <MessageBubble variant="muted">
          <MessageBubbleContent>
            This bubble is aligned to the start.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>
            This bubble is aligned to the end.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="muted">
          <MessageBubbleContent>
            This multiline bubble is aligned to the start. The corners should
            adjust when the text wraps to show the grouped side of the
            conversation.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>
            This multiline bubble is aligned to the end. It should sit on the
            opposite side with the matching corner radius for wrapped text.
          </MessageBubbleContent>
        </MessageBubble>
      </div>
    </Example>
  )
}

const quickReplies = [
  {
    label: "I need help with my account.",
    message: "I need help with my account.",
  },
  {
    label: "I forgot my password.",
    message: "I forgot my password.",
  },
  {
    label:
      "I have another question. I'd like to talk to a human. Can you help me?",
    message: "I have another question.",
  },
]

function MessageBubbleButtonLinks() {
  return (
    <Example title="Bubble Links and Buttons">
      <div className="flex w-full max-w-md flex-col gap-8">
        <MessageBubble>
          <MessageBubbleContent render={<a href="#" />}>
            This bubble is a link.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="secondary">
          <MessageBubbleContent render={<button type="button" />}>
            This one is a button you can click.
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="muted">
          <MessageBubbleContent render={<button type="button" />}>
            You can also do tinted buttons. Even ones that are multilines.
          </MessageBubbleContent>
        </MessageBubble>
        <Marker variant="separator">
          <MarkerContent>Chat Suggestions</MarkerContent>
        </Marker>
        <MessageBubble>
          <MessageBubbleContent>How can I help you today?</MessageBubbleContent>
        </MessageBubble>
        <MessageBubbleGroup>
          {quickReplies.map((reply) => (
            <MessageBubble key={reply.label} variant="outline" align="end">
              <MessageBubbleContent
                className="border-dashed border-primary-mark"
                render={
                  <button type="button" onClick={() => toast(reply.message)} />
                }
              >
                {reply.label}
              </MessageBubbleContent>
            </MessageBubble>
          ))}
        </MessageBubbleGroup>
      </div>
    </Example>
  )
}
