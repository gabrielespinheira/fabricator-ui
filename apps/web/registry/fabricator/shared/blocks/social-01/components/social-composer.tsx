"use client"

import * as React from "react"
import { cn } from "cn"

import {
  SocialAvatar,
  SocialIconButton,
} from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import { SocialQuote } from "@/registry/bases/__base__/blocks/social-01/components/social-post"
import {
  getDraftKey,
  type SocialTarget,
  useSocialContext,
} from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  canPost,
  getRemaining,
  POLL_OPTIONS,
  POST_MEDIA,
  type SocialDraft,
  type SocialMedia,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/bases/__base__/ui/drawer"
import { EmojiPicker } from "@/registry/bases/__base__/ui/emoji-picker"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/registry/bases/__base__/ui/input-group"
import {
  MediaGrid,
  MediaGridItem,
} from "@/registry/bases/__base__/ui/media-grid"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"

/** A chosen file, once it says how big its picture is. */
function readMedia(file: File): Promise<SocialMedia> {
  const src = URL.createObjectURL(file)
  const media = { id: src, src, alt: file.name }
  return new Promise((resolve, reject) => {
    if (file.type.startsWith("video/")) {
      const video = document.createElement("video")
      video.preload = "metadata"
      video.onloadedmetadata = () =>
        resolve({
          ...media,
          kind: "video",
          width: video.videoWidth,
          height: video.videoHeight,
          duration: video.duration,
        })
      video.onerror = reject
      video.src = src
      return
    }
    const image = new Image()
    image.onload = () =>
      resolve({
        ...media,
        kind: "image",
        width: image.naturalWidth,
        height: image.naturalHeight,
      })
    image.onerror = reject
    image.src = src
  })
}

const canShow = ({ type }: File) => /^(image|video)\//.test(type)

const DAYS = [
  { label: "1 day", value: 1 },
  { label: "3 days", value: 3 },
  { label: "7 days", value: 7 },
]

