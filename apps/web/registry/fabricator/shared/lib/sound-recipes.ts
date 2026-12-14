/*
 * The recipes behind Fabricator's interface sounds: no React, no
 * Web Audio. The website synthesizes them live; React Native renders them to
 * files (lib/sound-synth). Change a sound here and both follow.
 */

export type SoundName =
  // Actions
  | "tap"
  | "press"
  | "thud"
  | "tick"
  | "copy"
  // Selection
  | "check"
  | "uncheck"
  | "pick"
  | "toggle-on"
  | "toggle-off"
  | "latch"
  | "unlatch"
  // Navigation
  | "note"
  | "page"
  | "whisk"
  // Surfaces
  | "pop"
  | "dismiss"
  | "open"
  | "close"
  | "alert"
  | "slide-in"
  | "slide-out"
  | "expand"
  | "collapse"
  // Notifications
  | "notify"
  | "success"
  | "warning"
  | "error"
  // Movement
  | "notch"
  | "grab"
  | "drop"
  // Feedback
  | "deny"

export type SoundCategory =
  | "Actions"
  | "Selection"
  | "Navigation"
  | "Surfaces"
  | "Notifications"
  | "Movement"
  | "Feedback"

/**
 * One layer of a sound. Times are in milliseconds from the start of the sound.
 * An oscillator partial plays `wave` at `freq`; a noise partial plays white
 * noise through a band-pass centred on `freq`.
 */
export type SoundPartial = {
  wave: OscillatorType | "noise"
  freq: number
  /** Glide to this frequency over the partial's length. */
  to?: number
  at?: number
  length: number
  attack?: number
  /** Time from the peak to half gain, before the final fade. */
  decay?: number
  /** Peak level, before the master volume. */
  gain: number
  /** Low-pass cutoff for oscillators; rounds off square and triangle edges. */
  lowpass?: number
  /** Band-pass width for noise (higher is narrower). */
  q?: number
}

export type SoundDefinition = {
  name: SoundName
  category: SoundCategory
  description: string
  /** Where the sound plays by default. */
  usedBy: string
  partials: SoundPartial[]
}

// Short transients can vary greatly in level with a random slice of noise.
// Both players start their filtered noise at the same sample on every play.
export function createSoundNoise() {
  let state = 22222
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return (state / 0xffffffff) * 2 - 1
  }
}

// Keep the attack and the resonance separate. A short strike can sit over a
// longer note, and a catch can land after the movement that leads into it.
function tone(
  freq: number,
  length: number,
  gain: number,
  shape: Omit<Partial<SoundPartial>, "freq" | "length" | "gain"> = {}
): SoundPartial {
  return { wave: "sine", freq, length, gain, ...shape }
}

