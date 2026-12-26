// Runtime data shapes shared by every icon package. Files in runtime/ are
// copied into each package at build time, so they import nothing else.

export type IconTag =
  "path" | "circle" | "rect" | "line" | "polyline" | "polygon" | "ellipse"

export type IconElement = [tag: IconTag, attributes: Record<string, string>]

/** An emoji's shape, or a group that moves the shapes inside it. */
export type EmojiElement =
  | [tag: IconTag, attributes: Record<string, string>, children?: undefined]
  | [tag: "g", attributes: Record<string, string>, children: EmojiElement[]]

/** One Fabricator Emoji: solid colours on a 24 × 24 box. */
export type EmojiData = {
  name: string
  /** The character it draws. */
  emoji: string
  /** Its Unicode name, which assistive technology reads. */
  title: string
  node: EmojiElement[]
}

/** UI icons share the same geometry format across renderers. */
export type IconData = {
  name: string
  node: IconElement[]
  paint?: "fill"
  /** Uniform optical correction around the source drawing's centre. */
  opticalScale?: number
  strokeWidth?: number
  /** Fill only: line work that punches transparent detail out of a solid face. */
  cutout?: IconElement[]
  /** Duotone only: filled, translucent shapes drawn under the outline. */
  secondary?: IconElement[]
}

export type IconWeight = "outline" | "fill" | "duotone"
export type IconDirection =
  | "left"
  | "right"
  | "up"
  | "down"
  | "up-left"
  | "up-right"
  | "down-left"
  | "down-right"

export type IconMotion =
  | IconDirection
  | "exchange-horizontal"
  | "exchange-vertical"
  | "expand"
  | "contract"
  | "receive"
  | "dispatch"
  | "exit-diagonal"
  | "send"
  | "rotate-back"
  | "rotate-forward"
  | "blink"
  | "envelope"
  | "shutter"
  | "clock"
  | "heartbeat"
  | "radiate"
  | "sound"
  | "shackle"
  | "check"
  | "drag"
  | "rows"
  | "bars"
  | "stack"
  | "bookmark"
  | "pencil"
  | "bell"
  | "toggle"
  | "sidebar-toggle"
  | "panel-left"
  | "panel-right"
  | "turn"
  | "open"
  | "pulse"
  | "mark"
  | "lift"
  | "settle"
  | "press"
  | "scan"
  | "swing"
  | "sweep"
  | "widen"
  | "rise"
  | "spark"
  | "hop"
  | "nod"
  | "lean"

/** Curves an animated rig names: Motion's own, plus three of Fabricator's. */
export type AnimatedEase =
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  /** Arrivals and settles. */
  | "out"
  /** Travel across the icon. */
  | "inOut"
  /** Leaving the frame, accelerating. */
  | "launch"

/** A part of an animated icon: its own shapes move together around a pivot. */
export type AnimatedRigPart = {
  /** The pivot, in icon units. */
  origin: [x: number, y: number]
  /** The part this one rides on. */
  parent?: number
  /** A box in icon units that the part stays inside, fixed to its parent: what leaves it comes back in. */
  clip?: [x1: number, y1: number, x2: number, y2: number]
  /** Moves the whole drawing, so its shapes need no part of their own. */
  whole?: true
}

/** Keyframes for one part, timed from the start of the play. */
export type AnimatedRigTrack = {
  part: number
  /** Motion values: x and y in icon units, rotate in degrees, scale, opacity, pathLength. */
  values: Record<string, number[]>
  duration: number
  /** Seconds after the play starts. */
  at?: number
  ease?: AnimatedEase | AnimatedEase[]
  times?: number[]
}

/** A shape that only shows while the icon plays: sound arcs, a glint, a trail. */
export type AnimatedRigEffect = {
  /** The effect's own part, for its pivot, clip and parent. */
  part: number
  /** A stroke in the icon's colour; `strokeWidth` here overrides the icon's. */
  shape: IconElement
  /** Weights that leave it out, where the drawing would hide it. */
  skip?: IconWeight[]
}

