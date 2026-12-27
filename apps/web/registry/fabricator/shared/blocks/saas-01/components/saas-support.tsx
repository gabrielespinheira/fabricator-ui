"use client"

import * as React from "react"

import { SaasComposer } from "@/registry/bases/__base__/blocks/saas-01/components/saas-composer"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaitingRecord,
  SaasWaitingRows,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  NameAvatar,
  PersonAvatar,
  SaasHeader,
  SaasLinkButton,
  SaasList,
  SaasPanes,
  SaasRow,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  getCaseStatus,
  getHealthStatus,
  ME,
  type PersonId,
  type SaasCase,
  type SaasCaseMessage,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
} from "@/registry/bases/__base__/ui/chain-of-thought"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"
import { ToolCall } from "@/registry/bases/__base__/ui/tool-call"

/** Cases people answer, the ones Assist has, and the ones that are done. */
const TABS = [
  { value: "team", label: "Needs you" },
  { value: "assist", label: "Assist" },
  { value: "solved", label: "Solved" },
] as const

type Tab = (typeof TABS)[number]["value"]

const getTab = (entry: SaasCase): Tab =>
  entry.isSolved ? "solved" : entry.owner === "assist" ? "assist" : "team"

export default function SaasSupport() {
  const { state, open } = useSaas()
  const { isLoading } = useSaasQuery("support")
  const { size } = useAppShell()
  const entry = state.cases.find(({ id }) => id === state.open.support)
  const [chosenTab, setTab] = React.useState<Tab>()
  // The list follows the open case, until someone picks another tab.
  const tab = chosenTab ?? (entry ? getTab(entry) : "team")
  const cases = state.cases.filter((other) => getTab(other) === tab)

  return (
    <>
      <SaasHeader title="Support" detail={entry?.subject} />
      <AppShellContent className="flex flex-col overflow-hidden">
        <SaasPanes
          listLabel="Cases"
          list={
            <>
              <div className="px-(--density-8) pb-(--density-8)">
                <ToggleGroup
                  aria-label="Show"
                  size="sm"
                  value={[tab]}
                  onValueChange={([next]) => {
                    const option = TABS.find(({ value }) => value === next)
                    if (option) setTab(option.value)
                  }}
                >
                  {TABS.map(({ value, label }) => (
                    <ToggleGroupItem key={value} value={value}>
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-(--density-8) pb-(--density-8)">
                {isLoading ? (
                  <SaasWaitingRows count={5} />
                ) : cases.length === 0 ? (
                  <p className="px-(--density-8) py-(--density-gap-24) text-center text-muted-foreground">
                    {tab === "solved" ? "No solved cases yet" : "No cases here"}
                  </p>
                ) : (
                  <SaasList>
                    {cases.map((other) => (
                      <SaasRow
                        key={other.id}
                        media={<NameAvatar name={other.customer} size="lg" />}
                        title={other.customer}
                        meta={other.messages.at(-1)?.time}
                        description={other.subject}
                        end={
                          other.isPriority &&
                          !other.isSolved && (
                            <SaasStatusLabel
                              status={{ tone: "waiting", label: "VIP" }}
                            />
                          )
                        }
                        isCurrent={size !== "phone" && other.id === entry?.id}
                        onClick={() => {
                          setTab(tab)
                          open("support", other.id)
                        }}
                      />
                    ))}
                  </SaasList>
                )}
              </div>
            </>
          }
        >
          {isLoading ? (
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
                <EmptyDescription>
                  The conversation opens here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </SaasPanes>
      </AppShellContent>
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
  const [draft, setDraft] = React.useState("")
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const endRef = React.useRef<HTMLDivElement>(null)
  const { id, suggestion } = entry

  // The newest message is the one to answer.
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [entry.messages.length])

  const reply = (text: string) =>
    dispatch({
      type: "case-message",
      id,
      message: { id: crypto.randomUUID(), author: ME, time: "Now", text },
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
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-(--density-gap-8) px-(--density-gap-24) pb-(--density-gap-12) in-data-[size=phone]:px-(--density-16)">
          <div className="min-w-0 flex-1">
            {size !== "phone" && (
              <h2 className="truncate font-medium">{entry.subject}</h2>
            )}
            <SaasStatusLabel status={getCaseStatus(entry)} />
          </div>
          {entry.isSolved ? (
            <Button variant="outline" size="sm" onClick={() => solve(false)}>
              Reopen
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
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
                <Button variant="outline" size="sm" onClick={() => assign(ME)}>
                  Take over
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button variant="outline" size="sm" />}
                  >
                    <PersonAvatar id={entry.owner} size="sm" />
                    <span className="sr-only">Owner: </span>
                    {PEOPLE[entry.owner].name.split(" ")[0]}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    {[...TEAM, "assist" as const]
                      .filter((person) => person !== entry.owner)
                      .map((person) => (
                        <DropdownMenuItem
                          key={person}
                          onClick={() => assign(person)}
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
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-(--density-gap-24) in-data-[size=phone]:px-(--density-16)">
          <div className="mx-auto flex max-w-3xl flex-col gap-(--density-gap-24) pb-(--density-gap-24)">
            {entry.messages.map((message) => (
              <CaseMessage key={message.id} message={message} entry={entry} />
            ))}
            {suggestion && !entry.isSolved && (
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-(--density-8) [&_svg]:size-(--density-icon-16)">
                    {saasIcons.sparkles}
                    Suggested reply
                  </CardTitle>
                </CardHeader>
                <CardContent>{suggestion}</CardContent>
                <CardFooter className="gap-(--density-gap-8)">
                  <Button
                    size="sm"
                    onClick={() => {
                      reply(suggestion)
                      notifySaas(`Sent to ${entry.contact}`)
                    }}
                  >
                    Send reply
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDraft(suggestion)
                      fieldRef.current?.focus()
                    }}
                  >
                    Edit
                  </Button>
                </CardFooter>
              </Card>
            )}
            <div ref={endRef} />
          </div>
        </div>
        <div className="mx-auto w-full max-w-3xl shrink-0 px-(--density-gap-24) pb-(--density-16) in-data-[size=phone]:px-(--density-16)">
          <SaasComposer
            label={`Reply to ${entry.contact.split(" ")[0]}`}
            draft={draft}
            onDraftChange={setDraft}
            onSend={reply}
            fieldRef={fieldRef}
          />
        </div>
      </div>
      <CaseCustomer entry={entry} />
    </div>
  )
}

function CaseMessage({
  message,
  entry,
}: {
  message: SaasCaseMessage
  entry: SaasCase
}) {
  const { author, steps } = message
  return (
    <article className="flex gap-(--density-gap-12)">
      {author ? (
        <PersonAvatar id={author} size="lg" />
      ) : (
        <NameAvatar name={entry.contact} size="lg" />
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-(--density-gap-8)">
        <p>
          <span className="font-medium">
            {author ? PEOPLE[author].name : entry.contact}
          </span>{" "}
          <span className="text-(length:--type-sm-size) text-muted-foreground tabular-nums">
            {message.time}
          </span>
        </p>
        {steps && (
          <ChainOfThought
            status="success"
            startedAt={0}
            endedAt={6000}
            className="w-full"
          >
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
        )}
        <p className="whitespace-pre-line">{message.text}</p>
        {message.link && <SaasLinkButton link={message.link} />}
      </div>
    </article>
  )
}

/** Who is asking, where there is room beside the conversation. */
function CaseCustomer({ entry }: { entry: SaasCase }) {
  const { state, open } = useSaas()
  const customer = state.customers.find(({ id }) => id === entry.customerId)
  return (
    <aside
      aria-label="Customer"
      className="hidden w-60 shrink-0 flex-col gap-(--density-gap-16) overflow-y-auto pe-(--density-16) @5xl/app-shell:flex"
    >
      <div>
        <p className="font-medium">{entry.customer}</p>
        <p className="text-muted-foreground">{entry.plan}</p>
      </div>
      {customer && (
        <>
          <dl className="flex flex-col gap-(--density-gap-12) [&_dt]:text-(length:--type-sm-size) [&_dt]:leading-(--type-sm-leading) [&_dt]:text-muted-foreground">
            <div>
              <dt>Pays a year</dt>
              <dd className="tabular-nums">
                ${customer.value.toLocaleString("en-US")}
              </dd>
            </div>
            <div>
              <dt>Health</dt>
              <dd>
                <SaasStatusLabel status={getHealthStatus(customer.health)} />
              </dd>
            </div>
            <div>
              <dt>Looked after by</dt>
              <dd className="flex items-center gap-(--density-8)">
                <PersonAvatar id={customer.owner} size="sm" />
                {PEOPLE[customer.owner].name}
              </dd>
            </div>
          </dl>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => open("customers", customer.id)}
          >
            Open customer
          </Button>
        </>
      )}
    </aside>
  )
}