export const SOUND_DEFINITIONS: SoundDefinition[] = [
  {
    name: "tap",
    category: "Actions",
    description: "A dry tap on a hollow keycap.",
    usedBy: "Secondary, outline, ghost and destructive buttons",
    partials: [
      tone(452, 49, 0.128, { attack: 0.65, to: 406 }),
      tone(1215, 28, 0.067, { attack: 0.4 }),
      tone(3180, 21, 0.18, { wave: "noise", attack: 0.6, decay: 2, q: 0.8 }),
      tone(695, 27, 0.045, { at: 9, attack: 0.6 }),
    ],
  },
  {
    name: "press",
    category: "Actions",
    description: "A deeper key travel with a cushioned stop.",
    usedBy: "Primary buttons",
    partials: [
      tone(740, 23, 0.095, { attack: 0.6, to: 460 }),
      tone(235, 72, 0.16, {
        wave: "triangle",
        lowpass: 1250,
        at: 7,
        attack: 1,
        decay: 5,
        to: 177,
      }),
      tone(532, 42, 0.068, { at: 7, attack: 0.6 }),
      tone(2580, 30, 0.19, { wave: "noise", at: 7, attack: 0.6, decay: 3 }),
      tone(1330, 35, 0.055, { at: 19, attack: 0.7 }),
    ],
  },
  {
    name: "thud",
    category: "Actions",
    description: "A low, damped impact that falls away.",
    usedBy: "Confirmed deletion, played by the app",
    partials: [
      tone(220, 136, 0.145, { to: 76, decay: 10, attack: 1 }),
      tone(393, 70, 0.094, { to: 142, attack: 1 }),
      tone(1540, 93, 0.145, {
        wave: "noise",
        to: 350,
        attack: 3,
        decay: 12,
        q: 0.8,
      }),
    ],
  },
  {
    name: "tick",
    category: "Actions",
    description: "A thin tick from the edge of a key.",
    usedBy: "Links, menu items and navigation rows",
    partials: [
      tone(1240, 26, 0.097, { attack: 0.5 }),
      tone(2330, 13, 0.052, { attack: 0.3 }),
    ],
  },
  {
    name: "copy",
    category: "Actions",
    description: "Two quick, papery snaps.",
    usedBy: "Clipboard success, played by the app",
    partials: [
      tone(605, 30, 0.108, { attack: 0.6 }),
      tone(2940, 32, 0.18, { wave: "noise", to: 1800, attack: 1 }),
      tone(880, 46, 0.11, { at: 44, attack: 0.8 }),
      tone(2200, 23, 0.17, { wave: "noise", at: 44, attack: 1 }),
    ],
  },
  {
    name: "check",
    category: "Selection",
    description: "A bright pluck that rings briefly.",
    usedBy: "Checkboxes and menu checkboxes",
    partials: [
      tone(784, 88, 0.092, { attack: 1, decay: 6 }),
      tone(2008, 50, 0.04, { attack: 0.5 }),
      tone(3080, 18, 0.11, { wave: "noise", attack: 0.6 }),
      tone(392, 29, 0.084, { attack: 0.6 }),
    ],
  },
  {
    name: "uncheck",
    category: "Selection",
    description: "A lower pluck, quickly muted.",
    usedBy: "Checkboxes and menu checkboxes",
    partials: [
      tone(523, 61, 0.108, { attack: 1, decay: 3, to: 468 }),
      tone(1340, 23, 0.062, { attack: 0.5 }),
      tone(1950, 20, 0.12, { wave: "noise", attack: 0.6 }),
      tone(261, 20, 0.072, { attack: 0.7 }),
    ],
  },
  {
    name: "pick",
    category: "Selection",
    description: "One round, hollow pop.",
    usedBy: "Radio buttons, options, commands and calendar days",
    partials: [
      tone(610, 56, 0.133, { attack: 1.6, to: 301, decay: 3 }),
      tone(928, 19, 0.068, { to: 452, attack: 0.8 }),
    ],
  },
  {
    name: "toggle-on",
    category: "Selection",
    description: "A short throw into a bright mechanical snap.",
    usedBy: "Switches",
    partials: [
      tone(264, 42, 0.125, { wave: "triangle", lowpass: 1200, attack: 1 }),
      tone(1380, 20, 0.16, { wave: "noise", to: 3200 }),
      tone(654, 45, 0.126, { at: 24, attack: 0.6, decay: 3 }),
      tone(1630, 21, 0.065, { at: 24, attack: 0.4 }),
      tone(2850, 25, 0.17, { wave: "noise", at: 24, attack: 0.6, decay: 3 }),
    ],
  },
  {
    name: "toggle-off",
    category: "Selection",
    description: "A spring release into a lower stop.",
    usedBy: "Switches",
    partials: [
      tone(625, 27, 0.108, { attack: 0.6 }),
      tone(2600, 20, 0.16, { wave: "noise", to: 1250 }),
      tone(305, 54, 0.147, { at: 21, attack: 0.8, decay: 3 }),
      tone(812, 27, 0.068, { at: 21, attack: 0.5 }),
      tone(1910, 28, 0.17, { wave: "noise", at: 21, attack: 0.6, decay: 3 }),
    ],
  },
  {
    name: "latch",
    category: "Selection",
    description: "A notched key locking down.",
    usedBy: "Toggles and toggle groups",
    partials: [
      tone(322, 48, 0.126, { wave: "square", lowpass: 920, attack: 0.7 }),
      tone(982, 25, 0.073, { at: 11, attack: 0.6 }),
    ],
  },
  {
    name: "unlatch",
    category: "Selection",
    description: "The key springing free.",
    usedBy: "Toggles and toggle groups",
    partials: [
      tone(404, 38, 0.1, {
        wave: "square",
        lowpass: 1370,
        to: 504,
        attack: 0.7,
      }),
      tone(1540, 34, 0.06, { at: 7, attack: 0.4 }),
    ],
  },
  {
    name: "note",
    category: "Navigation",
    description: "A short, mellow wooden note at every position.",
    usedBy: "Tabs, in-place navigation and carousel dots",
    partials: [
      tone(392, 78, 0.104, { attack: 1.1, decay: 5 }),
      tone(1085, 43, 0.06, { attack: 0.6 }),
      tone(2087, 16, 0.035, { attack: 0.4 }),
    ],
  },
  {
    name: "page",
    category: "Navigation",
    description: "A page edge flicking past.",
    usedBy: "Pagination and calendar month buttons",
    partials: [
      tone(540, 27, 0.096, { attack: 0.7, to: 280 }),
      tone(3400, 87, 0.14, {
        wave: "noise",
        q: 0.85,
        to: 830,
        attack: 5,
        decay: 14,
      }),
      tone(960, 24, 0.069, { at: 41, attack: 0.7, to: 475 }),
    ],
  },
  {
    name: "whisk",
    category: "Navigation",
    description: "A light rush of air past the surface.",
    usedBy: "Carousel arrows",
    partials: [
      tone(364, 114, 0.053, { attack: 17, to: 178, decay: 15 }),
      tone(1720, 135, 0.13, {
        wave: "noise",
        q: 0.85,
        to: 3900,
        attack: 24,
        decay: 18,
      }),
    ],
  },
  {
    name: "pop",
    category: "Surfaces",
    description: "A small pocket of air lifting.",
    usedBy: "Menus, popovers and option lists",
    partials: [
      tone(362, 79, 0.115, { attack: 2, to: 792, decay: 5 }),
      tone(1242, 39, 0.05, { attack: 1, to: 1820 }),
    ],
  },
  {
    name: "dismiss",
    category: "Surfaces",
    description: "A quick tuck down.",
    usedBy: "Menus, popovers and option lists",
    partials: [
      tone(514, 68, 0.108, { attack: 2, to: 177, decay: 4 }),
      tone(1030, 32, 0.046, { to: 450 }),
    ],
  },
  {
    name: "open",
    category: "Surfaces",
    description: "A warm fifth blooming into the room.",
    usedBy: "Dialogs, command palettes and Search",
    partials: [
      tone(294, 169, 0.078, { attack: 12, decay: 18 }),
      tone(440, 155, 0.063, { at: 14, attack: 18, decay: 20 }),
      tone(880, 71, 0.028, { at: 19, attack: 15, decay: 9 }),
      tone(1180, 38, 0.05, { attack: 1 }),
      tone(2500, 149, 0.057, {
        wave: "noise",
        attack: 21,
        decay: 18,
        to: 4060,
      }),
    ],
  },
  {
    name: "close",
    category: "Surfaces",
    description: "The upper tone fades into a low cushion.",
    usedBy: "Dialogs, alert dialogs and Search",
    partials: [
      tone(440, 94, 0.061, { attack: 6, decay: 10 }),
      tone(294, 119, 0.082, { at: 15, attack: 9, decay: 14, to: 269 }),
      tone(176, 67, 0.072, { at: 30, attack: 3 }),
      tone(2560, 101, 0.067, { wave: "noise", attack: 12, decay: 18, to: 750 }),
    ],
  },
  {
    name: "alert",
    category: "Surfaces",
    description: "A firm knock with a suspended chord.",
    usedBy: "Alert dialogs",
    partials: [
      tone(246, 162, 0.096, { attack: 3, decay: 14 }),
      tone(523, 144, 0.061, { attack: 8, decay: 13 }),
      tone(1046, 40, 0.058, { attack: 1 }),
      tone(1990, 19, 0.18, { wave: "noise", attack: 0.8 }),
    ],
  },
  {
    name: "slide-in",
    category: "Surfaces",
    description: "A drawer glides up to a soft stop.",
    usedBy: "Sheets and drawers opening",
    partials: [
      tone(224, 153, 0.052, { attack: 24, decay: 23, to: 381 }),
      tone(780, 178, 0.156, {
        wave: "noise",
        attack: 42,
        decay: 25,
        q: 1.4,
        to: 2450,
      }),
      tone(445, 59, 0.113, { at: 110, attack: 1 }),
      tone(1124, 23, 0.061, { at: 110, attack: 0.7 }),
    ],
  },
  {
    name: "slide-out",
    category: "Surfaces",
    description: "The glide settles into a padded catch.",
    usedBy: "Sheets and drawers closing",
    partials: [
      tone(306, 119, 0.05, { attack: 15, decay: 22, to: 119 }),
      tone(1740, 150, 0.146, {
        wave: "noise",
        attack: 26,
        decay: 21,
        q: 1.2,
        to: 440,
      }),
      tone(226, 68, 0.126, { at: 87, attack: 1, to: 182 }),
      tone(597, 31, 0.06, { at: 87, attack: 0.7 }),
    ],
  },
  {
    name: "expand",
    category: "Surfaces",
    description: "Two linked steps unfold upward.",
    usedBy: "Accordions, collapsibles and details",
    partials: [
      tone(330, 46, 0.111, { attack: 1 }),
      tone(494, 59, 0.092, { at: 29, attack: 3, decay: 3 }),
      tone(988, 23, 0.043, { at: 29, attack: 1 }),
    ],
  },
  {
    name: "collapse",
    category: "Surfaces",
    description: "Two steps fold together.",
    usedBy: "Accordions, collapsibles and details",
    partials: [
      tone(494, 38, 0.096, { attack: 1 }),
      tone(330, 52, 0.11, { at: 22, attack: 1.5, decay: 3 }),
      tone(660, 19, 0.045, { at: 22, attack: 1 }),
    ],
  },
  {
    name: "notify",
    category: "Notifications",
    description: "A single clear glass chime.",
    usedBy: "Default and info toasts",
    partials: [
      tone(880, 201, 0.068, { attack: 3, decay: 26 }),
      tone(2212, 101, 0.026, { attack: 1, decay: 9 }),
      tone(889, 183, 0.019, { at: 8, attack: 10, decay: 37 }),
      tone(440, 92, 0.043, { attack: 4, decay: 7 }),
    ],
  },
  {
    name: "success",
    category: "Notifications",
    description: "A rising pair with a bright finish.",
    usedBy: "Success toasts",
    partials: [
      tone(659, 157, 0.067, { attack: 3, decay: 17 }),
      tone(1653, 83, 0.023, { attack: 1, decay: 8 }),
      tone(988, 144, 0.06, { at: 66, attack: 5, decay: 26 }),
      tone(1318, 110, 0.024, { at: 71, attack: 7, decay: 12 }),
    ],
  },
  {
    name: "warning",
    category: "Notifications",
    description: "Two insistent pulses on the same pitch.",
    usedBy: "Warning toasts",
    partials: [
      tone(466, 91, 0.096, {
        wave: "triangle",
        lowpass: 1640,
        attack: 5,
        decay: 11,
      }),
      tone(466, 105, 0.095, {
        wave: "triangle",
        lowpass: 1640,
        at: 93,
        attack: 6,
        decay: 16,
      }),
      tone(699, 94, 0.046, { at: 93, attack: 6, decay: 12 }),
    ],
  },
  {
    name: "error",
    category: "Notifications",
    description: "Two falling tones with a rough lower edge.",
    usedBy: "Error toasts",
    partials: [
      tone(370, 97, 0.113, {
        wave: "triangle",
        lowpass: 1510,
        attack: 3,
        decay: 12,
        to: 307,
      }),
      tone(247, 126, 0.115, {
        wave: "triangle",
        lowpass: 1210,
        at: 82,
        attack: 3,
        decay: 18,
        to: 205,
      }),
      tone(369, 97, 0.042, { at: 82, attack: 5, decay: 9, to: 325 }),
    ],
  },
  {
    name: "notch",
    category: "Movement",
    description: "A fine ratchet step.",
    usedBy: "Sliders",
    partials: [
      tone(1520, 15, 0.059, { attack: 0.4 }),
      tone(860, 20, 0.053, { attack: 0.6 }),
    ],
  },
  {
    name: "grab",
    category: "Movement",
    description: "A taut little upward pull.",
    usedBy: "Resizable handles",
    partials: [
      tone(282, 68, 0.117, {
        wave: "triangle",
        lowpass: 1350,
        attack: 2,
        decay: 5,
        to: 748,
      }),
      tone(1850, 42, 0.164, { wave: "noise", attack: 1, decay: 4, to: 2640 }),
    ],
  },
  {
    name: "drop",
    category: "Movement",
    description: "A cushioned bounce and a tiny rebound.",
    usedBy: "Resizable handles",
    partials: [
      tone(235, 89, 0.138, { attack: 1, to: 159, decay: 6 }),
      tone(606, 35, 0.068, { attack: 0.7, to: 416 }),
      tone(345, 43, 0.072, { at: 53, attack: 1, to: 291 }),
    ],
  },
  {
    name: "deny",
    category: "Feedback",
    description: "One blunt, muted buzz for a rejected action.",
    usedBy: "Explicit rejection with a visible reason",
    partials: [
      tone(164, 92, 0.091, {
        wave: "square",
        lowpass: 780,
        attack: 2,
        decay: 9,
        to: 139,
      }),
      tone(184, 75, 0.056, {
        wave: "triangle",
        lowpass: 950,
        attack: 3,
        decay: 6,
      }),
    ],
  },
]

// Resolve competing feedback for one interaction before playing either layer.
function priority(name: SoundName) {
  switch (name) {
    case "error":
    case "warning":
    case "thud":
    case "deny":
      return 7
    case "copy":
    case "success":
    case "notify":
      return 6
    case "alert":
    case "open":
    case "slide-in":
      return 5
    case "pop":
      return 4
    case "tap":
    case "press":
      return 0
    case "close":
    case "dismiss":
    case "slide-out":
      return 1
    case "tick":
      return 2
    default:
      return 3
  }
}

export function chooseSound(
  current: SoundName | null,
  next: SoundName
): SoundName {
  return current && priority(current) >= priority(next) ? current : next
}

/** The level of the mix under the master volume. */
export const SOUND_MASTER_LEVEL = 0.45

/** The master volume sounds start at, 0 to 1. */
export const DEFAULT_SOUND_VOLUME = 0.72

/** Optional manual pitch steps. Automatic navigation stays at pitch 1. */
export const NOTE_STEPS = [196, 247, 294, 392, 494, 587].map((hz) => hz / 294)

/** The `pitch` for the item at `index` in a row of navigation items. */
export function noteStep(index: number) {
  return NOTE_STEPS[Math.max(0, index) % NOTE_STEPS.length]
}
