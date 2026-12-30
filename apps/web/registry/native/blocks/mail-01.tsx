// Ada works through her inbox and answers what matters. The list is the
// start panel and the open thread the main column, with the reply ready at
// its foot: act, and the next one opens. A phone shows one screen at a time:
// the list first, then the thread you open over it, whose back button (and
// Android's) returns. An iPad under 1100pt keeps the folders as an icon rail,
// so the list and the thread both fit, as the website does in a narrow window.
//
// Everything the mailbox holds lives above the layout: the open thread, the
// selection, each thread's reply draft and the message being composed. So
// turning the device, the theme switch and going back to the list keep them.
// The website's keyboard shortcuts (useMailShortcuts) are left out: a touch
// screen has none to press.
import * as React from "react"
import {
  BackHandler,
  Keyboard,
  type ScrollView,
  type TextInput,
  View,
} from "react-native"
import { useCSSVariable } from "uniwind"

import {
  INCOMING_THREAD,
  MAIL_ACCOUNTS,
  MAIL_CONTACTS,
  MAIL_RECIPIENTS,
  MAIL_THREADS,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-data"
import {
  canApplyMailAction,
  findNextSnoozed,
  formatMailTime,
  formatSnoozedUntil,
  getAdjacentId,
  getDraftBody,
  getForwardQuote,
  getListPosition,
  getMailCounts,
  getReplyRecipientIds,
  getSnoozeOptions,
  getVisibleThreads,
  hasDraftContent,
  isSameDraft,
  type MailAccountId,
  type MailAction,
  type MailBox,
  type MailFilter,
  mailReducer,
  type MailReplyDraft,
  type MailThread,
  type MailThreadMove,
  type MailView,
  ME,
  splitDraftBody,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MailCompose,
  type MailComposeValue,
} from "@/registry/native/blocks/mail-01/components/mail-compose"
import {
  MailIconButton,
  notifyMail,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import {
  MailCaughtUp,
  MailListEmpty,
} from "@/registry/native/blocks/mail-01/components/mail-list-empty"
import {
  MailListPanel,
  type MailListProps,
  MailPhoneList,
} from "@/registry/native/blocks/mail-01/components/mail-list-pane"
import { type MailBulkAction } from "@/registry/native/blocks/mail-01/components/mail-list-toolbar"
import {
  getMailViewLabel,
  MailSidebar,
} from "@/registry/native/blocks/mail-01/components/mail-sidebar"
import {
  type MailThreadAction,
  MailThreadHeader,
} from "@/registry/native/blocks/mail-01/components/mail-thread-header"
import {
  MailThreadList,
  MailThreadListSkeleton,
} from "@/registry/native/blocks/mail-01/components/mail-thread-list"
import { MailThreadView } from "@/registry/native/blocks/mail-01/components/mail-thread-view"
import {
  fromDraftFiles,
  type MailFile,
  toMailAttachments,
} from "@/registry/native/blocks/mail-01/lib/mail-sample-files"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"

const NOW = SAMPLE_NOW
const TIME_FORMAT = SAMPLE_TIME_FORMAT
const SNOOZE_OPTIONS = getSnoozeOptions(NOW, TIME_FORMAT)
const INBOX: MailView = { kind: "folder", folder: "inbox" }

/** Under this width the sidebar becomes a rail, so list and thread both fit. */
const RAIL_BELOW = 1100

// A stand-in for your mail API: how long each request takes. React Native
// has no browser's online flag, so here a request always arrives.
const SEND_TIME = 700
const FETCH_TIME = 900

function wait(time: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, time))
}

/** A new thread's or message's id; Hermes has no crypto.randomUUID. */
let lastId = 0
function makeId() {
  lastId += 1
  return `mail-${Date.now().toString(36)}-${lastId}`
}

const MOVE_MESSAGES: Record<Exclude<MailBox, "sent" | "drafts">, string> = {
  archive: "archived",
  trash: "moved to Trash",
  spam: "reported as spam",
  inbox: "moved to Inbox",
}

