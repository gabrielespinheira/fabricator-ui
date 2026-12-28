import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"

// The diagram the page opens with: how an order is fulfilled, and the tables
// it's kept in. Load yours with `parseCanvasDocument` from the canvas, and
// save what `canvas.toJSON()` returns.

export const DIAGRAM_NAME = "Order fulfilment"

const FLOW = "fulfilment"
const DATA = "data"

export const DIAGRAM_NODES: CanvasNode[] = [
  {
    id: FLOW,
    type: "group",
    position: { x: 0, y: 0 },
    width: 712,
    height: 448,
    data: { label: "Fulfilment" },
  },
  {
    id: "placed",
    type: "pill",
    position: { x: 40, y: 64 },
    parentId: FLOW,
    color: "green",
    data: { text: "Order placed" },
  },
  {
    id: "reserve",
    type: "rectangle",
    position: { x: 40, y: 184 },
    parentId: FLOW,
    data: { text: "Reserve stock" },
  },
  {
    id: "in-stock",
    type: "diamond",
    position: { x: 272, y: 156 },
    width: 168,
    height: 116,
    parentId: FLOW,
    color: "orange",
    data: { text: "All in stock?" },
  },
  {
    id: "pack",
    type: "rectangle",
    position: { x: 528, y: 184 },
    parentId: FLOW,
    data: { text: "Pack the order" },
  },
  {
    id: "delay",
    type: "rectangle",
    position: { x: 284, y: 352 },
    parentId: FLOW,
    color: "blue",
    data: { text: "Email a new date" },
  },
  {
    id: "slip",
    type: "document",
    position: { x: 528, y: 316 },
    width: 144,
    height: 76,
    parentId: FLOW,
    data: { text: "Packing slip" },
  },
  {
    id: "courier",
    type: "parallelogram",
    position: { x: 520, y: 64 },
    width: 160,
    height: 60,
    parentId: FLOW,
    data: { text: "Book a courier" },
  },
  {
    id: DATA,
    type: "group",
    position: { x: 0, y: 512 },
    width: 712,
    height: 248,
    data: { label: "Data" },
  },
  {
    id: "customers",
    type: "table",
    position: { x: 32, y: 56 },
    parentId: DATA,
    data: {
      title: "customers",
      rows: [
        { id: "id", name: "id", type: "uuid", key: "primary" },
        { id: "email", name: "email", type: "text", key: "unique" },
        { id: "name", name: "name", type: "text" },
      ],
    },
  },
  {
    id: "orders",
    type: "table",
    position: { x: 456, y: 56 },
    parentId: DATA,
    color: "blue",
    data: {
      title: "orders",
      rows: [
        { id: "id", name: "id", type: "uuid", key: "primary" },
        {
          id: "customer_id",
          name: "customer_id",
          type: "uuid",
          key: "foreign",
        },
        { id: "status", name: "status", type: "text" },
        { id: "ship_by", name: "ship_by", type: "date" },
      ],
    },
  },
  {
    id: "note",
    type: "note",
    position: { x: 752, y: 156 },
    width: 184,
    height: 116,
    data: { text: "Lena checks anything over $500 before it's packed." },
  },
]

function arrow(
  source: string,
  target: string,
  more: Partial<CanvasEdge> = {}
): CanvasEdge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    type: "orthogonal",
    markers: { end: "arrow" },
    ...more,
  }
}

export const DIAGRAM_EDGES: CanvasEdge[] = [
  arrow("placed", "reserve"),
  arrow("reserve", "in-stock"),
  arrow("in-stock", "pack", { label: "Yes" }),
  arrow("in-stock", "delay", { label: "No" }),
  arrow("pack", "slip"),
  arrow("pack", "courier"),
  {
    id: "orders-customers",
    source: "orders",
    sourceHandle: "customer_id",
    target: "customers",
    targetHandle: "id",
    type: "relation",
    markers: { start: "many", end: "one" },
  },
]
