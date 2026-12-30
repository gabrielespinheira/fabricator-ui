import * as React from "react"
import {
  ImageIcon,
  ListChecksIcon,
  PlusIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Keyboard, Pressable, ScrollView, View } from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"

import {
  getDraftKey,
  SocialContext,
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
import {
  getMediaUrl,
  SocialAvatar,
  toMediaFile,
} from "@/registry/native/blocks/social-01/components/social-controls"
import { SocialQuote } from "@/registry/native/blocks/social-01/components/social-post"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/registry/native/ui/input-group"
import { MediaGrid, MediaGridItem } from "@/registry/native/ui/media-grid"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

/**
 * Pictures already in the feed, in place of the ones on the phone: read those
 * with expo-image-picker, or your app's own picker.
 */
function usePictures(): SocialMedia[] {
  const { posts } = useSocialContext()
  return posts
    .flatMap(({ media }) => media ?? [])
    .filter(({ kind }) => kind === "image")
    .slice(0, 8)
}

function PictureStrip({ draft, onChange }: EditorProps) {
  const pictures = usePictures().filter(
    ({ id }) => !draft.media.some((media) => media.id === id)
  )
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      className="w-full"
      contentContainerClassName="gap-(--density-8)"
    >
      {pictures.map((picture) => (
        <Pressable
          key={picture.id}
          accessibilityRole="button"
          accessibilityLabel={`Add picture: ${picture.alt}`}
          className="size-20 overflow-hidden rounded-(--radius-control) bg-muted active:opacity-70"
          onPress={() => onChange({ media: [...draft.media, picture] })}
        >
          <Image
            source={{ uri: getMediaUrl(picture.src) }}
            resizeMode="cover"
            className="size-full"
          />
        </Pressable>
      ))}
    </ScrollView>
  )
}

type EditorProps = {
  draft: SocialDraft
  onChange: (next: Partial<SocialDraft>) => void
}

const DAYS = [1, 3, 7]

