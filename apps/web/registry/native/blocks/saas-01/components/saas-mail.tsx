import * as React from "react"
import { cn } from "cn"
import { ScrollView, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  getMailBox,
  type MailBox,
  searchMails,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-lists"
import {
  ME,
  type SaasMail,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasComposer } from "@/registry/native/blocks/saas-01/components/saas-composer"
import { SaasMailCompose } from "@/registry/native/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaitingRecord,
  SaasWaitingRows,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  NameAvatar,
  PersonAvatar,
  SaasFoot,
  SaasHeader,
  SaasIconButton,
  SaasLinkButton,
  SaasList,
  SaasRow,
  SaasSubSidebar,
  useSaasListPage,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { InputSearch } from "@/registry/native/ui/input-group"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

function MailAvatar({
  mail,
  size,
}: {
  mail: SaasMail
  size?: "default" | "lg"
}) {
  return mail.personId ? (
    <PersonAvatar id={mail.personId} size={size} />
  ) : (
    <NameAvatar name={mail.from} size={size} />
  )
}

export function SaasMailApp() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("mail")
  const isListPage = useSaasListPage()
  const { size } = useAppShell()
  const [box, setBox] = React.useState<MailBox>("inbox")
  const [isComposing, setComposing] = React.useState(false)
  const mails = getMailBox(state.mails, box)
  // The open one can leave the box, by being archived; the next takes over.
  const mail = mails.find(({ id }) => id === state.open.mail) ?? mails[0]
  const isShown = !isLoading && (size !== "phone" || state.isDetail)

  const id = mail?.id
  const isUnread = mail?.isUnread ?? false
  React.useEffect(() => {
    if (isShown && id && isUnread) dispatch({ type: "mail-read", id })
  }, [dispatch, id, isShown, isUnread])

  const archive = ({ id, isArchived }: SaasMail) => {
    dispatch({ type: "mail-archive", id, isArchived: !isArchived })
    dispatch({ type: "back" })
    notifySaas(isArchived ? "Moved to the inbox" : "Archived", {
      label: "Undo",
      onClick: () => dispatch({ type: "mail-archive", id, isArchived }),
    })
  }

  return (
    <>
      <MailList
        isLoading={isLoading}
        mails={mails}
        box={box}
        onBoxChange={setBox}
        openId={isShown ? mail?.id : undefined}
        onCompose={() => setComposing(true)}
      />
      <SaasHeader title="Mail" detail={mail?.subject}>
        {mail && size === "phone" && state.isDetail ? (
          <SaasIconButton
            label={mail.isArchived ? "Move to inbox" : "Archive"}
            onPress={() => archive(mail)}
          >
            {mail.isArchived ? saasIcons.restore : saasIcons.archive}
          </SaasIconButton>
        ) : null}
        {size === "phone" ? (
          <SaasIconButton label="Compose" onPress={() => setComposing(true)}>
            {saasIcons.compose}
          </SaasIconButton>
        ) : (
          <Button size="sm" onPress={() => setComposing(true)}>
            {saasIcons.compose}
            Compose
          </Button>
        )}
      </SaasHeader>
      {isListPage ? null : isLoading ? (
        <SaasWaitingRecord />
      ) : mail ? (
        <OpenMail key={mail.id} mail={mail} onArchive={() => archive(mail)} />
      ) : (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {box === "inbox" ? saasIcons.done : saasIcons.archive}
            </EmptyMedia>
            <EmptyTitle>
              {box === "inbox" ? "Inbox zero" : "Nothing archived"}
            </EmptyTitle>
            <EmptyDescription>
              {box === "inbox"
                ? "You have answered or archived everything."
                : "Mail you archive waits here."}
            </EmptyDescription>
          </EmptyHeader>
          {box === "inbox" ? (
            <EmptyContent>
              <Button variant="outline" onPress={() => setBox("archive")}>
                Open the archive
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      )}
      <SaasMailCompose isOpen={isComposing} onOpenChange={setComposing} />
    </>
  )
}

function MailList({
  isLoading,
  mails,
  box,
  onBoxChange,
  openId,
  onCompose,
}: {
  isLoading: boolean
  mails: SaasMail[]
  box: MailBox
  onBoxChange: (box: MailBox) => void
  openId: string | undefined
  onCompose: () => void
}) {
  const { open } = useSaas()
  const [search, setSearch] = React.useState("")
  const found = searchMails(mails, search)

  return (
    <SaasSubSidebar
      label="Mail"
      action={
        <Button size="sm" onPress={onCompose}>
          {saasIcons.compose}
          Compose
        </Button>
      }
      filters={
        <>
          <InputSearch
            accessibilityLabel="Search mail"
            placeholder="Search mail"
            value={search}
            onValueChange={setSearch}
          />
          <ToggleGroup
            aria-label="Show"
            size="sm"
            value={[box]}
            onValueChange={([next]) => {
              if (next === "inbox" || next === "archive") onBoxChange(next)
            }}
          >
            <ToggleGroupItem value="inbox">Inbox</ToggleGroupItem>
            <ToggleGroupItem value="archive">Archive</ToggleGroupItem>
          </ToggleGroup>
        </>
      }
    >
      {isLoading ? (
        <SaasWaitingRows />
      ) : found.length === 0 ? (
        <Text
          tone="muted"
          className="px-(--density-8) py-(--density-gap-24) text-center"
        >
          {search.trim() ? `Nothing about “${search.trim()}”` : "Nothing here"}
        </Text>
      ) : (
        <SaasList selected={openId}>
          {found.map((mail) => (
            <SaasRow
              key={mail.id}
              id={mail.id}
              accessibilityLabel={[
                mail.isUnread ? "Unread" : "",
                mail.from,
                mail.subject,
                mail.time,
              ]
                .filter(Boolean)
                .join(", ")}
              media={<MailAvatar mail={mail} />}
              title={mail.from}
              meta={mail.time}
              description={mail.subject}
              end={
                mail.isUnread ? (
                  <View className="size-2 shrink-0 rounded-full bg-info-mark" />
                ) : null
              }
              isCurrent={mail.id === openId}
              onPress={() => open("mail", mail.id)}
            />
          ))}
        </SaasList>
      )}
    </SaasSubSidebar>
  )
}

function OpenMail({
  mail,
  onArchive,
}: {
  mail: SaasMail
  onArchive: () => void
}) {
  const { dispatch, open } = useSaas()
  const { size } = useAppShell()
  const [draft, setDraft] = React.useState("")
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const isReplying = React.useRef(false)
  const gutter =
    size === "phone" ? "px-(--density-16)" : "px-(--density-gap-24)"

  return (
    <KeyboardAvoidingView
      behavior="padding"
      automaticOffset
      style={{ flex: 1, minHeight: 0 }}
    >
      <ScrollView
        ref={scrollRef}
        // The keyboard is still up after a reply, so bring it above.
        onContentSizeChange={() => {
          if (!isReplying.current) return
          isReplying.current = false
          scrollRef.current?.scrollToEnd({ animated: false })
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        className="min-h-0 flex-1"
        contentContainerClassName={cn("pb-(--density-gap-24)", gutter)}
      >
        <View className="w-full max-w-3xl gap-(--density-gap-24) self-center">
          {size === "phone" ? null : (
            <View className="flex-row items-center gap-(--density-gap-16)">
              <Text
                variant="h2"
                role="heading"
                aria-level={2}
                className="min-w-0 flex-1"
              >
                {mail.subject}
              </Text>
              <Button variant="ghost" size="sm" onPress={onArchive}>
                {mail.isArchived ? saasIcons.restore : saasIcons.archive}
                {mail.isArchived ? "Move to inbox" : "Archive"}
              </Button>
            </View>
          )}
          <MailEntry
            avatar={<MailAvatar mail={mail} size="lg" />}
            name={mail.from}
            detail={`to me, ${mail.time}`}
          >
            {mail.paragraphs.map((paragraph) => (
              <Text key={paragraph} selectable>
                {paragraph}
              </Text>
            ))}
            {mail.links ? (
              <View className="flex-row flex-wrap gap-(--density-gap-8)">
                {mail.links.map((link) => (
                  <SaasLinkButton key={link.title} link={link} onOpen={open} />
                ))}
              </View>
            ) : null}
          </MailEntry>
          {mail.replies.map((text, index) => (
            <MailEntry
              key={index}
              avatar={<PersonAvatar id={ME} size="lg" />}
              name={PEOPLE[ME].name}
              detail={`to ${mail.from}, now`}
            >
              <Text selectable>{text}</Text>
            </MailEntry>
          ))}
        </View>
      </ScrollView>
      <SaasFoot className={cn("max-w-3xl", gutter)}>
        <SaasComposer
          label={`Reply to ${mail.from}`}
          draft={draft}
          onDraftChange={setDraft}
          onSend={(text) => {
            isReplying.current = true
            dispatch({ type: "mail-reply", id: mail.id, text })
            notifySaas(`Sent to ${mail.from}`)
          }}
        />
      </SaasFoot>
    </KeyboardAvoidingView>
  )
}

function MailEntry({
  avatar,
  name,
  detail,
  children,
}: {
  avatar: React.ReactNode
  name: string
  detail: string
  children: React.ReactNode
}) {
  return (
    <View className="flex-row gap-(--density-gap-12)">
      {avatar}
      <View className="min-w-0 flex-1 gap-(--density-gap-12)">
        <View>
          <Text weight="medium">{name}</Text>
          <Text variant="sm" tone="muted">
            {detail}
          </Text>
        </View>
        {children}
      </View>
    </View>
  )
}
