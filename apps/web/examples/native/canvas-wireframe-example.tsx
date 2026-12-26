import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import {
  type CanvasElement,
  CanvasPrototype,
  wireframeKit,
} from "@/registry/native/ui/canvas-wireframe"
import { Toaster } from "@/registry/native/ui/toast"

const kits = [wireframeKit]

const CART: CanvasElement[] = [
  { id: "cart-heading", type: "heading", data: { text: "Your cart" } },
  {
    id: "cart-tote",
    type: "item",
    data: {
      icon: "shopping-bag",
      title: "Canvas tote",
      detail: "Natural, large",
      value: "$48.00",
    },
  },
  {
    id: "cart-apron",
    type: "item",
    data: {
      icon: "shopping-bag",
      title: "Linen apron",
      detail: "Two pockets",
      value: "$64.00",
    },
  },
  { id: "cart-line", type: "separator" },
  {
    id: "cart-total",
    type: "total",
    data: { text: "Total", value: "$112.00" },
  },
  {
    id: "cart-delivery",
    type: "badge",
    data: { text: "Free delivery by Friday", tone: "success" },
  },
  { id: "cart-space", type: "spacer" },
  { id: "cart-pay", type: "button", data: { text: "Continue to payment" } },
]

const PAYMENT: CanvasElement[] = [
  { id: "pay-heading", type: "heading", data: { text: "Payment" } },
  {
    id: "pay-method",
    type: "tabs",
    data: {
      items: [
        { id: "card", label: "Card" },
        { id: "bank", label: "Bank" },
      ],
    },
  },
  {
    id: "pay-number",
    type: "input",
    data: { text: "Card number", placeholder: "1234 5678 9012 3456" },
  },
  {
    id: "pay-name",
    type: "input",
    data: { text: "Name on card", placeholder: "As it is on the card" },
  },
  { id: "pay-space", type: "spacer" },
  {
    id: "pay-total",
    type: "total",
    data: { text: "To pay today", value: "$112.00" },
  },
  { id: "pay-now", type: "button", data: { text: "Pay $112.00" } },
  {
    id: "pay-back",
    type: "button",
    data: { text: "Back to cart", look: "ghost" },
  },
]

const nodes: CanvasNodeRecord[] = [
  {
    id: "cart",
    type: "screen",
    position: { x: 0, y: 0 },
    data: { title: "Cart", path: "/cart", device: "iphone", content: CART },
  },
  {
    id: "payment",
    type: "screen",
    position: { x: 560, y: 0 },
    data: {
      title: "Payment",
      path: "/payment",
      device: "iphone",
      content: PAYMENT,
    },
  },
]

const LINK = {
  type: "orthogonal",
  markers: { end: "arrow" },
} satisfies Partial<CanvasEdgeRecord>

const edges: CanvasEdgeRecord[] = [
  {
    ...LINK,
    id: "to-payment",
    source: "cart",
    sourceHandle: "cart-pay",
    target: "payment",
  },
  {
    ...LINK,
    id: "to-cart",
    source: "payment",
    sourceHandle: "pay-back",
    target: "cart",
  },
]

function Checkout() {
  return (
    <Example title="Checkout screens">
      <Canvas
        label="Checkout screens"
        kits={kits}
        defaultNodes={nodes}
        defaultEdges={edges}
        selectionBar
        className="h-[560px] w-full rounded-xl"
      />
    </Example>
  )
}

function Play() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  return (
    <Example title="Playing it">
      <View className="h-[620px] w-full">
        <CanvasPrototype controller={canvas} startId="cart" />
      </View>
    </Example>
  )
}

export function CanvasWireframeExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Checkout />
      <Play />
    </ExampleWrapper>
  )
}
