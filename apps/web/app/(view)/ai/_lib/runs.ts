import type { LocalThreadRun } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  applyChainEvents,
  type ChainEvent,
  type ChainStepInput,
  createChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadMessageInit } from "@/styles/base-fabricator/lib/thread-model"

import type { ReplyOptions, RequestOptions, WorkOptions } from "./lesson-code"

// Stand-in models on a clock: each lesson's run streams the steps a real
// model would, so the real Thread draws them.

type Update = LocalThreadRun["update"]

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Stopped", "AbortError"))
      return
    }
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

const emit = (update: Update, event: ChainEvent) =>
  update((run, now) => applyChainEvent(run, event, now))

async function streamText(
  update: Update,
  id: string,
  text: string,
  signal: AbortSignal,
  pace = 24
) {
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(pace, signal)
    emit(update, { type: "step-delta", id, text: word })
  }
}

async function say(
  update: Update,
  id: string,
  text: string,
  signal: AbortSignal
) {
  emit(update, { type: "step-start", step: { id, type: "message", text: "" } })
  await streamText(update, id, text, signal)
  emit(update, { type: "step-end", id })
}

async function think(
  update: Update,
  id: string,
  text: string,
  signal: AbortSignal
) {
  emit(update, {
    type: "step-start",
    step: { id, type: "reasoning", visibility: "full", text: "" },
  })
  await streamText(update, id, text, signal, 18)
  emit(update, { type: "step-end", id })
}

/** A tool call that takes `ms`, then reports `output`. */
async function call(
  update: Update,
  step: Extract<ChainStepInput, { type: "tool" }>,
  ms: number,
  signal: AbortSignal,
  output?: string
) {
  emit(update, { type: "step-start", step })
  await wait(ms, signal)
  if (output !== undefined) {
    emit(update, { type: "step-update", id: step.id, patch: { output } })
  }
  emit(update, { type: "step-end", id: step.id })
}

export async function runChat({ messages, update, signal }: LocalThreadRun) {
  const question = messages.at(-1)
  const text = question?.role === "user" ? question.text : ""
  await wait(400, signal)
  await think(
    update,
    "think",
    "They want something short they can act on. Lead with one pick, then the reason.",
    signal
  )
  await say(
    update,
    "answer",
    /day trip/i.test(text)
      ? "Take the train to **Sintra**: 40 minutes from Rossio. See Pena Palace first, before the tour buses, then walk down to Quinta da Regaleira. Back in Lisbon for dinner."
      : /lisbon/i.test(text)
        ? "Spend the first day in **Alfama**: walk up to the Miradouro de Santa Luzia in the morning, then down through the lanes for lunch. Keep Belém for day two, when the queues at the monastery are shorter on a weekday."
        : "Start from the part that changed last. Read the error from the bottom up: the last frame in your own code is almost always where the fix goes.",
    signal
  )
}

export function createReplyRun(options: ReplyOptions) {
  // A citation mark opens its source; without sources there's none to open.
  const cite = (index: number) => (options.sources ? ` [${index}]` : "")
  return async function runReply({ update, signal }: LocalThreadRun) {
    await wait(400, signal)
    if (options.thinking) {
      await think(
        update,
        "think",
        "First trip, short stay. They'll want to walk everywhere, so pick a central area with a tram line, then one quieter option.",
        signal
      )
    }
    if (options.sources) {
      emit(update, {
        type: "step-start",
        step: {
          id: "sources",
          type: "sources",
          query: "where to stay in lisbon",
          sources: [
            {
              id: "visit",
              title: "Where to stay in Lisbon - Visit Lisboa",
              url: "https://www.visitlisboa.com",
            },
            {
              id: "carris",
              title: "Tram 28 route and times - Carris",
              url: "https://www.carris.pt",
            },
          ],
        },
      })
      emit(update, { type: "step-end", id: "sources" })
    }
    await say(
      update,
      "answer",
      `Stay in **Baixa** or **Chiado** for a first visit${cite(1)}:\n\n- Everything in the centre is a walk away, and tram 28 starts here${cite(2)}.\n- **Príncipe Real** is quieter, with gardens and good cafés, a short climb up.\n\nAvoid Bairro Alto if you sleep lightly: it stays loud until late.`,
      signal
    )
  }
}

