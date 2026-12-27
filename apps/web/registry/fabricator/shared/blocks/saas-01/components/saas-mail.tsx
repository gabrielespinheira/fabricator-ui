"use client"

import * as React from "react"

import { SaasComposer } from "@/registry/bases/__base__/blocks/saas-01/components/saas-composer"
import { SaasMailCompose } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaitingRecord,
  SaasWaitingRows,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  NameAvatar,
  PersonAvatar,
  SaasHeader,
  SaasIconButton,
  SaasLinkButton,
  SaasList,
  SaasPanes,
  SaasRow,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  ME,
  type SaasMail,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

type Box = "inbox" | "archive"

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

export default function SaasMailApp() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("mail")
  const { size } = useAppShell()
  const [box, setBox] = React.useState<Box>("inbox")
  const [isComposing, setComposing] = React.useState(false)
  const mails = state.mails.filter(
    ({ isArchived }) => isArchived === (box === "archive")
  )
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
      <SaasHeader title="Mail" detail={mail?.subject}>
        {mail && size === "phone" && state.isDetail && (
          <SaasIconButton
            label={mail.isArchived ? "Move to inbox" : "Archive"}
            onClick={() => archive(mail)}
          >
            {mail.isArchived ? saasIcons.restore : saasIcons.archive}
          </SaasIconButton>
        )}
        <Button size="sm" onClick={() => setComposing(true)}>
          {saasIcons.compose}
          Compose
        </Button>
      </SaasHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        <SaasPanes
          listLabel="Mail"
          listWidth="w-80"
          list={
            <MailList
              isLoading={isLoading}
              mails={mails}
              box={box}
              onBoxChange={setBox}
              openId={size === "phone" ? undefined : mail?.id}
            />
          }
        >
          {isLoading ? (
            <SaasWaitingRecord />
          ) : mail ? (
            <OpenMail
              key={mail.id}
              mail={mail}
              onArchive={() => archive(mail)}
            />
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
              {box === "inbox" && (
                <EmptyContent>
                  <Button variant="outline" onClick={() => setBox("archive")}>
                    Open the archive
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          )}
        </SaasPanes>
      </AppShellContent>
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
}: {
  isLoading: boolean
  mails: SaasMail[]
  box: Box
  onBoxChange: (box: Box) => void
  openId: string | undefined
}) {
  const { open } = useSaas()
  const [search, setSearch] = React.useState("")
  const query = search.trim().toLowerCase()
  const found = mails.filter(({ from, subject, paragraphs }) =>
    [from, subject, ...paragraphs].some((text) =>
      text.toLowerCase().includes(query)
    )
  )

  return (
    <>
      <div className="flex flex-col gap-(--density-gap-8) px-(--density-8) pb-(--density-8)">
        <InputGroup>
          <InputGroupAddon>{saasIcons.search}</InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search mail"
            placeholder="Search mail"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
        <ToggleGroup
          aria-label="Show"
          size="sm"
          value={[box]}
          onValueChange={([next]) => {
            if (next) onBoxChange(next as Box)
          }}
        >
          <ToggleGroupItem value="inbox">Inbox</ToggleGroupItem>
          <ToggleGroupItem value="archive">Archive</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-(--density-8) pb-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows />
        ) : found.length === 0 ? (
          <p className="px-(--density-8) py-(--density-gap-24) text-center text-muted-foreground">
            {query ? `Nothing about “${search.trim()}”` : "Nothing here"}
          </p>
        ) : (
          <SaasList>
            {found.map((mail) => (
              <SaasRow
                key={mail.id}
                media={<MailAvatar mail={mail} />}
                title={mail.from}
                meta={mail.time}
                description={mail.subject}
                end={
                  mail.isUnread && (
                    <span className="size-2 shrink-0 rounded-full bg-info-mark">
                      <span className="sr-only">Unread</span>
                    </span>
                  )
                }
                isCurrent={mail.id === openId}
                onClick={() => open("mail", mail.id)}
              />
            ))}
          </SaasList>
        )}
      </div>
    </>
  )
}

function OpenMail({
  mail,
  onArchive,
}: {
  mail: SaasMail
  onArchive: () => void
}) {
  const { dispatch } = useSaas()
  const { size } = useAppShell()
  const [draft, setDraft] = React.useState("")

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-(--density-gap-24) pb-(--density-gap-24)">
        <article className="mx-auto flex max-w-3xl flex-col gap-(--density-gap-24)">
          {size !== "phone" && (
            <div className="flex items-center gap-(--density-gap-16)">
              <h2 className="min-w-0 flex-1 text-(length:--type-h2-size) leading-(--type-h2-leading) weight-semibold text-balance">
                {mail.subject}
              </h2>
              <Button variant="ghost" size="sm" onClick={onArchive}>
                {mail.isArchived ? saasIcons.restore : saasIcons.archive}
                {mail.isArchived ? "Move to inbox" : "Archive"}
              </Button>
            </div>
          )}
          <MailEntry
            avatar={<MailAvatar mail={mail} size="lg" />}
            name={mail.from}
            detail={`to me, ${mail.time}`}
          >
            {mail.paragraphs.map((paragraph) => (
              <p key={paragraph} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
            {mail.links && (
              <div className="flex flex-wrap gap-(--density-gap-8)">
                {mail.links.map((link) => (
                  <SaasLinkButton key={link.title} link={link} />
                ))}
              </div>
            )}
          </MailEntry>
          {mail.replies.map((text, index) => (
            <MailEntry
              key={index}
              avatar={<PersonAvatar id={ME} size="lg" />}
              name={PEOPLE[ME].name}
              detail={`to ${mail.from}, now`}
            >
              <p className="whitespace-pre-line">{text}</p>
            </MailEntry>
          ))}
        </article>
      </div>
      <div className="mx-auto w-full max-w-3xl shrink-0 px-(--density-gap-24) pb-(--density-16) in-data-[size=phone]:px-(--density-16)">
        <SaasComposer
          label={`Reply to ${mail.from}`}
          draft={draft}
          onDraftChange={setDraft}
          onSend={(text) => {
            dispatch({ type: "mail-reply", id: mail.id, text })
            notifySaas(`Sent to ${mail.from}`)
          }}
        />
      </div>
    </>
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
    <section className="flex gap-(--density-gap-12)">
      {avatar}
      <div className="flex min-w-0 flex-1 flex-col gap-(--density-gap-12)">
        <p className="leading-tight">
          <span className="font-medium">{name}</span>
          <span className="block text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
            {detail}
          </span>
        </p>
        {children}
      </div>
    </section>
  )
}
