import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  MessageSquareIcon,
  PhoneIcon,
  PlusIcon,
  RocketIcon,
} from "@fabricator-ui/icons-react-native"
import { Linking, View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  Kanban,
  KanbanBoard,
  KanbanCardBadges,
  KanbanCardDetails,
  KanbanCardFooter,
  KanbanCardTitle,
  KanbanColumnActions,
  KanbanColumnCount,
  type KanbanColumnDefinition,
  KanbanColumnHeader,
  KanbanColumnHint,
  KanbanColumnTitle,
  type KanbanCommands,
  KanbanFloats,
  type KanbanLabels,
  type KanbanLoader,
  KanbanNotices,
  KanbanRoot,
  KanbanSelectionBar,
  KanbanToolbar,
  useKanbanCard,
  useKanbanColumn,
} from "@/registry/native/ui/kanban"
import {
  getPropertyCover,
  getPropertyDefaults,
  PropertyAdd,
  type PropertyDefinition,
  type PropertyFile,
  PropertyIconProvider,
  PropertyList,
  PropertyMark,
} from "@/registry/native/ui/properties"
import {
  RecordView,
  RecordViewCover,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

type Task = { title: string; isDone: boolean }
type Issue = {
  id: string
  title: string
  notes?: string
  tasks?: Task[]
  values: Record<string, unknown>
}

const icons = { comments: <MessageSquareIcon /> }

const initialColumns: KanbanColumnDefinition[] = [
  { id: "backlog", name: "Backlog", icon: "status-backlog", color: "gray" },
  { id: "planned", name: "Planned", icon: "status-todo", color: "gray" },
  {
    id: "progress",
    name: "In progress",
    icon: "status-progress",
    color: "yellow",
    limit: 4,
  },
  {
    id: "review",
    name: "In review",
    icon: "status-review",
    color: "blue",
    limit: 3,
    limitMode: "block",
  },
  { id: "done", name: "Done", icon: "status-done", color: "green" },
  { id: "canceled", name: "Canceled", icon: "status-canceled", color: "gray" },
]

const initialProperties: PropertyDefinition[] = [
  {
    id: "key",
    name: "ID",
    type: "key",
    isSystem: true,
    isReadOnly: true,
    visibility: "hide",
  },
  {
    id: "priority",
    name: "Priority",
    type: "select",
    options: [
      {
        value: "urgent",
        label: "Urgent",
        icon: "priority-urgent",
        color: "destructive",
      },
      { value: "high", label: "High", icon: "priority-high" },
      { value: "medium", label: "Medium", icon: "priority-medium" },
      { value: "low", label: "Low", icon: "priority-low" },
    ],
  },
  {
    id: "assignee",
    name: "Assignee",
    type: "person",
    options: [
      { value: "maya", label: "Maya Chen" },
      { value: "daniel", label: "Daniel Okafor" },
      { value: "nora", label: "Nora Ahmed" },
      { value: "lucas", label: "Lucas Ferreira" },
      { value: "hana", label: "Hana Sato" },
    ],
  },
  {
    id: "labels",
    name: "Labels",
    type: "multi-select",
    options: [
      { value: "storefront", label: "Storefront", color: "blue" },
      { value: "design", label: "Design", color: "purple" },
      { value: "api", label: "API", color: "teal" },
      { value: "bug", label: "Bug", color: "red" },
      { value: "growth", label: "Growth", color: "green" },
      { value: "docs", label: "Docs", color: "orange" },
    ],
  },
  { id: "tasks", name: "Sub-tasks", type: "progress", isReadOnly: true },
  {
    id: "comments",
    name: "Comments",
    type: "number",
    icon: "comments",
    isReadOnly: true,
    visibility: "hide",
  },
  { id: "due", name: "Due date", type: "date" },
  {
    id: "estimate",
    name: "Estimate",
    type: "number",
    settings: { unit: "points", minimum: 0, maximum: 13 },
  },
  {
    id: "media",
    name: "Images",
    type: "files",
    settings: { accept: "images" },
  },
]

const getPhoto = (id: string, name: string): PropertyFile => ({
  id,
  name,
  type: "image/jpeg",
  url: `https://images.unsplash.com/photo-${id}?w=1200&auto=format&fit=crop&q=80`,
  thumbnail: `https://images.unsplash.com/photo-${id}?w=600&auto=format&fit=crop&q=70`,
})

const toTasks = (done: number, titles: string[]): Task[] =>
  titles.map((title, index) => ({ title, isDone: index < done }))

const initialIssues: Issue[] = [
  {
    id: "SHOP-148",
    title: "Remember the last delivery address",
    values: {
      status: "backlog",
      priority: "low",
      assignee: "hana",
      labels: ["storefront"],
      estimate: 2,
    },
  },
  {
    id: "SHOP-151",
    title: "Translate the returns flow into Portuguese and German",
    values: {
      status: "backlog",
      priority: "medium",
      assignee: "lucas",
      labels: ["docs"],
      comments: 2,
      estimate: 5,
    },
  },
  {
    id: "SHOP-155",
    title: "Gift notes on multi-address orders",
    values: {
      status: "backlog",
      priority: "low",
      labels: ["storefront", "design"],
      estimate: 3,
      media: [getPhoto("1549465220-1a8b9238cd48", "Gift box.jpg")],
    },
  },
  {
    id: "SHOP-132",
    title: "Let shoppers split one order across two cards",
    notes:
      "Support asks for this every week around the holidays. Start with two cards and equal or custom amounts.",
    tasks: toTasks(0, [
      "Amount editor in the payment step",
      "Refund each card in proportion",
      "Receipt with both cards",
    ]),
    values: {
      status: "planned",
      priority: "high",
      assignee: "maya",
      labels: ["storefront", "api"],
      comments: 6,
      due: "2026-12-04",
      estimate: 8,
    },
  },
  {
    id: "SHOP-137",
    title: "Stock counts drift after a partial refund",
    values: {
      status: "planned",
      priority: "urgent",
      assignee: "daniel",
      labels: ["api", "bug"],
      comments: 11,
      due: "2026-11-24",
      estimate: 3,
    },
  },
  {
    id: "SHOP-140",
    title: "Empty states for saved lists",
    values: {
      status: "planned",
      priority: "medium",
      assignee: "nora",
      labels: ["design"],
      due: "2026-12-09",
      estimate: 2,
    },
  },
  {
    id: "SHOP-118",
    title: "New size guide with measurements per region",
    notes: "One table per region, with the shopper’s own region first.",
    tasks: toTasks(3, [
      "Collect regional charts",
      "Unit switch",
      "Table on phones",
      "Link from the size picker",
      "Copy review",
    ]),
    values: {
      status: "progress",
      priority: "high",
      assignee: "nora",
      labels: ["design", "storefront"],
      comments: 4,
      due: "2026-11-27",
      estimate: 5,
      media: [
        getPhoto("1556905055-8f358a7a47b2", "Flat lay.jpg"),
        getPhoto("1441986300917-64674bd600d8", "Shop floor.jpg"),
      ],
    },
  },
  {
    id: "SHOP-124",
    title: "Faster product search with typo tolerance",
    tasks: toTasks(1, ["Index product names", "Rank by stock"]),
    values: {
      status: "progress",
      priority: "medium",
      assignee: "maya",
      labels: ["api"],
      due: "2026-12-01",
      estimate: 8,
    },
  },
  {
    id: "SHOP-129",
    title: "Referral banner after the second order",
    values: {
      status: "progress",
      priority: "low",
      assignee: "lucas",
      labels: ["growth"],
      comments: 1,
      estimate: 3,
    },
  },
  {
    id: "SHOP-109",
    title: "Wallet buttons on the product page",
    tasks: toTasks(4, ["Apple Pay", "Google Pay", "Fallback", "Analytics"]),
    values: {
      status: "review",
      priority: "high",
      assignee: "daniel",
      labels: ["storefront"],
      comments: 9,
      due: "2026-11-26",
      estimate: 5,
    },
  },
  {
    id: "SHOP-113",
    title: "Webhook signatures for order events",
    values: {
      status: "review",
      priority: "medium",
      assignee: "hana",
      labels: ["api", "docs"],
      comments: 3,
      estimate: 3,
    },
  },
  {
    id: "SHOP-096",
    title: "Order status page without signing in",
    values: {
      status: "done",
      priority: "medium",
      assignee: "nora",
      labels: ["storefront"],
      estimate: 5,
    },
  },
  {
    id: "SHOP-101",
    title: "Weekly sales digest for store managers",
    values: {
      status: "done",
      priority: "low",
      assignee: "lucas",
      labels: ["growth"],
      estimate: 2,
    },
  },
  {
    id: "SHOP-088",
    title: "Loyalty points in a separate app",
    values: { status: "canceled", priority: "low", labels: ["growth"] },
  },
]

function getTitle(issue: Issue) {
  return issue.title
}

function getValue(issue: Issue, propertyId: string): unknown {
  if (propertyId === "key") return issue.id
  if (propertyId === "tasks")
    return (
      issue.tasks && {
        done: issue.tasks.filter(({ isDone }) => isDone).length,
        total: issue.tasks.length,
      }
    )
  return issue.values[propertyId]
}

function setValue(issue: Issue, propertyId: string, value: unknown): Issue {
  return { ...issue, values: { ...issue.values, [propertyId]: value } }
}

function KanbanExample() {
  return (
    <ExampleWrapper>
      <Example title="Storefront">
        <StorefrontBoard />
      </Example>
      <Example title="Pages">
        <PagedBoard />
      </Example>
      <Example title="Workshop">
        <WorkshopBoard />
      </Example>
    </ExampleWrapper>
  )
}

/** A real app opens its picker here, uploads and returns the stored address. */
async function pickFiles(): Promise<PropertyFile[]> {
  await new Promise((resolve) => setTimeout(resolve, 900))
  return [
    {
      ...getPhoto("1472851294608-062f824d29cc", "Open sign.jpg"),
      id: `photo-${Date.now()}`,
    },
  ]
}

function StorefrontBoard() {
  const [issues, setIssues] = React.useState(initialIssues)
  const [columns, setColumns] = React.useState(initialColumns)
  const [properties, setProperties] = React.useState(initialProperties)
  const [statusRow, setStatusRow] = React.useState<
    Pick<PropertyDefinition, "name" | "description" | "icon" | "visibility">
  >({ name: "Status" })
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const nextId = React.useRef(160)
  const status: PropertyDefinition = {
    ...statusRow,
    id: "status",
    type: "status",
    required: true,
    options: columns.map(({ id, name, icon, color }) => ({
      value: id,
      label: name,
      icon,
      color,
    })),
  }
  const issue = issues.find(({ id }) => id === openId)
  const cover =
    issue &&
    properties
      .map((property) =>
        getPropertyCover(property, getValue(issue, property.id))
      )
      .find(Boolean)
  // The status's options are the board's columns, so editing one edits both.
  function changeProperties(next: PropertyDefinition[]) {
    const edited = next.find(({ id }) => id === "status")
    if (edited) {
      const { name, description, icon, visibility, options = [] } = edited
      setStatusRow({ name, description, icon, visibility })
      setColumns(
        options.map(({ value, label, color, icon }) => ({
          ...columns.find(({ id }) => id === value),
          id: value,
          name: label,
          color,
          icon,
        }))
      )
    }
    setProperties(next.filter(({ id }) => id !== "status"))
  }
  const update = (id: string, change: (issue: Issue) => Issue) =>
    setIssues((list) =>
      list.map((entry) => (entry.id === id ? change(entry) : entry))
    )

  return (
    <PropertyIconProvider icons={icons}>
      <Kanban
        label="Storefront board"
        items={issues}
        columns={columns}
        properties={[status, ...properties]}
        groupBy="status"
        defaultView={{
          hiddenColumns: ["canceled"],
          visibleProperties: [
            "key",
            "priority",
            "assignee",
            "labels",
            "tasks",
            "comments",
            "due",
            "media",
          ],
        }}
        getTitle={getTitle}
        getValue={getValue}
        setValue={setValue}
        createItem={({ title, value }) => ({
          id: `SHOP-${nextId.current++}`,
          title,
          values: { ...getPropertyDefaults(properties), status: value },
        })}
        onCardsChange={(change) => setIssues(change.apply)}
        onColumnsChange={setColumns}
      >
        {(board) => (
          <>
            <KanbanToolbar board={board} title="Storefront">
              <Button
                size="icon-sm"
                accessibilityLabel="New card"
                onPress={() =>
                  setOpenId(
                    board.create("Untitled card", "planned", null, "start") ??
                      null
                  )
                }
              >
                <PlusIcon />
              </Button>
            </KanbanToolbar>
            <KanbanBoard
              board={board}
              openId={openId}
              onOpenCard={({ id }) => setOpenId(id)}
            />
            <RecordView
              open={openId !== null}
              onOpenChange={(open) => {
                if (!open) setOpenId(null)
              }}
              mode={mode}
              onModeChange={setMode}
              title={issue?.title ?? "Card"}
              onTitleChange={(title) => {
                if (issue) update(issue.id, (entry) => ({ ...entry, title }))
              }}
              state={issue ? "ready" : "missing"}
              context={
                <>
                  <RocketIcon size={16} />
                  <Text numberOfLines={1}>{issue?.id}</Text>
                </>
              }
              cover={
                cover && <RecordViewCover src={cover.url} alt={cover.name} />
              }
              aside={
                issue && (
                  <>
                    <PropertyList
                      key={issue.id}
                      properties={[status, ...properties]}
                      onPropertiesChange={changeProperties}
                      getValue={(id) => getValue(issue, id)}
                      isOnCard={board.isOnCard}
                      onCardChange={board.setOnCard}
                      onValueChange={(id, value) =>
                        update(issue.id, (entry) => setValue(entry, id, value))
                      }
                      onFilesAdd={pickFiles}
                      onOptionCreate={(property, label) => {
                        const value = `${Date.now()}`
                        changeProperties(
                          [status, ...properties].map((entry) =>
                            entry.id === property.id
                              ? {
                                  ...entry,
                                  options: [
                                    ...(entry.options ?? []),
                                    { value, label, color: "gray" },
                                  ],
                                }
                              : entry
                          )
                        )
                        return value
                      }}
                      conversion={{
                        getValues: (id) =>
                          issues.map((entry) => ({
                            recordId: entry.id,
                            value: getValue(entry, id),
                          })),
                        onConvert: ({ property, values }) => {
                          setProperties((list) =>
                            list.map((entry) =>
                              entry.id === property.id ? property : entry
                            )
                          )
                          const converted = new Map(
                            values.map(({ recordId, value }) => [
                              recordId,
                              value,
                            ])
                          )
                          setIssues((list) =>
                            list.map((entry) =>
                              setValue(
                                entry,
                                property.id,
                                converted.get(entry.id) ?? null
                              )
                            )
                          )
                        },
                      }}
                    />
                    <PropertyAdd
                      onPropertyAdd={(property) =>
                        setProperties((list) => [...list, property])
                      }
                    />
                  </>
                )
              }
            >
              {issue && (
                <IssueContent
                  key={issue.id}
                  issue={issue}
                  onChange={(change) => update(issue.id, change)}
                />
              )}
            </RecordView>
          </>
        )}
      </Kanban>
    </PropertyIconProvider>
  )
}

function IssueContent({
  issue,
  onChange,
}: {
  issue: Issue
  onChange: (change: (issue: Issue) => Issue) => void
}) {
  const tasks = issue.tasks ?? []
  const done = tasks.filter(({ isDone }) => isDone).length
  return (
    <>
      <RecordViewSection title="Description">
        <Textarea
          accessibilityLabel="Description"
          placeholder="Add a description"
          defaultValue={issue.notes}
          onEndEditing={(event) => {
            const notes = event.nativeEvent.text
            onChange((entry) => ({ ...entry, notes }))
          }}
        />
      </RecordViewSection>
      {tasks.length > 0 && (
        <RecordViewSection title={`Sub-tasks ${done}/${tasks.length}`}>
          {tasks.map((task, index) => (
            <View key={task.title} className="flex-row items-center gap-3">
              <Checkbox
                accessibilityLabel={task.title}
                checked={task.isDone}
                onCheckedChange={(isDone) =>
                  onChange((entry) => ({
                    ...entry,
                    tasks: tasks.map((other, place) =>
                      place === index ? { ...other, isDone } : other
                    ),
                  }))
                }
              />
              <Text className="shrink">{task.title}</Text>
            </View>
          ))}
        </RecordViewSection>
      )}
    </>
  )
}

type QueuedIssue = { id: string; title: string; columnId: string }

const queueColumns: KanbanColumnDefinition[] = [
  { id: "planned", name: "Planned", icon: "status-todo", color: "gray" },
  { id: "active", name: "Active", icon: "status-progress", color: "yellow" },
]

const loadQueue: KanbanLoader<QueuedIssue> = async ({
  columnId,
  cursor,
  limit,
}) => {
  await new Promise((resolve) => setTimeout(resolve, 600))
  const start = cursor === null ? 0 : Number(cursor)
  return {
    items: Array.from({ length: limit }, (_, place) => ({
      id: `${columnId.toUpperCase()}-${start + place + 1}`,
      columnId,
      title: `Review request ${start + place + 1}`,
    })),
    nextCursor: start + limit < 500 ? String(start + limit) : null,
    total: 500,
  }
}

const queueProperties: PropertyDefinition[] = [
  { id: "id", name: "ID", type: "key" },
]

function PagedBoard() {
  return (
    <Kanban<QueuedIssue>
      columns={queueColumns}
      properties={queueProperties}
      load={loadQueue}
      pageSize={20}
    />
  )
}

// MARK: A bike workshop: its own words, parts and commands

type Repair = {
  id: string
  title: string
  stage: string
  customer: string
  phone: string
  price: number
  due?: string
}

const repairColumns: KanbanColumnDefinition[] = [
  { id: "waiting", name: "Waiting", icon: "status-todo", color: "gray" },
  { id: "bench", name: "On the bench", icon: "status-progress", color: "blue" },
  { id: "ready", name: "Ready", icon: "status-done", color: "green" },
]
const repairProperties: PropertyDefinition[] = [
  { id: "due", name: "Promised for", type: "date" },
  { id: "price", name: "Price", type: "number", visibility: "hide" },
]
const initialRepairs: Repair[] = [
  {
    id: "R-31",
    title: "New chain and cassette",
    stage: "waiting",
    customer: "Hana Sato",
    phone: "+15550123",
    price: 96,
    due: "2027-01-08",
  },
  {
    id: "R-32",
    title: "Front wheel out of true",
    stage: "waiting",
    customer: "Maya Chen",
    phone: "+15550142",
    price: 28,
  },
  {
    id: "R-29",
    title: "Bleed both brakes",
    stage: "bench",
    customer: "Daniel Okafor",
    phone: "+15550167",
    price: 64,
    due: "2027-01-05",
  },
]
const repairLabels: Partial<KanbanLabels> = {
  newCard: "New repair",
  cardTitle: "What needs fixing?",
  archived: (bike) => `${bike} went home.`,
}
const repairCommands: KanbanCommands<Repair> = {
  // Bikes go home; nothing here is deleted.
  archive: { label: "Collected" },
  delete: false,
  call: {
    label: "Call customer",
    icon: <PhoneIcon />,
    surfaces: ["card-menu"],
    group: "open",
    isShown: ({ items }) => items.length === 1,
    run: ({ items: [repair] }) => {
      if (repair) void Linking.openURL(`tel:${repair.phone}`)
    },
  },
}
const money = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

function WorkshopBoard() {
  const [repairs, setRepairs] = React.useState(initialRepairs)
  const [columns, setColumns] = React.useState(repairColumns)
  const nextId = React.useRef(33)
  return (
    <KanbanRoot
      label="Repairs"
      bottomInset={52}
      items={repairs}
      columns={columns}
      properties={repairProperties}
      groupBy="stage"
      colors={["gray", "blue", "orange", "green"]}
      commands={repairCommands}
      labels={repairLabels}
      createItem={({ title, columnId }) => ({
        id: `R-${nextId.current++}`,
        title,
        stage: columnId,
        customer: "Walk-in",
        phone: "+15550100",
        price: 0,
      })}
      onCardsChange={(change) => setRepairs(change.apply)}
      onColumnsChange={setColumns}
    >
      <KanbanToolbar title="Repairs" />
      <KanbanBoard<Repair>
        renderColumnHeader={() => <RepairColumnHeader />}
        renderCardParts={() => <RepairCard />}
      />
      <KanbanFloats>
        <KanbanNotices duration={4000} />
        <KanbanSelectionBar />
      </KanbanFloats>
      <View className="corner-curve absolute inset-x-0 bottom-0 h-10 items-center justify-center rounded-(--radius-surface) bg-surface-4 shadow-surface-4">
        <Text numberOfLines={1}>Open until 6 pm.</Text>
      </View>
    </KanbanRoot>
  )
}

function RepairCard() {
  const { item } = useKanbanCard<Repair>()
  return (
    <>
      <KanbanCardBadges />
      <KanbanCardTitle />
      <KanbanCardDetails />
      <KanbanCardFooter>
        <Text numberOfLines={1} className="flex-1 text-muted-foreground">
          {item.customer}
        </Text>
        <Text>{money.format(item.price)}</Text>
      </KanbanCardFooter>
    </>
  )
}

/** Our header, with what the bikes in it will bring in. */
function RepairColumnHeader() {
  const { column, items } = useKanbanColumn<Repair>()
  const total = items.reduce((sum, { price }) => sum + price, 0)
  return (
    <KanbanColumnHeader>
      <PropertyMark mark={column} />
      <KanbanColumnTitle />
      <KanbanColumnCount />
      <KanbanColumnHint />
      <Text className="text-muted-foreground">{money.format(total)}</Text>
      <KanbanColumnActions />
    </KanbanColumnHeader>
  )
}

export { KanbanExample }
