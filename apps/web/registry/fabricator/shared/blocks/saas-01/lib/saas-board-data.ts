import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  NORTHWIND,
  type SaasLink,
  type SaasTicket,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { type KanbanColumn } from "@/registry/bases/__base__/lib/kanban-model"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-model"

// How the board shows a ticket: its columns, its properties and what a card
// says. The tickets themselves are in saas-data.

export const BOARD_COLUMNS: KanbanColumn[] = [
  { id: "planned", name: "Planned", icon: "status-todo", color: "purple" },
  {
    id: "progress",
    name: "In progress",
    icon: "status-progress",
    color: "yellow",
  },
  { id: "review", name: "In review", icon: "status-review", color: "blue" },
  { id: "done", name: "Done", icon: "status-done", color: "green" },
]

export const TICKET_PROPERTIES: PropertyDefinition[] = [
  {
    id: "status",
    name: "Status",
    type: "status",
    required: true,
    options: BOARD_COLUMNS.map(({ id, name, icon, color }) => ({
      value: id,
      label: name,
      icon,
      color,
    })),
  },
  { id: "id", name: "ID", type: "key", isSystem: true, isReadOnly: true },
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
    options: TEAM.map((id) => ({
      value: id,
      label: PEOPLE[id].name,
      image: PEOPLE[id].image,
    })),
  },
  {
    id: "labels",
    name: "Labels",
    type: "multi-select",
    options: [
      { value: "bug", label: "Bug", color: "red" },
      { value: "feature", label: "Feature", color: "blue" },
      { value: "api", label: "API", color: "teal" },
      { value: "design", label: "Design", color: "purple" },
    ],
  },
  { id: "due", name: "Due date", type: "date" },
]

export const BOARD_VIEW = {
  visibleProperties: ["id", "priority", "assignee", "labels", "due"],
}

/** Where the export bug came from, and what fixes it. */
export const BUG_LINKS: SaasLink[] = [
  {
    app: "support",
    recordId: NORTHWIND.case,
    title: "Case 2214",
    detail: "Northwind",
  },
  {
    app: "files",
    recordId: NORTHWIND.file,
    title: "export.ts",
    detail: "The fix",
  },
]

export const getTicketValue = (ticket: SaasTicket, id: string) =>
  ticket[id as keyof SaasTicket]

export const setTicketValue = (
  ticket: SaasTicket,
  id: string,
  value: unknown
) => ({ ...ticket, [id]: value }) as SaasTicket

/** Never answers, so each column shows the cards it waits for. */
export const waitForTickets = () => new Promise<never>(() => {})
