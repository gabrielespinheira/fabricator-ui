import { at, type Drawings } from "./parts"

/** A person, man or woman: Unicode's three versions of most people. */
export type Who = "p" | "m" | "w"

export type Hair = { back?: string; front?: string }

const BROWN = "n4"

/** Hair in front of and behind a full-size head centred on 12, 12.8. */
export const hair = {
  crop: (c = BROWN): Hair => ({
    front: `${c} M4 13.4Q2.4 2.5 12 2.2q9.6.3 8 11.2-1.7-.6-2-4.2-6.3.8-9.8-2-1 3.7-2.3 4-.2 1.6-1.9 2.2z`,
  }),
  bob: (c = BROWN): Hair => ({
    back: `${c} M3 18Q1.3 2.4 12 1.9 22.7 2.4 21 18q-.3 1.4-1.8 1.2H4.8Q3.3 19.4 3 18z`,
    front: `${c} M4.4 13.3Q3.7 3.6 12 3.4q8.3.2 7.6 9.9-3.6-1.2-5.6-5.2-3.3 4.3-9.6 5.2z`,
  }),
  long: (c = BROWN): Hair => ({
    back: `${c} M2.4 21.6Q1.5 2 12 1.7 22.5 2 21.6 21.6q-.2 2-2.2 2h-3.2V12H7.8v11.6H4.6q-2 0-2.2-2z`,
    front: `${c} M4.4 13.9Q3.7 3.5 12 3.3q8.3.2 7.6 10.6Q15 11.8 12.3 7.2 9.5 11.8 4.4 13.9z`,
  }),
  curly: (c = BROWN): Hair => ({
    front: `${c} M4.2 13.5a3 3 0 0 1-1.5-4.6 3.2 3.2 0 0 1 2.6-4.6 3.5 3.5 0 0 1 4.7-2.4 3.5 3.5 0 0 1 4.7.2 3.5 3.5 0 0 1 4.2 2.6 3.2 3.2 0 0 1 2.3 4.6 3 3 0 0 1-1.5 4.2q-1.6-1.4-1.7-3.7-2.3.3-3.3-1.6-1.8 1.3-3.7 0-1.7 1.5-3.5.6.2 3.2-3.3 4.7z`,
  }),
  curls: (c = BROWN): Hair => ({
    back: `${c} M5.5 23a3.5 3.5 0 0 1-3.3-5 3.5 3.5 0 0 1-.6-5 3.5 3.5 0 0 1 1-5 4 4 0 0 1 3.9-4.5 4.5 4.5 0 0 1 5.5-2 4.5 4.5 0 0 1 5.5 2 4 4 0 0 1 3.9 4.5 3.5 3.5 0 0 1 1 5 3.5 3.5 0 0 1-.6 5 3.5 3.5 0 0 1-3.3 5z`,
    front: `${c} M4.5 13.5Q4 4 12 3.7q8 .3 7.5 9.8-2-.9-2.3-3.2-2.2.2-3.2-1.6-1.9 1.5-3.7 0-1.4 1.8-3.3 1.3-.1 2.8-2.5 3.5z`,
  }),
  bald: (): Hair => ({}),
}

export const brown = { p: hair.bob, m: hair.crop, w: hair.long } as const

const skinEars = (skin: string, shade: string) =>
  `%${skin} c4.3 13.6 2.1; %${shade} c4.2 13.6 .9`
const skull = (skin: string) => `${skin} q12 12.9 7.9 8.7`

export const look = {
  calm: "%k/2 M8.9 13.6v-1; k/1.6 M9.3 17.4q2.7 1.9 5.4 0",
  glad: "%k/2 M8.9 13.4v-1; k M8.7 16.3h6.6q.5 0 .4.5a3.75 3.75 0 0 1-7.4 0q-.1-.5.4-.5z",
  sad: "%k/2 M8.9 13.8v-.8; %k/1.3 M7 10.9q1.5-.1 2.5-1.2; k/1.6 M9.5 18.4q2.5-1.9 5 0",
  cross:
    "%k/2 M8.9 14v-.6; %k/1.5 M7 10.7l2.9 1.2; k/1.6 M9.5 18.2q2.5-1.5 5 0",
  closed: "%k/1.5 M7.2 13.2q1.5 1.7 3.1 0; k/1.6 M9.6 17.4q2.4 1.6 4.8 0",
  blank: "",
}