const PLAN = [
  { content: "Read the itinerary", status: "pending" },
  { content: "Check museum opening days", status: "pending" },
  { content: "Move the museum visit", status: "pending" },
] as const

export function createWorkRun(options: WorkOptions) {
  return async function runWork({ update, signal }: LocalThreadRun) {
    await wait(400, signal)
    const plan = PLAN.map((entry) => ({ ...entry }))
    const tick = (index: number) => {
      if (!options.plan) return
      plan.forEach((entry, at) => {
        entry.status = (
          at < index ? "completed" : at === index ? "in_progress" : "pending"
        ) as never
      })
      emit(update, {
        type: "step-update",
        id: "plan",
        patch: { entries: plan.map((entry) => ({ ...entry })) },
      })
    }
    if (options.plan) {
      emit(update, {
        type: "step-start",
        step: { id: "plan", type: "plan", entries: plan },
      })
      tick(0)
    }
    await say(
      update,
      "note-1",
      "I'll read the itinerary, then check when the museum is open.",
      signal
    )
    if (options.reads) {
      await call(
        update,
        {
          id: "read",
          type: "tool",
          name: "Read",
          kind: "read",
          input: { file_path: "itinerary.md" },
        },
        700,
        signal
      )
      await call(
        update,
        {
          id: "web",
          type: "tool",
          name: "WebSearch",
          kind: "web",
          input: { query: "Museu Nacional do Azulejo opening days" },
        },
        900,
        signal,
        "Open Tuesday to Sunday, 10:00 to 18:00. Closed on Mondays."
      )
    }
    tick(1)
    await say(
      update,
      "note-2",
      "The museum is closed on Mondays, so the visit moves to Tuesday.",
      signal
    )
    tick(2)
    if (options.edits) {
      await call(
        update,
        {
          id: "edit",
          type: "tool",
          name: "Edit",
          kind: "edit",
          input: { file_path: "itinerary.md" },
          diffs: [
            {
              path: "itinerary.md",
              oldText:
                "## Monday\n- Museu Nacional do Azulejo\n\n## Tuesday\n- LX Factory",
              newText:
                "## Monday\n- LX Factory\n\n## Tuesday\n- Museu Nacional do Azulejo",
            },
          ],
        },
        900,
        signal
      )
    }
    if (options.commands) {
      await call(
        update,
        {
          id: "check",
          type: "tool",
          name: "Bash",
          kind: "terminal",
          input: { command: "bun run check-links itinerary.md" },
        },
        800,
        signal,
        "✓ 14 links checked\n✓ 0 broken"
      )
    }
    tick(3)
    await say(
      update,
      "answer",
      "Done. The Azulejo museum is closed on Mondays, so it's now on **Tuesday**, and LX Factory takes Monday instead.",
      signal
    )
  }
}

export function createRequestRun(options: RequestOptions) {
  return async function runRequest({
    update,
    signal,
    waitForResponse,
  }: LocalThreadRun) {
    await wait(400, signal)
    if (options.request === "question") {
      emit(update, {
        type: "step-start",
        step: {
          id: "ask",
          type: "tool",
          name: "askUser",
          kind: "custom",
          status: "pending",
          awaiting: true,
          input: {
            question: "What kind of evening?",
            options: [
              { label: "Fado and petiscos" },
              { label: "Seafood by the river" },
            ],
          },
        },
      })
      const answer = await waitForResponse("ask")
      const choice =
        answer.type === "answer" ? String(answer.value) : "Fado and petiscos"
      await say(
        update,
        "answer",
        choice.startsWith("Seafood")
          ? "Then **Sea Me** in Chiado: book for 20:00, and ask for the counter."
          : "Then **Tasca do Chico** in Bairro Alto: fado from 21:00, no booking, so arrive early.",
        signal
      )
      return
    }
    emit(update, {
      type: "step-start",
      step: {
        id: "book",
        type: "tool",
        name: "book_table",
        kind: "request",
        phrase: "Book a table at Taberna da Rua",
        status: "pending",
        approval: "requested",
        input: { place: "Taberna da Rua", time: "20:00", people: 2 },
      },
    })
    const answer = await waitForResponse("book")
    if (answer.type === "approval" && !answer.approved) {
      await say(
        update,
        "answer",
        "I didn't book. Taberna da Rua keeps a few tables for walk-ins until 20:30.",
        signal
      )
      return
    }
    await wait(800, signal)
    emit(update, {
      type: "step-update",
      id: "book",
      patch: {
        phrase: "Booked a table at Taberna da Rua",
        output: "Table for 2 at 20:00",
      },
    })
    emit(update, { type: "step-end", id: "book" })
    await say(
      update,
      "answer",
      "Booked a table for two at **Taberna da Rua**, 20:00 on your first night.",
      signal
    )
  }
}

