import * as React from "react"
import { cn } from "cn"
import { ScrollView, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  CASE_TABS,
  type CaseTab,
  getCaseTab,
  getFirstName,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-lists"
import {
  createId,
  getCaseStatus,
  getHealthStatus,
  ME,
  type PersonId,
  type SaasCase,
  type SaasCaseMessage,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasComposer } from "@/registry/native/blocks/saas-01/components/saas-composer"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaitingRecord,
  SaasWaitingRows,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  NameAvatar,
  PersonAvatar,
  SaasFoot,
  SaasHeader,
  SaasLinkButton,
  SaasList,
  SaasRow,
  SaasStatusLabel,
  SaasSubSidebar,
  useSaasListPage,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
} from "@/registry/native/ui/chain-of-thought"
import { type ChatInputTextarea } from "@/registry/native/ui/chat-input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"
import { ToolCall } from "@/registry/native/ui/tool-call"

export function SaasSupport() {
  const { state, open } = useSaas()
  const { isLoading } = useSaasQuery("support")
  const { size } = useAppShell()
  const isListPage = useSaasListPage()
  const entry = state.cases.find(({ id }) => id === state.open.support)
  const [chosenTab, setTab] = React.useState<CaseTab>()
  // The list follows the open case, until someone picks another tab.
  const tab = chosenTab ?? (entry ? getCaseTab(entry) : "team")
  const cases = state.cases.filter((other) => getCaseTab(other) === tab)
  const currentId = size !== "phone" || state.isDetail ? entry?.id : undefined

  return (
    <>
      <SaasSubSidebar
        label="Support"
        filters={
          <ToggleGroup
            aria-label="Show"
            size="sm"
            value={[tab]}
            onValueChange={([next]) => {
              const option = CASE_TABS.find(({ value }) => value === next)
              if (option) setTab(option.value)
            }}
          >
            {CASE_TABS.map(({ value, label }) => (
              <ToggleGroupItem key={value} value={value}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      >
        {isLoading ? (
          <SaasWaitingRows count={5} />
        ) : cases.length === 0 ? (
          <Text
            tone="muted"
            className="px-(--density-8) py-(--density-gap-24) text-center"
          >
            {tab === "solved" ? "No solved cases yet" : "No cases here"}
          </Text>
        ) : (
          <SaasList selected={currentId}>
            {cases.map((other) => (
              <SaasRow
                key={other.id}
                id={other.id}
                media={<NameAvatar name={other.customer} size="lg" />}
                title={other.customer}
                meta={other.messages.at(-1)?.time}
                description={other.subject}
                end={
                  other.isPriority && !other.isSolved ? (
                    <SaasStatusLabel
                      status={{ tone: "waiting", label: "VIP" }}
                    />
                  ) : null
                }
                isCurrent={other.id === currentId}
                onPress={() => {
                  setTab(tab)
                  open("support", other.id)
                }}
              />
            ))}
          </SaasList>
        )}
      </SaasSubSidebar>
      <SaasHeader title="Support" detail={entry?.subject} />
      {isListPage ? null : isLoading ? (
        <SaasWaitingRecord />
      ) : entry ? (
        <OpenCase
          key={entry.id}
          entry={entry}
          onMove={() => setTab(undefined)}
        />
      ) : (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon">{APP_ICONS.support}</EmptyMedia>
            <EmptyTitle>Choose a case</EmptyTitle>
            <EmptyDescription>The conversation opens here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </>
  )
}

function OpenCase({
  entry,
  onMove,
}: {
  entry: SaasCase
  /** The case went to another tab; the list goes with it. */
  onMove: () => void
}) {
  const { dispatch } = useSaas()
  const { size } = useAppShell()
  const { width, onLayout } = useContentWidth()
  const [draft, setDraft] = React.useState("")
  const fieldRef =
    React.useRef<React.ComponentRef<typeof ChatInputTextarea>>(null)
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const { id, suggestion } = entry
  const count = entry.messages.length
  const gutter =
    size === "phone" ? "px-(--density-16)" : "px-(--density-gap-24)"

  // The newest message is the one to answer, until a finger takes over.
  const isFollowing = React.useRef(true)
  React.useEffect(() => {
    isFollowing.current = true
  }, [count])

  const reply = (text: string) =>
    dispatch({
      type: "case-message",
      id,
      message: { id: createId("reply"), author: ME, time: "Now", text },
    })
  const assign = (owner: PersonId) => {
    const { owner: previous } = entry
    dispatch({ type: "case-assign", id, owner })
    onMove()
    notifySaas(
      owner === ME ? "Assigned to you" : `Assigned to ${PEOPLE[owner].name}`,
      {
        label: "Undo",
        onClick: () => dispatch({ type: "case-assign", id, owner: previous }),
      }
    )
  }
  const solve = (isSolved: boolean) => {
    dispatch({ type: "case-solve", id, isSolved })
    onMove()
  }

  return (
    <View onLayout={onLayout} className="min-h-0 flex-1 flex-row">
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={{ flex: 1, minWidth: 0 }}
      >
        <View
          className={cn(
            "shrink-0 flex-row items-center gap-(--density-gap-8) pb-(--density-gap-12)",
            gutter
          )}
        >
          <View className="min-w-0 flex-1">
            {size === "phone" ? null : (
              <Text
                role="heading"
                aria-level={2}
                weight="medium"
                numberOfLines={1}
              >
                {entry.subject}
              </Text>
            )}
            <SaasStatusLabel status={getCaseStatus(entry)} />
          </View>
          {entry.isSolved ? (
            <Button variant="outline" size="sm" onPress={() => solve(false)}>
              Reopen
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => {
                  solve(true)
                  notifySaas(`Case ${id} solved`, {
                    label: "Undo",
                    onClick: () => solve(false),
                  })
                }}
              >
                {saasIcons.check}
                Solve
              </Button>
              {entry.owner === "assist" ? (
                <Button variant="outline" size="sm" onPress={() => assign(ME)}>
                  Take over
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        accessibilityLabel={`Owner: ${PEOPLE[entry.owner].name}`}
                      />
                    }
                  >
                    <PersonAvatar id={entry.owner} size="sm" />
                    {getFirstName(PEOPLE[entry.owner].name)}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    {[...TEAM, "assist" as const]
                      .filter((person) => person !== entry.owner)
                      .map((person) => (
                        <DropdownMenuItem
                          key={person}
                          onPress={() => assign(person)}
                        >
                          <PersonAvatar id={person} size="sm" />
                          {PEOPLE[person].name}
                        </DropdownMenuItem>
                      ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </>
          )}
        </View>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          className="min-h-0 flex-1"
          contentContainerClassName={gutter}
          onTouchStart={() => {
            isFollowing.current = false
          }}
          onContentSizeChange={() => {
            if (isFollowing.current)
              scrollRef.current?.scrollToEnd({ animated: false })
          }}
        >
          <View className="w-full max-w-3xl gap-(--density-gap-24) self-center pb-(--density-gap-24)">
            {entry.messages.map((message) => (
              <CaseMessage key={message.id} message={message} entry={entry} />
            ))}
            {suggestion && !entry.isSolved ? (
              <Card size="sm">
                <CardHeader>
                  <View className="flex-row items-center gap-(--density-8)">
                    {saasIcons.sparkles}
                    <CardTitle>Suggested reply</CardTitle>
                  </View>
                </CardHeader>
                <CardContent>
                  <Text>{suggestion}</Text>
                </CardContent>
                <CardFooter className="gap-(--density-gap-8)">
                  <Button
                    size="sm"
                    onPress={() => {
                      reply(suggestion)
                      notifySaas(`Sent to ${entry.contact}`)
                    }}
                  >
                    Send reply
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      setDraft(suggestion)
                      fieldRef.current?.focus()
                    }}
                  >
                    Edit
                  </Button>
                </CardFooter>
              </Card>
            ) : null}
          </View>
        </ScrollView>
        <SaasFoot className={cn("max-w-3xl", gutter)}>
          <SaasComposer
            label={`Reply to ${getFirstName(entry.contact)}`}
            draft={draft}
            onDraftChange={setDraft}
            onSend={reply}
            fieldRef={fieldRef}
          />
        </SaasFoot>
      </KeyboardAvoidingView>
      {reaches(width, "2xl") ? <CaseCustomer entry={entry} /> : null}
    </View>
  )
}

function CaseMessage({
  message: { author, steps, time, text, link },
  entry,
}: {
  message: SaasCaseMessage
  entry: SaasCase
}) {
  const { open } = useSaas()
  return (
    <View className="flex-row gap-(--density-gap-12)">
      {author ? (
        <PersonAvatar id={author} size="lg" />
      ) : (
        <NameAvatar name={entry.contact} size="lg" />
      )}
      <View className="min-w-0 flex-1 gap-(--density-gap-8)">
        <View className="flex-row items-baseline gap-(--density-6)">
          <Text weight="medium">
            {author ? PEOPLE[author].name : entry.contact}
          </Text>
          <Text variant="sm" tone="muted" tabular>
            {time}
          </Text>
        </View>
        {steps ? (
          <ChainOfThought status="success" startedAt={0} endedAt={6000}>
            <ChainOfThoughtHeader
              description={`looked at ${steps.length === 1 ? "one place" : `${steps.length} places`}`}
            />
            <ChainOfThoughtContent>
              {steps.map((step) => (
                <ToolCall
                  key={step}
                  kind={step.startsWith("Read") ? "read" : "search"}
                  status="success"
                  title={step}
                />
              ))}
            </ChainOfThoughtContent>
          </ChainOfThought>
        ) : null}
        <Text selectable>{text}</Text>
        {link ? <SaasLinkButton link={link} onOpen={open} /> : null}
      </View>
    </View>
  )
}

/** Who is asking, where there is room beside the conversation. */
function CaseCustomer({ entry }: { entry: SaasCase }) {
  const { state, open } = useSaas()
  const customer = state.customers.find(({ id }) => id === entry.customerId)
  return (
    <ScrollView
      accessibilityLabel="Customer"
      alwaysBounceVertical={false}
      className="w-60 shrink-0 grow-0"
      contentContainerClassName="gap-(--density-gap-16) pe-(--density-16)"
    >
      <View>
        <Text weight="medium">{entry.customer}</Text>
        <Text tone="muted">{entry.plan}</Text>
      </View>
      {customer ? (
        <>
          <View className="gap-(--density-gap-12)">
            <Fact label="Pays a year">
              <Text tabular>${customer.value.toLocaleString("en-US")}</Text>
            </Fact>
            <Fact label="Health">
              <SaasStatusLabel status={getHealthStatus(customer.health)} />
            </Fact>
            <Fact label="Looked after by">
              <View className="flex-row items-center gap-(--density-8)">
                <PersonAvatar id={customer.owner} size="sm" />
                <Text>{PEOPLE[customer.owner].name}</Text>
              </View>
            </Fact>
          </View>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onPress={() => open("customers", customer.id)}
          >
            Open customer
          </Button>
        </>
      ) : null}
    </ScrollView>
  )
}

function Fact({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <View accessible>
      <Text variant="sm" tone="muted">
        {label}
      </Text>
      {children}
    </View>
  )
}
