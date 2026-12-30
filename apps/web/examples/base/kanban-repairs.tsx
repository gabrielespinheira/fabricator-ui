"use client"

// A bike workshop's board: its own words, a call to the customer as a command,
// bikes that are collected instead of deleted, a question before a column with
// bikes goes, the price at a card's foot and the money waiting in each column.
import * as React from "react"
import { PhoneIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/styles/base-fabricator/ui/dialog"
import {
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
  KanbanNotices,
  KanbanRoot,
  KanbanSelectionBar,
  KanbanToolbar,
  useKanbanCard,
  useKanbanColumn,
  useKanbanContext,
} from "@/styles/base-fabricator/ui/kanban"
import {
  type PropertyDefinition,
  PropertyMark,
} from "@/styles/base-fabricator/ui/properties"

type Repair = {
  id: string
  title: string
  stage: string
  customer: string
  phone: string
  price: number
  mechanic?: string
  due?: string
}

const initialColumns: KanbanColumnDefinition[] = [
  { id: "waiting", name: "Waiting", icon: "status-todo", color: "gray" },
  { id: "bench", name: "On the bench", icon: "status-progress", color: "blue" },
  { id: "ready", name: "Ready", icon: "status-done", color: "green" },
]

const properties: PropertyDefinition[] = [
  {
    id: "mechanic",
    name: "Mechanic",
    type: "person",
    options: [
      { value: "nora", label: "Nora Ahmed" },
      { value: "lucas", label: "Lucas Ferreira" },
    ],
  },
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
    mechanic: "nora",
    due: "2027-01-05",
  },
  {
    id: "R-26",
    title: "Full service",
    stage: "ready",
    customer: "Leo Park",
    phone: "+15550189",
    price: 140,
    mechanic: "lucas",
  },
]

const COLORS = ["gray", "blue", "orange", "green"]
const labels: Partial<KanbanLabels> = {
  newCard: "New repair",
  cardTitle: "What needs fixing?",
  untitled: "A bike",
  archived: (bike) => `${bike} went home.`,
}
const money = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

export default function KanbanRepairs() {
  const [repairs, setRepairs] = React.useState(initialRepairs)
  const [columns, setColumns] = React.useState(initialColumns)
  const [closing, setClosing] = React.useState<KanbanColumnDefinition>()
  const nextId = React.useRef(33)

  const commands: KanbanCommands<Repair> = {
    // Bikes go home; nothing here is deleted, so Delete does this too.
    archive: { label: "Collected", shortcut: ["backspace", "delete"] },
    delete: false,
    call: {
      label: "Call customer",
      icon: <PhoneIcon />,
      shortcut: "t",
      surfaces: ["card-menu"],
      group: "open",
      isShown: ({ items }) => items.length === 1,
      run: ({ items: [repair] }) => {
        if (repair) location.assign(`tel:${repair.phone}`)
      },
    },
    // Any column can go, once its bikes have another one.
    "delete-column": {
      canRun: () => true,
      run: ({ column, items, runDefault }) =>
        items.length > 0 ? setClosing(column) : runDefault(),
    },
  }

  return (
    <KanbanRoot
      label="Repairs"
      fit="fill"
      bottomInset={52}
      className="h-[34rem] w-full"
      items={repairs}
      columns={columns}
      properties={properties}
      groupBy="stage"
      colors={COLORS}
      commands={commands}
      labels={labels}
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
      <p className="absolute inset-x-0 bottom-0 flex h-(--density-40) items-center justify-center rounded-(--radius-surface) bg-surface-4 type-sm text-muted-foreground shadow-surface-4">
        Open until 6 pm. Bikes left overnight stay locked in the back.
      </p>
      <CloseColumn
        column={closing}
        onClose={() => setClosing(undefined)}
        onColumnRemove={(id) =>
          setColumns((list) => list.filter((entry) => entry.id !== id))
        }
      />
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
        <span className="min-w-0 flex-1 truncate">{item.customer}</span>
        <span className="text-foreground tabular-nums">
          {money.format(item.price)}
        </span>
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
      <span className="type-sm text-muted-foreground tabular-nums">
        {money.format(total)}
      </span>
      <KanbanColumnActions />
    </KanbanColumnHeader>
  )
}

/** Asks where a column's bikes go before it's deleted. */
function CloseColumn({
  column,
  onClose,
  onColumnRemove,
}: {
  column: KanbanColumnDefinition | undefined
  onClose: () => void
  onColumnRemove: (id: string) => void
}) {
  const board = useKanbanContext<Repair>()
  const bikes =
    board.groups.find((group) => group.column.id === column?.id)?.items ?? []
  return (
    <Dialog
      open={column !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete {column?.name}</DialogTitle>
          <DialogDescription>
            Where do its {bikes.length} repairs go?
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-(--density-gap-8)">
          {board.columns
            .filter(({ id }) => id !== column?.id)
            .map((target) => (
              <Button
                key={target.id}
                variant="outline"
                onClick={() => {
                  board.move(
                    bikes.map(({ id }) => id),
                    target.id,
                    0
                  )
                  if (column) onColumnRemove(column.id)
                  onClose()
                }}
              >
                <PropertyMark mark={target} />
                {target.name}
              </Button>
            ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