export type HeadOptions = {
  hair?: Hair
  look?: string
  over?: string
  behind?: string
  skin?: string
  shade?: string
  ears?: boolean
}

/** The whole head, filling the canvas. */
export function head({
  hair: { back = "", front = "" } = {},
  look: face = look.calm,
  over = "",
  behind = "",
  skin = "y2",
  shade = "y3",
  ears = true,
}: HeadOptions = {}) {
  return [
    behind,
    back,
    ears ? skinEars(skin, shade) : "",
    skull(skin),
    face,
    front,
    over,
  ].join("; ")
}

/** Each version keeps its own shirt colour, with a darker tone for sleeves. */
export const shirts: Record<Who, string> = { p: "g3", m: "b3", w: "v3" }
export const sleeves: Record<Who, string> = { p: "g4", m: "b4", w: "v4" }

export const shoulders = (color: string) =>
  `${color} M2 23.4q-.2-7.5 6.8-8h6.4q7 .5 6.8 8z`

export type BustOptions = HeadOptions & {
  shirt?: string
  /** Lowers and shrinks the head to leave room for a tall hat. */
  tall?: boolean
  /** Clothing details over the shoulders, in canvas units. */
  outfit?: string
  /** Props in front of everything, in canvas units. */
  props?: string
  /** Scenery behind everything, in canvas units. */
  scene?: string
}

/** Head and shoulders. `over` stays in head units, so a hat fits both views. */
export function bust(who: Who, options: BustOptions = {}) {
  const {
    shirt = shirts[who],
    outfit = "",
    props = "",
    scene = "",
    behind = "",
    skin = "y2",
    shade = "y3",
    ears = true,
    look: face = look.calm,
    over = "",
  } = options
  const { back = "", front = "" } = options.hair ?? brown[who]()
  const scale = options.tall ? "[t0 -2 s.66" : "[t0 -3.5 s.7"
  return [
    scene,
    `${scale}; ${behind}; ]`,
    shoulders(shirt),
    outfit,
    back ? `${scale}; ${back}; ]` : "",
    `${shade} M9.7 13h4.6v3.3q-2.3 2.2-4.6 0z`,
    `${scale}; ${ears ? skinEars(skin, shade) : ""}; ${skull(skin)}; ${face}; ${front}; ${over}; ]`,
    props,
  ].join("; ")
}

/** Eyes and mouth turned to the left, for figures seen from the side. */
export const lookLeft =
  "k/2.2 M6.6 13.8v-1M11.8 13.8v-1; k/1.7 M7.2 17.6q2 1.3 4 .2"

type MiniOptions = HeadOptions & { scale?: number; turn?: number }

/** A small head for full-length figures, centred on x, y. */
export function mini(
  x: number,
  y: number,
  who: Who,
  options: MiniOptions = {}
) {
  const { scale = 0.38, turn = 0, ...rest } = options
  return at(
    x,
    y,
    scale,
    head({ hair: brown[who](), look: lookLeft, ears: false, ...rest }),
    turn
  )
}

const ZWJ = "\u200d"
const SIGNS = { p: "", m: `${ZWJ}♂`, w: `${ZWJ}♀` } as const
const PEOPLE = { p: "🧑", m: "👨", w: "👩" } as const

/** `🙋`, `🙋‍♂️` and `🙋‍♀️` from one drawing. */
export function gendered(emoji: string, draw: (who: Who) => string): Drawings {
  return Object.fromEntries(
    (["p", "m", "w"] as const).map((who) => [emoji + SIGNS[who], draw(who)])
  )
}

/** `🧑‍🍳`, `👨‍🍳` and `👩‍🍳` from one drawing. */
export function role(object: string, draw: (who: Who) => string): Drawings {
  return Object.fromEntries(
    (["p", "m", "w"] as const).map((who) => [
      `${PEOPLE[who]}${ZWJ}${object}`,
      draw(who),
    ])
  )
}

/** Adds the mirrored `➡️` version of every drawing. */
export function facingRight(drawings: Drawings): Drawings {
  return Object.fromEntries(
    Object.entries(drawings).flatMap(([emoji, drawing]) => [
      [emoji, drawing],
      [`${emoji}${ZWJ}➡`, `[m; ${drawing}; ]`],
    ])
  )
}
