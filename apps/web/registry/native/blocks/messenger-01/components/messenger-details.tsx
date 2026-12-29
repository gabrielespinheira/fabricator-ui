import * as React from "react"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { Image, Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { ME_PERSON } from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-data"
import {
  type Conversation,
  describeFile,
  formatClock,
  formatListTime,
  getSharedMedia,
  type Person,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerAvatar } from "@/registry/native/blocks/messenger-01/components/messenger-avatar"
import { type Photo } from "@/registry/native/blocks/messenger-01/components/messenger-message-body"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/native/ui/app-shell"
import { AspectRatio } from "@/registry/native/ui/aspect-ratio"
import { Field, FieldLabel } from "@/registry/native/ui/field"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"

// Two rows of three photos; the rest are in the transcript.
const PHOTO_COUNT = 6
const PHOTO_COLUMNS = 3

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <View className="gap-(--density-8)">
      <Text variant="sm" tone="muted" role="heading">
        {title}
      </Text>
      {children}
    </View>
  )
}

/**
 * The website's two-column grid: the labels take the widest one's width, so
 * a value that wraps stays in its column.
 */
function ContactFacts({
  contact,
  now,
  timeFormat,
}: {
  contact: Person
  now: number
  timeFormat: TimeFormat
}) {
  const [labelWidth, setLabelWidth] = React.useState(0)
  const facts = [
    { label: "Role", value: contact.role },
    {
      label: "Local time",
      value: contact.timeZone
        ? formatClock(now, { ...timeFormat, timeZone: contact.timeZone })
        : undefined,
    },
    { label: "Email", value: contact.email },
    { label: "Phone", value: contact.phone },
  ].filter(({ value }) => value !== undefined)

  return (
    <View className="gap-(--density-6)">
      {facts.map((fact) => (
        <View
          key={fact.label}
          accessible
          className="flex-row gap-(--density-16)"
        >
          <Text
            tone="muted"
            style={labelWidth > 0 ? { minWidth: labelWidth } : undefined}
            onLayout={(event) => {
              const { width } = event.nativeEvent.layout
              setLabelWidth((widest) => Math.max(widest, width))
            }}
          >
            {fact.label}
          </Text>
          <Text tabular className="min-w-0 flex-1">
            {fact.value}
          </Text>
        </View>
      ))}
    </View>
  )
}

function MemberRow({
  name,
  detail,
  avatar,
  isOnline,
}: {
  name: string
  detail?: string
  avatar?: string
  isOnline: boolean
}) {
  return (
    <Item role="listitem" size="xs" className="flex-nowrap px-0">
      <ItemMedia>
        <MessengerAvatar name={name} src={avatar} isOnline={isOnline} />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle>{name}</ItemTitle>
        {detail ? <ItemDescription>{detail}</ItemDescription> : null}
      </ItemContent>
    </Item>
  )
}

/**
 * What the conversation's header can't hold: how to reach the person or who
 * is in the group, what was shared, and whether it makes a sound.
 */
export function MessengerDetails({
  conversation,
  members,
  now,
  timeFormat,
  onMutedChange,
  onOpenPhoto,
}: {
  conversation: Conversation
  members: Person[]
  now: number
  timeFormat: TimeFormat
  onMutedChange: (isMuted: boolean) => void
  onOpenPhoto: (photo: Photo) => void
}) {
  const insets = useSafeAreaInsets()
  // The website's size-6 file icons, and the room under the last section.
  const space = parseNumber(useCSSVariable("--density-24"), 24)
  const contact = conversation.kind === "direct" ? members[0] : undefined
  const { photos, files } = getSharedMedia(conversation.messages)
  const shown = photos.slice(0, PHOTO_COUNT)
  const photoRows = Array.from(
    { length: Math.ceil(shown.length / PHOTO_COLUMNS) },
    (_, index) =>
      shown.slice(index * PHOTO_COLUMNS, (index + 1) * PHOTO_COLUMNS)
  )

  return (
    <>
      <AppShellPanelHeader className="ps-(--density-16)">
        <AppShellPanelTitle>Details</AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent
        contentContainerClassName="gap-(--density-gap-24) px-(--density-16) pt-(--density-8)"
        contentContainerStyle={{
          paddingBottom: Math.max(space, insets.bottom),
        }}
      >
        {contact ? (
          <Section title="Contact">
            <ContactFacts contact={contact} now={now} timeFormat={timeFormat} />
          </Section>
        ) : (
          <Section title={`${members.length + 1} people`}>
            <ItemGroup className="gap-0">
              {members.map((person) => (
                <MemberRow
                  key={person.id}
                  name={person.name}
                  detail={person.role}
                  avatar={person.avatar}
                  isOnline={person.presence.kind === "online"}
                />
              ))}
              <MemberRow
                name={ME_PERSON.name}
                detail="You"
                avatar={ME_PERSON.avatarUrl}
                isOnline
              />
            </ItemGroup>
          </Section>
        )}

        {photos.length > 0 ? (
          <Section title={`Photos · ${photos.length}`}>
            <View className="gap-(--density-4)">
              {photoRows.map((row) => (
                <View key={row[0]?.id} className="flex-row gap-(--density-4)">
                  {Array.from({ length: PHOTO_COLUMNS }, (_, index) => {
                    const photo = row[index]
                    if (!photo)
                      return <View key={`empty-${index}`} className="flex-1" />
                    return (
                      <Pressable
                        key={photo.id}
                        role="button"
                        accessibilityLabel={`Open photo: ${photo.body.alt}`}
                        onPress={() => onOpenPhoto(photo.body)}
                        className="flex-1 overflow-hidden rounded-(--radius-control) active:opacity-70"
                      >
                        <AspectRatio ratio={1}>
                          <Image
                            source={{ uri: photo.body.src }}
                            resizeMode="cover"
                            className="size-full"
                          />
                        </AspectRatio>
                      </Pressable>
                    )
                  })}
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {files.length > 0 ? (
          <Section title={`Files · ${files.length}`}>
            <ItemGroup className="gap-0">
              {files.map(({ id, body, sentAt }) => (
                <Item
                  key={id}
                  role="listitem"
                  size="xs"
                  className="flex-nowrap px-0"
                >
                  <ItemMedia>
                    <FileTypeIcon name={body.name} size={space} />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle numberOfLines={2}>{body.name}</ItemTitle>
                    <ItemDescription>
                      {describeFile(body.name, body.size)},{" "}
                      {formatListTime(sentAt, now, timeFormat)}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </Section>
        ) : null}

        <Field orientation="horizontal">
          <FieldLabel>Mute notifications</FieldLabel>
          <Switch
            checked={conversation.isMuted}
            onCheckedChange={onMutedChange}
          />
        </Field>
      </AppShellPanelContent>
    </>
  )
}