function PollEditor({
  poll,
  onChange,
}: {
  poll: NonNullable<SocialDraft["poll"]>
  onChange: (poll: SocialDraft["poll"]) => void
}) {
  const setOption = (at: number, value: string) =>
    onChange({
      ...poll,
      options: poll.options.map((option, index) =>
        index === at ? value : option
      ),
    })
  return (
    <fieldset className="flex w-full flex-col gap-(--density-8) rounded-(--radius-control) border p-(--density-12)">
      <legend className="sr-only">Poll</legend>
      {poll.options.map((option, index) => (
        <div key={index} className="flex items-center gap-(--density-4)">
          <Input
            aria-label={`Answer ${index + 1}`}
            placeholder={`Answer ${index + 1}`}
            maxLength={POLL_OPTIONS.length}
            // The question may already be written.
            autoFocus={index === 0}
            value={option}
            onChange={(event) => setOption(index, event.target.value)}
          />
          {poll.options.length > POLL_OPTIONS.min && (
            <SocialIconButton
              label={`Remove answer ${index + 1}`}
              onClick={() =>
                onChange({
                  ...poll,
                  options: poll.options.filter((_, at) => at !== index),
                })
              }
            >
              {socialIcons.close}
            </SocialIconButton>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-(--density-8)">
        {poll.options.length < POLL_OPTIONS.max && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({ ...poll, options: [...poll.options, ""] })
            }
          >
            {socialIcons.add}
            Add answer
          </Button>
        )}
        <Select
          items={DAYS}
          value={poll.days}
          onValueChange={(days) => days && onChange({ ...poll, days })}
        >
          <SelectTrigger
            size="sm"
            aria-label="How long people can vote"
            className="ms-auto w-auto"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAYS.map(({ label, value }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
          Remove poll
        </Button>
      </div>
    </fieldset>
  )
}

/** Characters left, said once they're running out. */
function Remaining({ text }: { text: string }) {
  const remaining = getRemaining(text.trim())
  if (remaining > 40) return null
  return (
    <span
      role="status"
      aria-label={
        remaining < 0
          ? `${-remaining} characters too many`
          : `${remaining} characters left`
      }
      className={cn(
        "type-sm tabular-nums",
        remaining < 0 ? "text-destructive-text" : "text-muted-foreground"
      )}
    >
      {remaining}
    </span>
  )
}

/** Words, up to four pictures or a poll. What's written stays until it's posted. */
export function SocialComposer({
  target,
  placeholder,
  autoFocus = false,
  className,
}: {
  target: SocialTarget
  placeholder: string
  autoFocus?: boolean
  className?: string
}) {
  const { getDraft, getPost, me, notify, post, setDraft } = useSocialContext()
  const key = getDraftKey(target)
  const draft = getDraft(key)
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const pickerRef = React.useRef<HTMLInputElement>(null)
  const [isPicking, setPicking] = React.useState(false)
  const isReady = canPost(draft)
  const change = (next: Partial<SocialDraft>) =>
    setDraft(key, { ...draft, ...next })

  // A picture takes a moment to say its size, and the words go on meanwhile.
  const latest = React.useRef(draft)
  React.useLayoutEffect(() => {
    latest.current = draft
  })

  async function addFiles(files: readonly File[]) {
    const read = await Promise.allSettled(files.filter(canShow).map(readMedia))
    const added = read.flatMap((entry) =>
      entry.status === "fulfilled" ? entry.value : []
    )
    const { media } = latest.current
    if (added.length < files.length)
      notify("Some of those files aren’t pictures or videos.")
    else if (media.length + added.length > POST_MEDIA)
      notify(`A post holds ${POST_MEDIA} pictures.`)
    if (added.length > 0)
      setDraft(key, {
        ...latest.current,
        media: [...media, ...added].slice(0, POST_MEDIA),
      })
  }

  const submit = () => {
    if (isReady) post(target)
  }

  /** Puts an emoji where the caret is. */
  function insert(emoji: string) {
    const field = fieldRef.current
    const start = field?.selectionStart ?? draft.text.length
    const end = field?.selectionEnd ?? start
    change({ text: draft.text.slice(0, start) + emoji + draft.text.slice(end) })
    setPicking(false)
    requestAnimationFrame(() => {
      field?.focus()
      field?.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  return (
    <div className={cn("flex gap-(--density-12)", className)}>
      <SocialAvatar person={me} className="mt-(--density-2)" />
      <InputGroup
        className="h-auto min-w-0 flex-1"
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) event.preventDefault()
        }}
        onDrop={(event) => {
          if (event.dataTransfer.files.length === 0) return
          event.preventDefault()
          void addFiles([...event.dataTransfer.files])
        }}
      >
        <InputGroupTextarea
          ref={fieldRef}
          aria-label={placeholder}
          placeholder={placeholder}
          autoFocus={autoFocus}
          rows={1}
          className="field-sizing-content max-h-72 min-h-0 leading-normal"
          value={draft.text}
          onChange={(event) => change({ text: event.target.value })}
          onPaste={(event) => {
            const files = [...event.clipboardData.files]
            if (files.length === 0) return
            event.preventDefault()
            void addFiles(files)
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey))
              return
            event.preventDefault()
            submit()
          }}
        />
        {(draft.media.length > 0 || draft.poll || target.quoteOf) && (
          <InputGroupAddon
            align="block-end"
            className="cursor-default flex-col items-stretch text-foreground"
          >
            {draft.media.length > 0 && (
              <MediaGrid maxHeight={280}>
                {draft.media.map((media) => (
                  <MediaGridItem
                    key={media.id}
                    file={{
                      name: media.alt,
                      src: media.src,
                      type: media.kind === "video" ? "video/mp4" : "image/jpeg",
                    }}
                    width={media.width}
                    height={media.height}
                    duration={media.duration}
                    onRemove={() =>
                      change({
                        media: draft.media.filter(({ id }) => id !== media.id),
                      })
                    }
                  />
                ))}
              </MediaGrid>
            )}
            {draft.poll && (
              <PollEditor
                poll={draft.poll}
                onChange={(poll) => change({ poll })}
              />
            )}
            {target.quoteOf && <SocialQuote post={getPost(target.quoteOf)} />}
          </InputGroupAddon>
        )}
        <InputGroupAddon align="block-end" className="gap-(--density-2)">
          <SocialIconButton
            label="Add pictures or a video"
            disabled={draft.poll !== null || draft.media.length >= POST_MEDIA}
            onClick={() => pickerRef.current?.click()}
          >
            {socialIcons.image}
          </SocialIconButton>
          <input
            ref={pickerRef}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(event) => {
              void addFiles([...(event.target.files ?? [])])
              event.target.value = ""
            }}
          />
          {!target.replyTo && !target.quoteOf && (
            <SocialIconButton
              label="Add a poll"
              disabled={draft.media.length > 0 || draft.poll !== null}
              onClick={() => change({ poll: { options: ["", ""], days: 1 } })}
            >
              {socialIcons.poll}
            </SocialIconButton>
          )}
          <Popover open={isPicking} onOpenChange={setPicking}>
            <PopoverTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label="Add emoji" />
              }
            >
              {socialIcons.emoji}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <EmojiPicker onEmojiSelect={insert} />
            </PopoverContent>
          </Popover>
          <div className="ms-auto flex items-center gap-(--density-10)">
            <Remaining text={draft.text} />
            <Button size="sm" disabled={!isReady} onClick={submit}>
              {target.replyTo ? "Reply" : "Post"}
            </Button>
          </div>
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}

/** Writing over the page you're on: a dialog, or a drawer on phones. */
export function SocialComposerOverlay({ isPhone }: { isPhone: boolean }) {
  const { compose, composing, getPerson, getPost } = useSocialContext()
  // Stays while it closes, so it doesn't empty on its way out.
  const [target, setTarget] = React.useState<SocialTarget>({})
  if (composing && composing !== target) setTarget(composing)
  const answered = getPost(target.replyTo)
  const author = getPerson(answered?.authorId)
  const title = answered
    ? `Reply to ${author?.name}`
    : target.quoteOf
      ? "Quote a post"
      : "New post"
  const dialog = {
    open: composing !== null,
    onOpenChange: (open: boolean) => {
      if (!open) compose(null)
    },
  }
  const body = (
    <div className="flex min-w-0 flex-col gap-(--density-12)">
      {answered && (
        <blockquote className="line-clamp-3 border-s-2 ps-(--density-12) type-base wrap-break-word text-muted-foreground">
          {answered.text}
        </blockquote>
      )}
      <SocialComposer
        target={target}
        autoFocus
        placeholder={answered ? "Post your reply" : "What’s happening?"}
      />
    </div>
  )
  if (isPhone)
    return (
      <Drawer {...dialog} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="truncate">{title}</DrawerTitle>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto px-(--density-16) pt-(--density-4) pb-[max(var(--density-16),env(safe-area-inset-bottom))]">
            {body}
          </div>
        </DrawerContent>
      </Drawer>
    )
  return (
    <Dialog {...dialog}>
      <DialogContent className="sm:max-w-144">
        <DialogHeader>
          <DialogTitle className="truncate pe-(--density-32)">
            {title}
          </DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}
