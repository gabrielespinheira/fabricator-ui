/**
 * The emoji palette. Each hue runs from a light tint (1) to a deep tone (4 or
 * 5), and a drawing uses two to four of them. Outer silhouettes stay between
 * steps 1 and 4 so they hold on light and dark surfaces.
 */
export const EMOJI_PALETTE = {
  // Emoji yellow: 2 is every face and hand.
  y1: "#ffe48a",
  y2: "#ffca33",
  y3: "#f7a51c",
  y4: "#cf7709",
  o1: "#ffc58f",
  o2: "#ff9838",
  o3: "#f36c21",
  o4: "#bd470d",
  r1: "#ffa9ad",
  r2: "#fb5165",
  r3: "#dc2742",
  r4: "#9a1433",
  p1: "#ffcbdf",
  p2: "#ff8dba",
  p3: "#ef5396",
  p4: "#b52a6b",
  v1: "#ddceff",
  v2: "#ac8aff",
  v3: "#7d54ea",
  v4: "#4e2dab",
  b1: "#c4e3ff",
  b2: "#62b4ff",
  b3: "#2a83f2",
  b4: "#1855b8",
  b5: "#17387a",
  t1: "#bdf3f1",
  t2: "#55d2d8",
  t3: "#1aa5b2",
  t4: "#0d6c7c",
  g1: "#c9f1b2",
  g2: "#74cd5f",
  g3: "#38a648",
  g4: "#1f733a",
  g5: "#14502c",
  n1: "#eccfa4",
  n2: "#c68c58",
  n3: "#985f36",
  n4: "#683f22",
  n5: "#452815",
  s0: "#ffffff",
  s1: "#e1e7f1",
  s2: "#c5cee0",
  s3: "#9eaac0",
  s4: "#7280a0",
  s5: "#525d7c",
  s6: "#363e5a",
  // Ink for faces, eyes and mouths on warm fills.
  k: "#54300f",
} as const

export type EmojiColor = keyof typeof EMOJI_PALETTE

export function resolveEmojiColor(token: string) {
  if (token.startsWith("#")) return token
  const color = EMOJI_PALETTE[token as EmojiColor]
  if (!color) throw new Error(`Unknown emoji colour "${token}"`)
  return color
}