export const ROUTE_STOPS = [
  "Sé Cathedral",
  "Miradouro de Santa Luzia",
  "Castelo de São Jorge",
  "Miradouro da Graça",
]

export async function runComponent({ update, signal }: LocalThreadRun) {
  await wait(400, signal)
  emit(update, {
    type: "step-start",
    step: {
      id: "route",
      type: "tool",
      name: "show_route",
      kind: "custom",
      status: "running",
      input: { stops: [] },
    },
  })
  for (let count = 1; count <= ROUTE_STOPS.length; count++) {
    await wait(350, signal)
    emit(update, {
      type: "step-update",
      id: "route",
      patch: { input: { stops: ROUTE_STOPS.slice(0, count) } },
    })
  }
  emit(update, {
    type: "step-update",
    id: "route",
    patch: { output: { minutes: 95 } },
  })
  emit(update, { type: "step-end", id: "route" })
  await say(
    update,
    "answer",
    "About an hour and a half on foot, mostly uphill to the castle. Go early: the viewpoints are quiet before ten.",
    signal
  )
}

// ── More chats ──────────────────────────────────────────────────────────────

const lastText = (messages: LocalThreadRun["messages"]) => {
  const last = messages.at(-1)
  return last?.role === "user" ? last.text : ""
}

/** A plain answer: no thinking, no tools, no sources. */
export async function runQuick({ update, signal }: LocalThreadRun) {
  await wait(500, signal)
  await say(
    update,
    "answer",
    "Not much. Cards work almost everywhere, contactless included, and the metro takes them at the gate. Keep €20 for the tascas and the bakery counter that are cash only.",
    signal
  )
}

const GUIDE = `## Day 1: Alfama and the castle

Start at the **Sé Cathedral** and walk uphill. The lanes are steep, so wear shoes with grip.

- Morning: Castelo de São Jorge, before the queue builds after 10:00
- Lunch: grilled sardines at a tasca on Rua de São Miguel
- Evening: fado in a small house, booked for 21:00

## Day 2: Belém

Take tram 15 from Praça da Figueira.

| Stop | Time | Tip |
| --- | --- | --- |
| Jerónimos Monastery | 1h 30 | Weekdays, before 11:00 |
| Pastéis de Belém | 30 min | Eat in; the takeaway line is longer |
| MAAT | 1h | Walk the roof at sunset |

## Day 3: Sintra

The train from Rossio takes 40 minutes. Buy the Pena Palace ticket online, for the first slot.

> Sintra is cooler than Lisbon. Bring a layer, even in summer.

Back by 19:00 for a last dinner in Príncipe Real.`

/** A long, rich answer: headings, lists, a table and a quote. */
export async function runGuide({ update, signal }: LocalThreadRun) {
  await wait(400, signal)
  await think(
    update,
    "think",
    "Three days, first visit. One area per day, so nobody crosses the city twice.",
    signal
  )
  emit(update, {
    type: "step-start",
    step: { id: "answer", type: "message", text: "" },
  })
  await streamText(update, "answer", GUIDE, signal, 8)
  emit(update, { type: "step-end", id: "answer" })
}