function PollEditor({
  poll,
  onChange,
}: {
  poll: NonNullable<SocialDraft["poll"]>
  onChange: EditorProps["onChange"]
}) {
  const setOptions = (options: string[]) =>
    onChange({ poll: { ...poll, options } })
  return (
    <View
      accessibilityLabel="Poll"
      className="w-full gap-(--density-8) rounded-(--radius-control) border border-border p-(--density-12)"
    >
      {poll.options.map((option, index) => (
        <View key={index} className="flex-row items-center gap-(--density-4)">
          <Input
            accessibilityLabel={`Answer ${index + 1}`}
            placeholder={`Answer ${index + 1}`}
            maxLength={POLL_OPTIONS.length}
            // The question may already be written.
            autoFocus={index === 0}
            className="flex-1"
            value={option}
            onChangeText={(value) =>
              setOptions(
                poll.options.map((entry, at) => (at === index ? value : entry))
              )
            }
          />
          {poll.options.length > POLL_OPTIONS.min ? (
            <Button
              variant="ghost"
              size="icon-sm"
              accessibilityLabel={`Remove answer ${index + 1}`}
              onPress={() =>
                setOptions(poll.options.filter((_, at) => at !== index))
              }
            >
              <XIcon />
            </Button>
          ) : null}
        </View>
      ))}
      <View className="flex-row flex-wrap items-center gap-(--density-8)">
        <ToggleGroup
          size="sm"
          accessibilityLabel="How long people can vote"
          value={[String(poll.days)]}
          onValueChange={([days]) => {
            if (days) onChange({ poll: { ...poll, days: Number(days) } })
          }}
        >
          {DAYS.map((days) => (
            <ToggleGroupItem key={days} value={String(days)}>
              {days === 1 ? "1 day" : `${days} days`}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {poll.options.length < POLL_OPTIONS.max ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => setOptions([...poll.options, ""])}
          >
            <PlusIcon />
            Add answer
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          onPress={() => onChange({ poll: null })}
        >
          Remove poll
        </Button>
      </View>
    </View>
  )
}

/** Characters left, said once they're running out. */
function Remaining({ text }: { text: string }) {
  const remaining = getRemaining(text.trim())
  if (remaining > 40) return null
  return (
    <Text
      variant="sm"
      tabular
      tone={remaining < 0 ? "destructive" : "muted"}
      accessibilityLiveRegion="polite"
      accessibilityLabel={
        remaining < 0
          ? `${-remaining} characters too many`
          : `${remaining} characters left`
      }
    >
      {remaining}
    </Text>
  )
}

/** A place's draft, and what can be done with it. */
function useComposer(target: SocialTarget) {
  const { getDraft, post, setDraft } = useSocialContext()
  const [isPicking, setPicking] = React.useState(false)
  const key = getDraftKey(target)
  const draft = getDraft(key)
  const canAdd = draft.poll === null && draft.media.length < POST_MEDIA
  return {
    target,
    draft,
    onChange: (next: Partial<SocialDraft>) =>
      setDraft(key, { ...draft, ...next }),
    canAdd,
    isPicking: isPicking && canAdd,
    setPicking,
    submit: () => {
      Keyboard.dismiss()
      setPicking(false)
      post(target)
    },
  }
}

type Composer = ReturnType<typeof useComposer>

const hasExtras = ({ draft, target }: Composer) =>
  draft.media.length > 0 || draft.poll !== null || target.quoteOf !== undefined

/** What goes with the words: pictures, a poll or another post. */
function ComposerExtras({
  composer,
  maxHeight,
}: {
  composer: Composer
  maxHeight: number
}) {
  const { draft, onChange, target } = composer
  const { getPost } = useSocialContext()
  return (
    <>
      {draft.media.length > 0 ? (
        <MediaGrid maxHeight={maxHeight}>
          {draft.media.map((media) => (
            <MediaGridItem
              key={media.id}
              file={toMediaFile(media)}
              alt={media.alt}
              width={media.width}
              height={media.height}
              onRemove={() =>
                onChange({
                  media: draft.media.filter(({ id }) => id !== media.id),
                })
              }
            />
          ))}
        </MediaGrid>
      ) : null}
      {draft.poll ? <PollEditor poll={draft.poll} onChange={onChange} /> : null}
      {target.quoteOf ? <SocialQuote post={getPost(target.quoteOf)} /> : null}
    </>
  )
}

function ComposerTools({ composer }: { composer: Composer }) {
  const { canAdd, draft, isPicking, onChange, setPicking, submit, target } =
    composer
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        accessibilityLabel="Add pictures"
        aria-expanded={isPicking}
        disabled={!canAdd}
        onPress={() => setPicking(!isPicking)}
      >
        <ImageIcon />
      </Button>
      {target.replyTo || target.quoteOf ? null : (
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel="Add a poll"
          disabled={draft.media.length > 0 || draft.poll !== null}
          onPress={() => onChange({ poll: { options: ["", ""], days: 1 } })}
        >
          <ListChecksIcon />
        </Button>
      )}
      <View className="ms-auto flex-row items-center gap-(--density-10)">
        <Remaining text={draft.text} />
        <Button size="sm" disabled={!canPost(draft)} onPress={submit}>
          {target.replyTo ? "Reply" : "Post"}
        </Button>
      </View>
    </>
  )
}

/** Words, up to four pictures or a poll. What's written stays until it's posted. */
export function SocialComposer({
  target,
  placeholder,
  autoFocus = false,
}: {
  target: SocialTarget
  placeholder: string
  autoFocus?: boolean
}) {
  const { me } = useSocialContext()
  const composer = useComposer(target)
  return (
    <View className="flex-row gap-(--density-12)">
      <SocialAvatar person={me} className="mt-(--density-2)" />
      <InputGroup className="h-auto min-w-0 flex-1">
        <InputGroupTextarea
          accessibilityLabel={placeholder}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="max-h-72 min-h-0"
          value={composer.draft.text}
          onChangeText={(text) => composer.onChange({ text })}
        />
        {hasExtras(composer) ? (
          <InputGroupAddon
            align="block-end"
            className="flex-col items-stretch gap-(--density-8)"
          >
            <ComposerExtras composer={composer} maxHeight={280} />
          </InputGroupAddon>
        ) : null}
        {composer.isPicking ? (
          <InputGroupAddon align="block-end">
            <PictureStrip {...composer} />
          </InputGroupAddon>
        ) : null}
        <InputGroupAddon align="block-end" className="gap-(--density-2)">
          <ComposerTools composer={composer} />
        </InputGroupAddon>
      </InputGroup>
    </View>
  )
}

// The drawer is the field's frame.
const BARE = {
  backgroundColor: "transparent",
  borderWidth: 0,
  boxShadow: "none",
  paddingHorizontal: 0,
}

/** A phone's: the buttons stay over the keyboard while the rest scrolls. */
function DrawerComposer({
  target,
  placeholder,
  children,
}: {
  target: SocialTarget
  placeholder: string
  children?: React.ReactNode
}) {
  const { me } = useSocialContext()
  const composer = useComposer(target)
  const isKeyboardOpen = useKeyboardState((state) => state.isVisible)
  return (
    <>
      <SheetSurfaceScrollView
        keyboardShouldPersistTaps="handled"
        className="shrink"
        contentContainerClassName="gap-(--density-12) px-(--density-16) pt-(--density-4) pb-(--density-12)"
      >
        {children}
        <View className="flex-row gap-(--density-12)">
          <SocialAvatar person={me} className="mt-(--density-2)" />
          <View className="min-w-0 flex-1 gap-(--density-8)">
            <Textarea
              accessibilityLabel={placeholder}
              placeholder={placeholder}
              autoFocus
              className="min-h-20"
              style={BARE}
              value={composer.draft.text}
              onChangeText={(text) => composer.onChange({ text })}
            />
            <ComposerExtras composer={composer} maxHeight={200} />
          </View>
        </View>
      </SheetSurfaceScrollView>
      <View
        className={cn(
          "shrink-0 gap-(--density-10) border-t border-border px-(--density-16) pt-(--density-10)",
          // Clear of the home indicator, until the keyboard covers it.
          isKeyboardOpen ? "pb-(--density-10)" : "pb-safe-or-3"
        )}
      >
        {composer.isPicking ? <PictureStrip {...composer} /> : null}
        <View className="flex-row items-center gap-(--density-2)">
          <ComposerTools composer={composer} />
        </View>
      </View>
    </>
  )
}

/** Writing over the page you're on: a dialog, or a drawer on phones. */
export function SocialComposerOverlay({ isPhone }: { isPhone: boolean }) {
  const social = useSocialContext()
  const { compose, composing, getPerson, getPost } = social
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
  const placeholder = answered ? "Post your reply" : "What’s happening?"
  const dialog = {
    open: composing !== null,
    onOpenChange: (open: boolean) => {
      if (open) return
      Keyboard.dismiss()
      compose(null)
    },
  }
  const quoted = answered ? (
    <View className="border-s-2 border-border ps-(--density-12)">
      <Text tone="muted" lines={3}>
        {answered.text}
      </Text>
    </View>
  ) : null
  // A drawer's and a dialog's content is drawn outside the app.
  if (isPhone)
    return (
      <Drawer {...dialog} showSwipeHandle>
        <DrawerContent>
          <SocialContext value={social}>
            <DrawerHeader>
              <DrawerTitle numberOfLines={1}>{title}</DrawerTitle>
            </DrawerHeader>
            <DrawerComposer target={target} placeholder={placeholder}>
              {quoted}
            </DrawerComposer>
          </SocialContext>
        </DrawerContent>
      </Drawer>
    )
  return (
    <Dialog {...dialog}>
      <DialogContent className="sm:max-w-144">
        <SocialContext value={social}>
          <DialogHeader>
            <DialogTitle numberOfLines={1} className="pe-(--density-32)">
              {title}
            </DialogTitle>
          </DialogHeader>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            className="shrink"
            contentContainerClassName="gap-(--density-12)"
          >
            {quoted}
            <SocialComposer
              target={target}
              autoFocus
              placeholder={placeholder}
            />
          </ScrollView>
        </SocialContext>
      </DialogContent>
    </Dialog>
  )
}