/** How an animated icon moves: its parts and the play that moves them. */
export type AnimatedRig = {
  parts: AnimatedRigPart[]
  play: AnimatedRigTrack[]
  effects?: AnimatedRigEffect[]
  /** Set without motion once a play ends, where the drawing looks the same (a gear a tooth on). */
  reset?: [part: number, values: Record<string, number>][]
  /** Keep the end pose while triggered; letting go springs home. */
  hold?: true
}

/** A shape of an animated drawing; the third item is the part it moves with. */
export type AnimatedElement = [
  tag: IconTag,
  attributes: Record<string, string>,
  part?: number,
]

/** Icon data split into parts: subpaths that move apart are shapes of their own. */
export type AnimatedDrawing = Omit<
  IconData,
  "node" | "cutout" | "secondary"
> & {
  node: AnimatedElement[]
  cutout?: AnimatedElement[]
  secondary?: AnimatedElement[]
}

export type BrandColors = {
  /** Achromatic marks follow `currentColor` instead of a hex. */
  inherit: boolean
  light: string
  dark: string
}

export type GradientStop = {
  offset: string
  color: string
  opacity?: string
}

/** A gradient that art fills reference as `url(#<id>)`; renderers make the id unique per instance. */
export type BrandGradient = {
  type: "linearGradient" | "radialGradient"
  id: string
  attributes: Record<string, string>
  stops: GradientStop[]
}

export type BrandArt = {
  width: number
  height: number
  opticalScale?: number
  node: IconElement[]
  /** For logos whose colours are gradients (Firefox, Telegram). */
  gradients?: BrandGradient[]
}

/** Brand marks: fill paint. */
export type BrandIconData = {
  name: string
  /** Single-colour geometry on a 24 × 24 box. */
  node: IconElement[]
  /** The brand's own colours, for marks unrecognisable in one colour. */
  art?: BrandArt
  colors: BrandColors
  /** Optical correction below 1: widens the viewBox so the mark shrinks. */
  scale?: number
  opticalScale?: number
}

export type OutlineCatalogEntry = {
  name: string
  set: "outline"
  aliases: string[]
  categories: string[]
  tags: string[]
}

export type BrandCatalogEntry = {
  name: string
  set: "brands"
  title: string
  group: string
  aliases: string[]
  tags: string[]
  hex: string
  source: string
  license: string
  guidelines?: string
  /** Where the multi-colour art comes from, when the mark has art. */
  artSource?: string
  /** The credit the mark's licence asks for. */
  credit?: string
}

/** A label for filtering the Fabricator catalog. */
export type IconCategory = {
  name: string
  title: string
}

/** An icon in the Fabricator Animated set. */
export type AnimatedCatalogEntry = Omit<OutlineCatalogEntry, "set"> & {
  set: "animated"
  motion?: IconMotion
  /** Compatibility flag for archived animations with older geometry. */
  isOlderDrawing?: boolean
}

export type VariantCatalogEntry = Omit<OutlineCatalogEntry, "set"> & {
  set: "fill" | "duotone"
}

export type CatalogEntry =
  | OutlineCatalogEntry
  | VariantCatalogEntry
  | BrandCatalogEntry
  | AnimatedCatalogEntry
  | FileCatalogEntry

export type FileCatalogEntry = Omit<OutlineCatalogEntry, "set"> & {
  set: "files"
}

export type IconSet = CatalogEntry["set"]

/** An emoji's metadata. Emoji are found by character too, so they have a search of their own. */
export type EmojiCatalogEntry = {
  name: string
  set: "emoji"
  /** The fully qualified Unicode sequence. */
  emoji: string
  /** The Unicode name. */
  title: string
  /** The keyboard's group, such as "Food & Drink". */
  group: string
  tags: string[]
}