export const PASTED_ITINERARY = `Here's my whole plan, can you check it?
Fri 09:00 land at LIS, metro to Baixa-Chiado
Fri 11:00 check in at the hotel on Rua Garrett
Fri 12:00 lunch at Time Out Market
Fri 14:00 Belém: Jerónimos, the tower, pastéis
Fri 19:30 dinner in Bairro Alto
Sat 08:30 train to Sintra from Rossio
Sat 10:00 Pena Palace
Sat 13:00 Quinta da Regaleira
Sat 17:00 back to Lisbon
Sun 10:00 Alfama walk, castle
Sun 13:00 lunch at a tasca
Sun 15:00 Gulbenkian Museum
Sun 20:00 fado
Mon 09:00 Azulejo Museum
Mon 13:00 flight home`

/** The answer to a long pasted message. */
export async function runReview({ update, signal }: LocalThreadRun) {
  await wait(400, signal)
  await think(
    update,
    "think",
    "Check each day for closures and travel time. Monday is the risk: museums close.",
    signal
  )
  await say(
    update,
    "answer",
    "Most of it works. Two changes:\n\n1. **Monday:** the Azulejo Museum is closed on Mondays. Swap it with the Gulbenkian on Sunday.\n2. **Friday:** Belém after a morning flight is a lot. Move it to Sunday morning and keep Friday for Baixa and Chiado, near the hotel.\n\nEverything else fits, and the Sintra train leaves every 20 minutes, so 08:30 is a good call.",
    signal
  )
}

/** A finished reply, as a saved thread stores it. */
function savedReply(
  id: string,
  steps: readonly ChainStepInput[]
): ThreadMessageInit {
  const events: ChainEvent[] = [{ type: "run-start", at: 0 }]
  for (const step of steps) {
    events.push({ type: "step-start", step, at: 0 })
    events.push({ type: "step-end", id: step.id, at: 1200 })
  }
  events.push({ type: "run-end", at: 1200 })
  return {
    id,
    role: "assistant",
    run: applyChainEvents(createChainRun(), events, 1200),
  }
}

function savedMessage(id: string, text: string): ThreadMessageInit {
  return { id, role: "user", text, status: "sent" }
}

/** Earlier turns, so the trip chat opens as a long thread. */
export const TRIP_HISTORY: readonly ThreadMessageInit[] = [
  savedMessage("trip-1", "We land in Lisbon on Friday at 9. Three nights."),
  savedReply("trip-2", [
    {
      id: "a",
      type: "message",
      text: "Three nights is enough for the centre and one day trip. Stay in **Chiado** or **Baixa**: flat, central, and the metro runs straight from the airport.",
    },
  ]),
  savedMessage("trip-3", "We care more about food than museums."),
  savedReply("trip-4", [
    {
      id: "s",
      type: "sources",
      query: "best food lisbon",
      sources: [
        {
          id: "mercado",
          title: "Mercado da Ribeira - Time Out Market",
          url: "https://www.timeoutmarket.com",
        },
      ],
    },
    {
      id: "a",
      type: "message",
      text: "Then plan around meals:\n\n- **Breakfast:** a pastel de nata standing at the counter\n- **Lunch:** the prato do dia at a tasca, usually under €12\n- **Dinner:** seafood in Cais do Sodré, or petiscos in Alfama",
    },
  ]),
  savedMessage("trip-5", "And one day out of the city?"),
  savedReply("trip-6", [
    {
      id: "a",
      type: "message",
      text: "Sintra on Saturday. Go early by train and you're back for dinner.",
    },
  ]),
]

/** The long thread's next reply: everything so far, as one plan. */
export async function runTrip(context: LocalThreadRun) {
  const { messages, update, signal } = context
  if (!/plan/i.test(lastText(messages))) return runChat(context)
  await wait(400, signal)
  await say(
    update,
    "answer",
    "## Friday\nLand at 9, metro to Baixa-Chiado, lunch at the Time Out Market, then a slow walk up to the Miradouro de São Pedro de Alcântara.\n\n## Saturday\nSintra by train from Rossio at 08:30. Pena Palace first, Regaleira after lunch, seafood in Cais do Sodré back in town.\n\n## Sunday\nAlfama in the morning, a tasca for lunch, petiscos and fado in the evening.\n\n## Monday\nA last pastel de nata, and the metro back to the airport.",
    signal
  )
}

