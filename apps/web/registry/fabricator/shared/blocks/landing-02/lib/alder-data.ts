// The page's sample content. Alder is a made-up bank: replace the figures,
// rates and terms with your own before you publish anything.

export const NAV_LINKS = [
  { label: "Send abroad", href: "#abroad" },
  { label: "Pots", href: "#pots" },
  { label: "Business", href: "#accounts" },
  { label: "Plans", href: "#plans" },
]

export const HOLDER = "Inês Carvalho"

export const OPENING_ACCOUNT = {
  cents: 421_860,
  entries: [
    { id: "rent", name: "Rent, December", cents: 95_000 },
    { id: "books", name: "Livraria Sol", cents: 2_390 },
    { id: "taxi", name: "Taxi home", cents: 780 },
  ],
}

export const PURCHASES = [
  { id: "coffee", name: "Café Aurora", label: "Coffee", cents: 340 },
  { id: "groceries", name: "Mercado Novo", label: "Groceries", cents: 4_215 },
  { id: "taxi", name: "Taxi to the airport", label: "Taxi", cents: 1_890 },
] as const

export const CARD_COLOURS = [
  {
    id: "lime",
    label: "Lime",
    surface: "oklch(0.9 0.15 125)",
    ink: "oklch(0.27 0.055 162)",
  },
  {
    id: "chalk",
    label: "Chalk",
    surface: "oklch(0.965 0.008 130)",
    ink: "oklch(0.27 0.055 162)",
  },
  {
    id: "clay",
    label: "Clay",
    surface: "oklch(0.68 0.13 42)",
    ink: "oklch(0.2 0.04 40)",
  },
  {
    id: "night",
    label: "Night",
    surface: "oklch(0.19 0.02 160)",
    ink: "oklch(0.94 0.03 130)",
  },
] as const

export const FACTS = [
  { value: "€0", label: "to open and keep an account" },
  { value: "3.1%", label: "a year on savings with Plus, paid monthly" },
  { value: "0.4%", label: "to send abroad, at the real rate" },
  { value: "24/7", label: "a person answers, usually in a minute" },
]

export const ALDER_FEE = 0.004
/** A typical bank's margin on the exchange rate. */
export const BANK_FEE = 0.032

export const DESTINATIONS = [
  {
    id: "BRL",
    place: "Brazil",
    rate: 6.42,
    symbol: "R$",
    arrives: "in 20 seconds",
  },
  {
    id: "GBP",
    place: "the UK",
    rate: 0.87,
    symbol: "£",
    arrives: "in 20 seconds",
  },
  { id: "USD", place: "the US", rate: 1.17, symbol: "$", arrives: "today" },
  { id: "JPY", place: "Japan", rate: 183.2, symbol: "¥", arrives: "tomorrow" },
] as const

export const SALARY = 2_800
export const SAVINGS_RATE = 0.031

export const POTS = [
  { id: "home", label: "Rent and bills", amount: 1_150, max: 1_500 },
  { id: "trip", label: "Japan in October", amount: 250, max: 600 },
  { id: "rainy", label: "Rainy day", amount: 200, max: 600 },
] as const

export type PotId = (typeof POTS)[number]["id"]

export const BUSINESS_POINTS = [
  "Send an invoice and see the second it’s paid",
  "VAT set aside from every payment",
  "Cards for your team, each with its own limit",
]

export const PERSONAL_POINTS = [
  "Split any payment with a tap",
  "Shared accounts for a home, a trip or a band",
  "Subscriptions in one list, each with an off switch",
]

export const PLANS = [
  { id: "everyday", name: "Everyday", price: "€0" },
  { id: "plus", name: "Plus", price: "€6" },
  { id: "business", name: "Business", price: "€9" },
] as const

export type PlanId = (typeof PLANS)[number]["id"]

export const PLAN_ROWS: {
  label: string
  values: Record<PlanId, string | boolean>
}[] = [
  {
    label: "Cards",
    values: { everyday: "1", plus: "3", business: "One per person" },
  },
  {
    label: "Free transfers abroad",
    values: { everyday: "€500 a month", plus: "€5,000", business: "€5,000" },
  },
  {
    label: "Interest on savings",
    values: { everyday: "2.4%", plus: "3.1%", business: "2.8%" },
  },
  {
    label: "Shared accounts",
    values: { everyday: true, plus: true, business: true },
  },
  {
    label: "Travel and phone cover",
    values: { everyday: false, plus: true, business: false },
  },
  {
    label: "Invoices and VAT pots",
    values: { everyday: false, plus: false, business: true },
  },
]

export const QUESTIONS = [
  {
    id: "safe",
    question: "Is my money protected?",
    answer:
      "Yes. Deposits are protected up to €100,000 per person by the national guarantee scheme, and we never lend out what’s in your current account.",
  },
  {
    id: "switch",
    question: "How do I move from my old bank?",
    answer:
      "Tell us which bank and pick a day. We move your salary, direct debits and standing orders, and forward anything that arrives late for 13 months.",
  },
  {
    id: "open",
    question: "What do I need to open an account?",
    answer:
      "Your phone and an ID card or passport. Most people have an account number in five minutes and a card in three working days.",
  },
  {
    id: "earn",
    question: "How does Alder make money?",
    answer:
      "From Plus and Business plans, a small fee from shops when you pay by card, and the difference between what we earn on savings and what we pay you.",
  },
]
