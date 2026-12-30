import type {
  IdeProjectData,
  IdeSource,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"

// The sample project: a shop halfway through showing prices in the shopper's
// own currency. One thing is still broken, one import is left over, and a
// test says so.

const FORMAT_BEFORE = `const price = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

/** 1250 becomes "$12.50". */
export function formatPrice(cents: number) {
  return price.format(cents / 100)
}

const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
})

/** "Mar 4", for a delivery. */
export function formatDay(date: Date) {
  return day.format(date)
}

/** "3 items", and "1 item". */
export function formatItems(count: number) {
  return count === 1 ? "1 item" : \`\${count} items\`
}
`

const FORMAT_AFTER = `import { type Currency, LOCALES } from "./currencies"

/** 1250 becomes "$12.50", or "12,50 €" for someone who pays in euros. */
export function formatPrice(cents: number, currency: Currency = "USD") {
  const price = new Intl.NumberFormat(LOCALES[currency], {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  })
  return price.format(cents / 100)
}

const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
})

/** "Mar 4", for a delivery. */
export function formatDate(date: Date) {
  return day.format(date)
}

/** "3 items", and "1 item". */
export function formatItems(count: number) {
  return count === 1 ? "1 item" : \`\${count} items\`
}
`

const CURRENCIES = `/** Where each currency's readers live, which is how its prices are written. */
export const LOCALES = {
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
} as const

export type Currency = keyof typeof LOCALES

export const isCurrency = (code: string): code is Currency => code in LOCALES
`

const CART_BEFORE = `import { formatItems, formatPrice } from "../lib/format"
import { useCart } from "./use-cart"
import "./cart.css"

export function Cart() {
  const { lines, total, remove } = useCart()

  if (lines.length === 0) {
    return <p className="cart-empty">Nothing in your cart yet.</p>
  }

  return (
    <section className="cart">
      <h2>{formatItems(lines.length)}</h2>
      <ul>
        {lines.map((line) => (
          <li key={line.id}>
            <span>{line.name}</span>
            <span>{formatPrice(line.cents * line.quantity)}</span>
            <button onClick={() => remove(line.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <strong>{formatPrice(total)}</strong>
    </section>
  )
}
`

const CART_AFTER = `import { type Currency } from "../lib/currencies"
import { formatItems, formatPrice } from "../lib/format"
import { useCart } from "./use-cart"
import "./cart.css"

export function Cart({ currency }: { currency: Currency }) {
  const { lines, total, remove } = useCart()

  if (lines.length === 0) {
    return <p className="cart-empty">Nothing in your cart yet.</p>
  }

  return (
    <section className="cart">
      <h2>Your cart</h2>
      <ul>
        {lines.map((line) => (
          <li key={line.id}>
            <span>{line.name}</span>
            <span>{formatPrice(line.cents * line.quantity, currency)}</span>
            <button onClick={() => remove(line.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <strong>{formatPrice(total, currency)}</strong>
    </section>
  )
}
`

const CART_CSS = `.cart {
  display: grid;
  gap: 1rem;

  & li {
    display: grid;
    grid-template-columns: 1fr auto auto;
    align-items: baseline;
    gap: 0.75rem;
  }

  & strong {
    font-variant-numeric: tabular-nums;
    text-align: end;
  }
}

.cart-empty {
  color: oklch(0.55 0.01 260);
}
`

const USE_CART = `import { useSyncExternalStore } from "react"

export type CartLine = {
  id: string
  name: string
  cents: number
  quantity: number
}

let lines: readonly CartLine[] = []
const listeners = new Set<() => void>()

function set(next: readonly CartLine[]) {
  lines = next
  for (const listener of listeners) listener()
}

export function add(line: Omit<CartLine, "quantity">) {
  const found = lines.find(({ id }) => id === line.id)
  set(
    found
      ? lines.map((entry) =>
          entry === found ? { ...entry, quantity: entry.quantity + 1 } : entry
        )
      : [...lines, { ...line, quantity: 1 }]
  )
}

export function remove(id: string) {
  set(lines.filter((line) => line.id !== id))
}

export const getTotal = (cart: readonly CartLine[]) =>
  cart.reduce((sum, { cents, quantity }) => sum + cents * quantity, 0)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useCart() {
  const cart = useSyncExternalStore(subscribe, () => lines)
  return { lines: cart, total: getTotal(cart), remove }
}
`

const CHECKOUT = `import { useState } from "react"

import { useCart } from "../cart/use-cart"
import { formatDay, formatPrice } from "../lib/format"
import { placeOrder } from "../lib/orders"

const DAYS_TO_SHIP = 3

export function Checkout() {
  const { lines, total } = useCart()
  const [isPlaced, setPlaced] = useState(false)
  const arrival = new Date()
  arrival.setDate(arrival.getDate() + DAYS_TO_SHIP)

  if (isPlaced) return <p>Thank you. It arrives {formatDay(arrival)}.</p>

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        await placeOrder(lines)
        setPlaced(true)
      }}
    >
      <p>Arrives {formatDay(arrival)}</p>
      <button>Pay {formatPrice(total)}</button>
    </form>
  )
}
`

const ORDERS = `import type { CartLine } from "../cart/use-cart"

export async function placeOrder(lines: readonly CartLine[]) {
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines }),
  })
  if (!response.ok) throw new Error("The order didn't go through.")
  const { id }: { id: string } = await response.json()
  return id
}
`

const MAIN = `import { createRoot } from "react-dom/client"

import { Cart } from "./cart/cart"
import { Checkout } from "./checkout/checkout"

const root = document.getElementById("root")

if (root) {
  createRoot(root).render(
    <main>
      <Cart currency="EUR" />
      <Checkout />
    </main>
  )
}
`

const FORMAT_TEST = `import { expect, test } from "bun:test"

import { formatItems, formatPrice } from "../src/lib/format"

test("keeps the cents", () => {
  expect(formatPrice(1250)).toBe("$12.50")
})

test("writes euros the way their readers do", () => {
  expect(formatPrice(1250, "EUR")).toEndWith("€")
})

test("counts one item as one", () => {
  expect(formatItems(1)).toBe("1 item")
  expect(formatItems(3)).toBe("3 items")
})
`

const CART_TEST = `import { expect, test } from "bun:test"

import { getTotal } from "../src/cart/use-cart"

const tea = { id: "tea", name: "Green tea", cents: 1250, quantity: 2 }
const cup = { id: "cup", name: "Stoneware cup", cents: 1800, quantity: 1 }

test("adds up every line", () => {
  expect(getTotal([tea, cup])).toBe(4300)
})

test("an empty cart costs nothing", () => {
  expect(getTotal([])).toBe(0)
})
`

const HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Corner shop</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./src/main.tsx"></script>
  </body>
</html>
`

const PACKAGE = `{
  "name": "corner-shop",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun index.html",
    "build": "bun build index.html --outdir dist",
    "test": "bun test"
  },
  "dependencies": {
    "react": "^19.2.0",
    "react-dom": "^19.2.0"
  }
}
`

const TSCONFIG = `{
  "compilerOptions": {
    "target": "ESNext",
    "module": "Preserve",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noEmit": true
  },
  "include": ["src", "tests"]
}
`

const README = `# Corner shop

