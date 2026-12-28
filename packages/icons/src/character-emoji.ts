"use client"

import { createElement, Suspense, use, useEffect, useState } from "react"

import {
  type EmojiComponent,
  type EmojiProps,
  renderEmoji,
} from "./create-emoji.js"
import {
  EMOJI_CHUNK_SIZE,
  emojiCharacters,
  emojiChunks,
} from "./generated/emoji-lookup.js"
import { emojiKey } from "./generated/runtime/emoji.js"

/** Null when the chunk couldn't be loaded, which leaves the characters. */
type Drawings = EmojiComponent[] | null

type LookedUpEmoji = { emoji: string; index: number; props: EmojiProps }

const indexes = new Map(
  emojiCharacters.split(" ").map((character, index) => [character, index])
)
const loading = new Map<number, Promise<Drawings>>()
const loaded = new Map<number, Drawings>()

function loadChunk(chunk: number) {
  const started = loading.get(chunk)
  if (started) return started
  const load = emojiChunks[chunk]!()
    .then(
      (module) => module.default,
      () => null
    )
    .then((drawings) => {
      loaded.set(chunk, drawings)
      return drawings
    })
  loading.set(chunk, load)
  return load
}

/** The system's glyph, in the box the drawing would take. */
function renderCharacter(emoji: string, props: EmojiProps) {
  return renderEmoji(props, {
    label: emoji,
    shapes: createElement(
      "text",
      {
        x: 12,
        y: 12,
        fontSize: 19,
        textAnchor: "middle",
        dominantBaseline: "central",
        fill: "currentColor",
      },
      emoji
    ),
  })
}

function renderDrawing(
  { emoji, index, props }: LookedUpEmoji,
  drawings: Drawings
) {
  const Drawing = drawings?.[index % EMOJI_CHUNK_SIZE]
  return Drawing ? createElement(Drawing, props) : renderCharacter(emoji, props)
}

function LoadedEmoji(lookedUp: LookedUpEmoji) {
  const chunk = Math.floor(lookedUp.index / EMOJI_CHUNK_SIZE)
  return renderDrawing(lookedUp, use(loadChunk(chunk)))
}

/**
 * Holds the space while the drawing loads, then draws it: React keeps a
 * fallback on screen for at least 300 ms, longer than most chunks take.
 */
function LoadingEmoji(lookedUp: LookedUpEmoji) {
  const chunk = Math.floor(lookedUp.index / EMOJI_CHUNK_SIZE)
  const [, setLoadedChunk] = useState<number>()

  useEffect(() => {
    let isCurrent = true
    void loadChunk(chunk).then(() => {
      if (isCurrent) setLoadedChunk(chunk)
    })
    return () => {
      isCurrent = false
    }
  }, [chunk])

  const drawings = loaded.get(chunk)
  return drawings === undefined
    ? renderEmoji(lookedUp.props, { label: lookedUp.emoji })
    : renderDrawing(lookedUp, drawings)
}

/**
 * Draws any emoji from its character: `<Emoji emoji="🚀" />`. Loads the
 * drawing on demand, and shows the character itself when there isn't one,
 * as for skin tones.
 */
export function Emoji({ emoji, ...props }: EmojiProps & { emoji: string }) {
  const index = indexes.get(emojiKey(emoji))
  if (index === undefined) return renderCharacter(emoji, props)
  const lookedUp = { emoji, index, props }
  return createElement(
    Suspense,
    { fallback: createElement(LoadingEmoji, lookedUp) },
    createElement(LoadedEmoji, lookedUp)
  )
}
