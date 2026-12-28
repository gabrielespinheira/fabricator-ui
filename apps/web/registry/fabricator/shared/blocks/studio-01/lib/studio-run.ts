import {
  getStudioIntent,
  MORE_POSTER_PHOTOS,
  POSTER_ASPECTS,
  POSTER_PHOTOS,
  type PosterAspect,
  STUDIO_FILM,
} from "@/registry/bases/__base__/blocks/studio-01/lib/studio-media"
import {
  applyChainEvent,
  type ChainEvent,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type LocalThreadRun } from "@/registry/bases/__base__/lib/local-thread"

// A stand-in for your creative agent, on a clock: it asks the format, makes
// poster takes, renders the film, and renders it again from notes. Swap it
// for a model call with the studio's chat components as tools.

type Update = LocalThreadRun["update"]

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Stopped", "AbortError"))
    const timer = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

function emit(update: Update, event: ChainEvent) {
  update((run, now) => applyChainEvent(run, event, now))
}

async function say(
  update: Update,
  signal: AbortSignal,
  id: string,
  text: string
) {
  emit(update, { type: "step-start", step: { id, type: "message", text: "" } })
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(28, signal)
    emit(update, { type: "step-delta", id, text: word })
  }
  emit(update, { type: "step-end", id })
}

async function renderFilm(
  update: Update,
  signal: AbortSignal,
  id: string,
  notes: string[]
) {
  emit(update, {
    type: "step-start",
    step: {
      id,
      type: "tool",
      name: "render_film",
      kind: "custom",
      input: { title: STUDIO_FILM.title, notes },
    },
  })
  for (const value of [0.15, 0.4, 0.65, 0.9]) {
    await wait(550, signal)
    emit(update, {
      type: "step-update",
      id,
      patch: { progress: { label: "Rendering", value } },
    })
  }
  await wait(400, signal)
  emit(update, {
    type: "step-update",
    id,
    patch: { output: { seconds: STUDIO_FILM.seconds }, progress: undefined },
  })
  emit(update, { type: "step-end", id })
}

async function makePosters(
  update: Update,
  signal: AbortSignal,
  id: string,
  aspect: PosterAspect,
  takes: string[]
) {
  emit(update, {
    type: "step-start",
    step: {
      id,
      type: "tool",
      name: "generate_posters",
      kind: "custom",
      status: "pending",
      input: { count: 4, aspect },
    },
  })
  // The prompt arrives as the agent writes it.
  for (const prompt of [
    "Fabricator launch",
    "Fabricator launch poster, open",
    "Fabricator launch poster, open landscapes, calm light",
  ]) {
    await wait(220, signal)
    emit(update, {
      type: "step-update",
      id,
      patch: { input: { prompt, count: 4, aspect } },
    })
  }
  emit(update, {
    type: "step-update",
    id,
    patch: {
      status: "running",
      input: {
        prompt: "Fabricator launch poster, open landscapes, calm light",
        count: 4,
        aspect,
      },
      progress: { position: 2 },
    },
  })
  await wait(700, signal)
  for (const value of [0.3, 0.6, 0.9]) {
    await wait(500, signal)
    emit(update, {
      type: "step-update",
      id,
      patch: { progress: { label: "Generating", value } },
    })
  }
  await wait(400, signal)
  emit(update, {
    type: "step-update",
    id,
    patch: { progress: undefined, output: { takes } },
  })
  emit(update, { type: "step-end", id })
}

export async function runStudio({
  messages,
  reply,
  update,
  signal,
  waitForResponse,
}: LocalThreadRun) {
  const last = messages.at(-1)
  const text = last?.role === "user" ? last.text : ""
  const id = (name: string) => `${reply.id}-${name}`
  await wait(350, signal)

  switch (getStudioIntent(text)) {
    case "press-kit": {
      const call = id("press-kit")
      emit(update, {
        type: "step-start",
        step: {
          id: call,
          type: "tool",
          name: "export_press_kit",
          kind: "custom",
        },
      })
      await wait(900, signal)
      emit(update, {
        type: "step-update",
        id: call,
        patch: { output: { files: 6 } },
      })
      emit(update, { type: "step-end", id: call })
      await say(
        update,
        signal,
        id("answer"),
        "The press kit has the chosen poster, the film's latest version and six stills."
      )
      return
    }
    case "revise-film": {
      await renderFilm(update, signal, id("film"), [text])
      await say(
        update,
        signal,
        id("answer"),
        "Here's v2 with your notes. The logo now lands on the beat. v1 is folded above if you want to compare."
      )
      return
    }
    case "film": {
      await renderFilm(update, signal, id("film"), [])
      await say(
        update,
        signal,
        id("answer"),
        "The film's ready. Pause anywhere and press Note to tell me what to change at that moment."
      )
      return
    }
    case "chose-take": {
      const take = text.match(/take (\d)/i)?.[1]
      await say(
        update,
        signal,
        id("answer"),
        `Good choice. ${take ? `Take ${take}'s` : "Its"} colours lead the campaign, and the headline sits in its open sky. Want the launch film next?`
      )
      return
    }
    case "more-posters": {
      await makePosters(
        update,
        signal,
        id("posters"),
        "3:4",
        MORE_POSTER_PHOTOS
      )
      await say(
        update,
        signal,
        id("answer"),
        "Four more in the same light. The first set is folded above if you want it back."
      )
      return
    }
    case "posters": {
      const question = id("ask")
      emit(update, {
        type: "step-start",
        step: {
          id: question,
          type: "tool",
          name: "askUser",
          kind: "custom",
          status: "pending",
          awaiting: true,
          input: {
            question: "Which shape should the posters be?",
            options: [
              { label: "Portrait" },
              { label: "Square" },
              { label: "Wide" },
            ],
          },
        },
      })
      const answer = await waitForResponse(question)
      const aspect =
        answer.type === "answer"
          ? (POSTER_ASPECTS[String(answer.value)] ?? "3:4")
          : "3:4"

      await makePosters(update, signal, id("posters"), aspect, POSTER_PHOTOS)
      await say(
        update,
        signal,
        id("answer"),
        "Four takes. Pick one to use, or tell me what to change."
      )
    }
  }
}