A small shop: a cart, a checkout and the orders behind them.

## Working on it

\`\`\`bash
bun install
bun run dev
\`\`\`

Prices are whole cents everywhere, and only become text in
\`src/lib/format.ts\`. Run \`bun test\` before you commit.
`

/** A file nobody has touched since the last commit. */
const same = (path: string, text: string): IdeSource => ({
  path,
  head: text,
  text,
})

export const PROJECT: IdeProjectData = {
  name: "corner-shop",
  branch: "currencies",
  ahead: 0,
  files: [
    {
      path: "src/lib/format.ts",
      head: FORMAT_BEFORE,
      text: FORMAT_AFTER,
    },
    { path: "src/lib/currencies.ts", head: null, text: CURRENCIES },
    { path: "src/cart/cart.tsx", head: CART_BEFORE, text: CART_AFTER },
    same("src/cart/cart.css", CART_CSS),
    same("src/cart/use-cart.ts", USE_CART),
    same("src/checkout/checkout.tsx", CHECKOUT),
    same("src/lib/orders.ts", ORDERS),
    same("src/main.tsx", MAIN),
    same("tests/cart.test.ts", CART_TEST),
    same("tests/format.test.ts", FORMAT_TEST),
    same("index.html", HTML),
    same("package.json", PACKAGE),
    same("README.md", README),
    same("tsconfig.json", TSCONFIG),
  ],
}

/** What's open when the project is. */
export const FIRST_FILES = ["src/lib/format.ts", "src/cart/cart.tsx"]