function describeCount(count: number) {
  return count === 1 ? "Conversation" : `${count} conversations`
}

type Compose = MailComposeValue & {
  key: number
  title: string
  /** The draft this continues, replaced on close and removed once sent. */
  draftId?: string
}

const EMPTY_COMPOSE: MailComposeValue = {
  draft: { toIds: [], subject: "", body: "" },
  files: [],
}

const NO_SUBJECT = "(no subject)"
const MOVES: MailThreadMove[] = ["archive", "moveToInbox", "delete", "snooze"]

/** A tablet, or a narrow iPad, keeps the folders as a rail of icons. */
function useSidebarRail(isNarrow: boolean) {
  const { open, setOpen } = useSidebar()
  const wasOpen = React.useRef(false)
  const isRail = React.useRef(false)
  React.useEffect(() => {
    if (isNarrow === isRail.current) return
    isRail.current = isNarrow
    if (isNarrow) wasOpen.current = open
    setOpen(isNarrow ? false : wasOpen.current)
  }, [isNarrow, open, setOpen])
}

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | null) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== null
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!latest.current) return false
        latest.current()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

function Mail({ onSignOut }: { onSignOut: () => void }) {
  const [state, dispatch] = React.useReducer(
    mailReducer,
    { threads: MAIL_THREADS, openId: null, selectedIds: [], replyDrafts: {} },
    (initial) => mailReducer(initial, { type: "open", id: "q4-plan" })
  )
  const [accountId, setAccountId] = React.useState<MailAccountId>("work")
  const [isLoading, setLoading] = React.useState(false)
  const [view, setView] = React.useState<MailView>(INBOX)
  const [filter, setFilter] = React.useState<MailFilter>("all")
  const [query, setQuery] = React.useState("")
  const [checkedAt, setCheckedAt] = React.useState(NOW)
  const [isChecking, setChecking] = React.useState(false)
  const [compose, setCompose] = React.useState<Compose>({
    ...EMPTY_COMPOSE,
    key: 0,
    title: "New message",
  })
  const [isComposeOpen, setComposeOpen] = React.useState(false)
  // A phone starts on the list and shows it or the thread.
  const [isListShown, setListShown] = React.useState(true)

  const { size, width } = useAppShell()
  const list = useShellPanel("conversations")
  const isPhone = size === "phone"
  const [gap6, gap24] = useCSSVariable(["--density-6", "--density-24"])
  const headerInset = parseNumber(gap24, 24) - parseNumber(gap6, 6)
  const isNarrow = width > 0 && !isPhone && width < RAIL_BELOW
  useSidebarRail(isNarrow)

  const searchRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const replyRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const contentRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const clockStart = React.useRef<number | null>(null)
  const draftFiles = React.useRef(new Map<string, MailFile[]>())

  const account = MAIL_ACCOUNTS.find(({ id }) => id === accountId)
  const contacts = React.useMemo(
    () =>
      MAIL_CONTACTS.map((contact) =>
        contact.id === ME && account
          ? { ...contact, email: account.email }
          : contact
      ),
    [account]
  )
  const threads = React.useMemo(
    () => state.threads.filter((thread) => thread.account === accountId),
    [state.threads, accountId]
  )
  const counts = React.useMemo(() => getMailCounts(threads), [threads])
  const visible = getVisibleThreads(threads, {
    view,
    filter,
    query,
    contacts,
    keepId: state.openId,
  })
  const visibleIds = visible.map(({ id }) => id)
  const openThread = threads.find(({ id }) => id === state.openId) ?? null
  const selectedIds = state.selectedIds.filter((id) => visibleIds.includes(id))
  const hasSelection = selectedIds.length > 0
  const selected = visible.filter(({ id }) => selectedIds.includes(id))
  const areSelectedRead = selected.every(({ isUnread }) => !isUnread)
  const selectedMoves = MOVES.filter((entry) =>
    selected.every((thread) => canApplyMailAction(thread, entry))
  )

  const label = getMailViewLabel(view)
  const folder = view.kind === "folder" ? view.folder : null
  const isCaughtUp =
    folder === "inbox" &&
    filter === "all" &&
    query.trim() === "" &&
    visible.length === 0
  const nextSnoozed = findNextSnoozed(threads)
  // On a phone with the list up, no thread is on screen.
  const isAway = isPhone && isListShown

  // The sample's clock starts at its "now" and runs in real time from the
  // first message you send.
  const clock = () => {
    clockStart.current ??= Date.now()
    return NOW + (Date.now() - clockStart.current)
  }

  /** Runs an action and offers to put the threads it changed back. */
  const withUndo = (ids: string[], message: string, action: MailAction) => {
    const before = state.threads.filter(({ id }) => ids.includes(id))
    const openId = state.openId
    dispatch(action)
    notifyMail(message, {
      label: "Undo",
      onSelect: () => dispatch({ type: "restore", threads: before, openId }),
    })
  }

  const move = (ids: string[], box: keyof typeof MOVE_MESSAGES) => {
    if (ids.length === 0) return
    withUndo(ids, `${describeCount(ids.length)} ${MOVE_MESSAGES[box]}`, {
      type: "move",
      ids,
      box,
      visibleIds,
    })
  }

  const snooze = (ids: string[], until: number) =>
    withUndo(
      ids,
      `${describeCount(ids.length)} snoozed until ${formatSnoozedUntil(until, NOW, TIME_FORMAT)}`,
      { type: "snooze", ids, until, visibleIds }
    )

  const setUnread = (ids: string[], isUnread: boolean) =>
    dispatch({ type: "setUnread", ids, isUnread })

  const onBulkAction = (action: MailBulkAction) => {
    if (action === "archive") move(selectedIds, "archive")
    else if (action === "moveToInbox") move(selectedIds, "inbox")
    else if (action === "delete") move(selectedIds, "trash")
    else setUnread(selectedIds, action === "markUnread")
  }

  const onThreadAction = (action: MailThreadAction) => {
    if (!openThread) return
    const { id, isUnread, isStarred } = openThread
    if (action === "toggleUnread") setUnread([id], !isUnread)
    else if (action === "toggleStar")
      dispatch({ type: "star", id, isStarred: !isStarred })
    else if (action === "archive") move([id], "archive")
    else if (action === "delete") move([id], "trash")
    else if (action === "spam") move([id], "spam")
    else move([id], "inbox")
  }

  const showList = () => {
    Keyboard.dismiss()
    if (isPhone) setListShown(true)
    else list.setOpen(true)
  }

  const open = (id: string) => {
    // The search keeps the keyboard otherwise.
    searchRef.current?.blur()
    dispatch({ type: "open", id })
    // Where the list covers the thread, opening one steps it aside.
    if (isPhone) setListShown(false)
    else if (list.isFloating) list.setOpen(false)
  }

  const moveTo = (direction: "next" | "previous") => {
    const id = getAdjacentId(visibleIds, state.openId, direction)
    if (!id || id === state.openId) return
    dispatch({ type: "open", id })
  }

  const changeView = (next: MailView) => {
    setView(next)
    setFilter("all")
    setQuery("")
    dispatch({ type: "close" })
    if (isPhone) setListShown(true)
    else if (list.isFloating) list.setOpen(true)
  }

  const changeAccount = (id: MailAccountId) => {
    if (id === accountId) return
    setAccountId(id)
    changeView(INBOX)
    setLoading(true)
    void wait(FETCH_TIME).then(() => setLoading(false))
  }

  const checkMail = async () => {
    setChecking(true)
    await wait(FETCH_TIME)
    setChecking(false)
    setCheckedAt(clock())
    const isNew = !state.threads.some(({ id }) => id === INCOMING_THREAD.id)
    if (isNew) dispatch({ type: "send", thread: INCOMING_THREAD })
    else notifyMail("No new mail")
  }

  const startCompose = (
    title: string,
    value: MailComposeValue,
    draftId?: string
  ) => {
    Keyboard.dismiss()
    setCompose(({ key }) => ({ ...value, key: key + 1, title, draftId }))
    setComposeOpen(true)
  }

  const toThread = (
    { draft, files }: MailComposeValue,
    { id, box }: { id: string; box: "sent" | "drafts" }
  ): MailThread => ({
    id,
    account: accountId,
    subject: draft.subject.trim() || NO_SUBJECT,
    box,
    isUnread: false,
    isStarred: false,
    labels: [],
    messages: [
      {
        id: `${id}-1`,
        fromId: ME,
        toIds: draft.toIds,
        sentAt: clock(),
        body: getDraftBody(draft),
        attachments: [
          ...(draft.attachments ?? []),
          ...toMailAttachments(files),
        ],
      },
    ],
  })

  const sendMessage = async (value: MailComposeValue) => {
    await wait(SEND_TIME)
    const { title, draftId } = compose
    const id = makeId()
    dispatch({ type: "send", thread: toThread(value, { id, box: "sent" }) })
    if (draftId) dispatch({ type: "remove", id: draftId })
    setComposeOpen(false)
    notifyMail("Message sent", {
      label: "Undo",
      onSelect: () => {
        dispatch({ type: "remove", id })
        startCompose(title, value)
      },
    })
    return undefined
  }

  const closeCompose = (value: MailComposeValue) => {
    setComposeOpen(false)
    const isUnchanged =
      isSameDraft(value.draft, compose.draft) &&
      value.files.length === compose.files.length
    if (
      isUnchanged ||
      !hasDraftContent(value.draft, { fileCount: value.files.length })
    ) {
      return
    }
    const id = compose.draftId ?? makeId()
    const before = state.threads.find((thread) => thread.id === id)
    draftFiles.current.set(id, value.files)
    dispatch({ type: "send", thread: toThread(value, { id, box: "drafts" }) })
    notifyMail("Saved to Drafts", {
      label: before ? "Undo" : "Discard",
      onSelect: () =>
        dispatch(
          before ? { type: "send", thread: before } : { type: "remove", id }
        ),
    })
  }

  const discardCompose = (value: MailComposeValue) => {
    const { title, draftId } = compose
    const before = state.threads.find(({ id }) => id === draftId)
    setComposeOpen(false)
    if (before) dispatch({ type: "remove", id: before.id })
    if (!hasDraftContent(value.draft, { fileCount: value.files.length })) return
    notifyMail("Draft discarded", {
      label: "Undo",
      onSelect: () => {
        if (before) dispatch({ type: "send", thread: before })
        startCompose(title, value, draftId)
      },
    })
  }

  const forward = () => {
    if (!openThread) return
    startCompose("Forward", {
      draft: {
        toIds: [],
        subject: `Fwd: ${openThread.subject}`,
        body: "",
        quote: getForwardQuote(openThread, contacts, TIME_FORMAT),
        attachments: openThread.messages.at(-1)?.attachments,
      },
      files: [],
    })
  }

  const editDraft = () => {
    const latest = openThread?.messages.at(-1)
    if (!openThread || !latest) return
    const files = draftFiles.current.get(openThread.id) ?? []
    const isFile = (name: string) => files.some((file) => file.name === name)
    startCompose(
      "Draft",
      {
        draft: {
          toIds: latest.toIds,
          subject: openThread.subject === NO_SUBJECT ? "" : openThread.subject,
          ...splitDraftBody(latest.body),
          attachments: latest.attachments?.filter(({ name }) => !isFile(name)),
        },
        files,
      },
      openThread.id
    )
  }

  const reply = async (thread: MailThread, draft: MailReplyDraft) => {
    const latest = thread.messages.at(-1)
    if (!latest) return undefined
    await wait(SEND_TIME)
    const { id } = thread
    const messageId = makeId()
    dispatch({
      type: "reply",
      id,
      message: {
        id: messageId,
        fromId: ME,
        toIds: getReplyRecipientIds(latest, draft.mode),
        sentAt: clock(),
        body: draft.body,
        attachments: toMailAttachments(fromDraftFiles(draft.files)),
      },
    })
    notifyMail("Reply sent", {
      label: "Undo",
      onSelect: () => {
        dispatch({ type: "unsendReply", id, messageId, draft })
        dispatch({ type: "open", id })
      },
    })
    return undefined
  }

  const startReply = (mode: MailReplyDraft["mode"]) => {
    if (!openThread) return
    const draft = state.replyDrafts[openThread.id]
    dispatch({
      type: "draftReply",
      id: openThread.id,
      draft: { body: draft?.body ?? "", files: draft?.files ?? [], mode },
    })
    replyRef.current?.focus()
  }

  // A new message shows at the thread's end, above the reply.
  const showNewMessage = React.useCallback(() => {
    contentRef.current?.scrollToEnd({ animated: true })
  }, [])

  // The reply opens taller than it was when tapped, so the keyboard would
  // cover what you write: once the keyboard is up, the thread's end shows.
  React.useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", () => {
      if (replyRef.current?.isFocused()) {
        contentRef.current?.scrollToEnd({ animated: true })
      }
    })
    return () => subscription.remove()
  }, [])

  // Back closes the selection first, then leaves a phone's thread.
  useBackStep(
    hasSelection
      ? () => dispatch({ type: "clearSelection" })
      : isPhone && !isListShown
        ? showList
        : null
  )

  const caughtUp = (
    <MailCaughtUp
      nextUp={
        nextSnoozed?.snoozedUntil === undefined
          ? undefined
          : `“${nextSnoozed.subject}” comes back ${formatSnoozedUntil(nextSnoozed.snoozedUntil, NOW, TIME_FORMAT)}.`
      }
      onShowArchive={() => changeView({ kind: "folder", folder: "archive" })}
    />
  )

  const listProps: MailListProps = {
    label,
    isChecking,
    menu: [
      {
        id: "list",
        entries: [
          {
            id: "select-all",
            label: "Select all",
            icon: mailIcons.selectAll,
            onSelect: () => dispatch({ type: "selectAll", ids: visibleIds }),
          },
          {
            id: "read-all",
            label: `Mark all in ${label} as read`,
            icon: mailIcons.readAll,
            onSelect: () => setUnread(visibleIds, false),
          },
          {
            id: "check",
            label: "Check for mail",
            icon: mailIcons.refresh,
            detail: formatMailTime(checkedAt, NOW, TIME_FORMAT),
            onSelect: () => void checkMail(),
          },
        ],
      },
    ],
    onCompose: () => startCompose("New message", EMPTY_COMPOSE),
    filter,
    onFilterChange: setFilter,
    searchRef,
    query,
    onQueryChange: setQuery,
    selection: hasSelection
      ? {
          selectedCount: selectedIds.length,
          isAllSelected: selectedIds.length === visible.length,
          areSelectedRead,
          moves: selectedMoves,
          snoozeOptions: SNOOZE_OPTIONS,
          onSelectAll: (isSelected) =>
            dispatch(
              isSelected
                ? { type: "selectAll", ids: visibleIds }
                : { type: "clearSelection" }
            ),
          onClearSelection: () => dispatch({ type: "clearSelection" }),
          onBulkAction,
          onSnooze: (until) => snooze(selectedIds, until),
        }
      : null,
    isLoading,
    children: isLoading ? (
      <MailThreadListSkeleton />
    ) : visible.length > 0 ? (
      <MailThreadList
        threads={visible}
        contacts={contacts}
        replyDrafts={state.replyDrafts}
        openId={isPhone ? null : state.openId}
        selectedIds={selectedIds}
        now={NOW}
        timeFormat={TIME_FORMAT}
        onOpen={open}
        onToggleSelected={(id) => dispatch({ type: "toggleSelected", id })}
      />
    ) : isCaughtUp ? (
      isPhone ? (
        caughtUp
      ) : (
        <Text tone="muted" className="px-(--density-10) py-(--density-8)">
          Nothing left to read.
        </Text>
      )
    ) : (
      <MailListEmpty
        view={view}
        label={label}
        filter={filter}
        query={query}
        onClearQuery={() => {
          setQuery("")
          searchRef.current?.focus()
        }}
        onShowAll={() => setFilter("all")}
      />
    ),
  }

  // On a phone, and where the list floats or was closed, a button brings it back.
  const canShowList = isPhone || list.isFloating || !list.open

  return (
    <>
      <MailSidebar
        accountId={accountId}
        view={view}
        counts={counts}
        onAccountChange={changeAccount}
        onViewChange={changeView}
        onSignOut={onSignOut}
      />
      <MailListPanel {...listProps} isNarrow={isNarrow} />

      <AppShellMain>
        <View
          accessibilityElementsHidden={isAway}
          importantForAccessibility={isAway ? "no-hide-descendants" : "auto"}
          className="min-h-0 flex-1"
        >
          {/* Its icons stand on the thread's edges, not its buttons' boxes;
              the sidebar toggle, when it shows, keeps the website's inset. */}
          <AppShellHeader
            trigger={canShowList && !isPhone ? "auto" : "never"}
            className={isPhone ? "px-(--density-6)" : "px-0"}
            style={
              isPhone || !canShowList
                ? undefined
                : { paddingStart: headerInset }
            }
          >
            <View
              className="mx-auto w-full max-w-3xl min-w-0 shrink flex-row items-center"
              style={
                isPhone
                  ? undefined
                  : {
                      paddingStart: canShowList ? 0 : headerInset,
                      paddingEnd: headerInset,
                    }
              }
            >
              {canShowList ? (
                <MailIconButton label={`Back to ${label}`} onPress={showList}>
                  <mailIcons.back />
                </MailIconButton>
              ) : null}
              {openThread ? (
                <MailThreadHeader
                  thread={openThread}
                  position={getListPosition(visibleIds, openThread.id)}
                  isPhone={isPhone}
                  snoozeOptions={SNOOZE_OPTIONS}
                  onAction={onThreadAction}
                  onSnooze={(until) => snooze([openThread.id], until)}
                  onReplyAll={() => startReply("replyAll")}
                  onForward={forward}
                  onMove={moveTo}
                />
              ) : null}
            </View>
          </AppShellHeader>
          <AppShellContent
            key={openThread?.id ?? "none"}
            ref={contentRef}
            contentContainerClassName="grow"
          >
            {openThread ? (
              <MailThreadView
                thread={openThread}
                contacts={contacts}
                now={NOW}
                timeFormat={TIME_FORMAT}
                replyRef={replyRef}
                replyDraft={state.replyDrafts[openThread.id]}
                onReplyDraftChange={(draft) =>
                  dispatch({ type: "draftReply", id: openThread.id, draft })
                }
                onReply={(draft) => reply(openThread, draft)}
                onForward={forward}
                onEditDraft={editDraft}
                onMoveToInbox={() => onThreadAction("moveToInbox")}
                onStar={() => onThreadAction("toggleStar")}
                // Start the file's download here.
                onDownload={({ name }) => notifyMail(`Downloading ${name}`)}
                onNewMessage={showNewMessage}
              />
            ) : isCaughtUp && !isLoading ? (
              caughtUp
            ) : (
              <Empty className="flex-1">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <mailIcons.read />
                  </EmptyMedia>
                  <EmptyTitle>
                    {isLoading ? "Opening your mail" : "Nothing open"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {isLoading ? account?.email : "Pick a conversation."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </AppShellContent>
        </View>
        {isPhone ? (
          <MailPhoneList {...listProps} isShown={isListShown} />
        ) : null}
      </AppShellMain>

      <MailCompose
        key={compose.key}
        open={isComposeOpen}
        title={compose.title}
        from={account?.email ?? ""}
        initial={compose}
        contacts={MAIL_RECIPIENTS}
        onSend={sendMessage}
        onDiscard={discardCompose}
        onClose={closeCompose}
      />
    </>
  )
}

export function Mail01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <AppShell storage={null} storageKey="mail-01-start" minMainWidth={400}>
      <Mail onSignOut={() => onSignOut?.()} />
    </AppShell>
  )
}
