// The theme's spinner: the pattern every Spinner without a `variant` draws.
//
// Only the names live here, so the theme stays small; the geometry and the
// variables each pattern sets are in shared/lib/spinner-model.ts, which
// installs with the component. A test keeps the two lists equal. Append names:
// React Native stores a pattern by its index.

export const SPINNER_NAMES = [
  "orbit",
  "ripple",
  "cascade",
  "wave",
  "pulse",
  "braid",
  "ring",
  "comet",
  "bounce",
  "equalizer",
  "flip",
  "scan",
  "quad-swap",
  "quad-fold",
  "tic-tac",
  "bloom",
  "checker",
  "diagonal",
  "triangle",
  "square",
  "rings",
  "hex",
] as const

export type SpinnerName = (typeof SPINNER_NAMES)[number]

export const DEFAULT_SPINNER: SpinnerName = "orbit"