/** A tool call that fails, then works when the person retries. */
export function createFlightRun() {
  let attempt = 0
  return async function runFlight({ update, signal }: LocalThreadRun) {
    attempt += 1
    await wait(400, signal)
    const step = {
      id: `flight-${attempt}`,
      type: "tool",
      name: "flight_status",
      kind: "request",
      phrase: "Checking TP 1351",
      input: { flight: "TP 1351", date: "Friday" },
    } as const
    emit(update, { type: "step-start", step })
    await wait(1400, signal)
    if (attempt === 1) {
      emit(update, {
        type: "step-update",
        id: step.id,
        patch: { output: "Timed out after 10 s" },
      })
      emit(update, { type: "step-end", id: step.id, status: "error" })
      throw new Error("The airline's status service didn't answer.")
    }
    emit(update, {
      type: "step-update",
      id: step.id,
      patch: { output: "On time · departs 07:10 · gate 14" },
    })
    emit(update, { type: "step-end", id: step.id })
    await say(
      update,
      "answer",
      "**TP 1351 is on time.** It leaves Porto at 07:10 from gate 14 and lands in Lisbon at 08:05, so your 9:00 plans hold.",
      signal
    )
  }
}

export const HOTELS = [
  { name: "Hotel do Chiado", area: "Chiado", price: 180, rating: 4.6 },
  { name: "Memmo Alfama", area: "Alfama", price: 210, rating: 4.8 },
  { name: "Lisboa Pessoa", area: "Baixa", price: 150, rating: 4.4 },
]

/** Your component with actions: choosing a hotel sends a message. */
export async function runHotels({ messages, update, signal }: LocalThreadRun) {
  const text = lastText(messages)
  const chosen = HOTELS.find((hotel) => text.includes(hotel.name))
  await wait(400, signal)
  if (chosen) {
    await call(
      update,
      {
        id: "book",
        type: "tool",
        name: "book_hotel",
        kind: "request",
        phrase: `Booking ${chosen.name}`,
        input: { hotel: chosen.name, nights: 3 },
      },
      1200,
      signal,
      "Confirmed · 3 nights"
    )
    await say(
      update,
      "answer",
      `Booked **${chosen.name}** for three nights from Friday, €${chosen.price} a night. Check-in opens at 14:00; they'll hold your bags before that.`,
      signal
    )
    return
  }
  emit(update, {
    type: "step-start",
    step: {
      id: "hotels",
      type: "tool",
      name: "show_hotels",
      kind: "custom",
      status: "running",
      input: { hotels: [] },
    },
  })
  for (let count = 1; count <= HOTELS.length; count++) {
    await wait(400, signal)
    emit(update, {
      type: "step-update",
      id: "hotels",
      patch: { input: { hotels: HOTELS.slice(0, count) } },
    })
  }
  emit(update, { type: "step-end", id: "hotels" })
  await say(
    update,
    "answer",
    "Three that fit a food-first trip, all walkable to dinner. Choose one and I'll book it.",
    signal
  )
}

export const FORECAST = [
  { day: "Fri", sky: "sun", high: 24, low: 16 },
  { day: "Sat", sky: "cloud-sun", high: 22, low: 15 },
  { day: "Sun", sky: "rain", high: 19, low: 14 },
  { day: "Mon", sky: "sun", high: 23, low: 15 },
] as const

/** A small inline card from your app, beside a short answer. */
export async function runWeather({ update, signal }: LocalThreadRun) {
  await wait(400, signal)
  await call(
    update,
    {
      id: "forecast",
      type: "tool",
      name: "show_forecast",
      kind: "custom",
      input: { city: "Lisbon", days: FORECAST },
    },
    900,
    signal
  )
  await say(
    update,
    "answer",
    "Warm and mostly dry. Sunday brings rain in the afternoon, so keep it for the Gulbenkian and a long lunch indoors.",
    signal
  )
}
