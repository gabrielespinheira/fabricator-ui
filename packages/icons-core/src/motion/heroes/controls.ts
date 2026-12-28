/** Controls that change state under a finger: menus, toggles and sliders. */
import { easeIn, easeInOut, easeOut, inOut, out } from "../kit"
import type { RigSpec, TrackSpec } from "../spec"

export const controls: Record<string, RigSpec> = {
  // A hold story: the outer bars spread, then fold into the middle bar,
  // which shrinks away, and turn into an x that pops and stays while
  // triggered.
  menu: {
    parts: {
      top: { take: ["0:0"], origin: [12, 5.5] },
      middle: { take: ["0:1"], origin: [12, 12] },
      bottom: { take: ["0:2"], origin: [12, 18.5] },
      glyph: { whole: true, origin: [12, 12] },
    },
    play: [
      {
        part: "top",
        duration: 0.74,
        times: [0, 0.16, 0.44, 0.72, 0.86, 1],
        ease: [easeOut, inOut, inOut, easeInOut, easeOut],
        values: {
          y: [0, -0.7, 6.5, 6.5, 6.5, 6.5],
          rotate: [0, 0, 0, 51, 43.5, 45],
        },
      },
      {
        part: "bottom",
        duration: 0.74,
        times: [0, 0.16, 0.44, 0.72, 0.86, 1],
        ease: [easeOut, inOut, inOut, easeInOut, easeOut],
        values: {
          y: [0, 0.7, -6.5, -6.5, -6.5, -6.5],
          rotate: [0, 0, 0, -51, -43.5, -45],
        },
      },
      {
        part: "middle",
        duration: 0.5,
        times: [0, 0.24, 0.66, 1],
        ease: [easeOut, easeIn, easeOut],
        values: { scaleX: [1, 1.06, 0.4, 0], opacity: [1, 1, 1, 0] },
      },
      {
        part: "glyph",
        at: 0.44,
        duration: 0.4,
        times: [0, 0.4, 0.7, 1],
        ease: [easeIn, out, easeInOut],
        values: { scale: [1, 0.94, 1.07, 1] },
      },
    ],
    hold: true,
  },

  // The knob slides off to the left, then snaps back on: it stretches while
  // it travels and squashes against each end; the track takes both knocks.
  // Duotone's tint has a hole for the knob, so there the knob stays on.
  "toggle-right": {
    parts: {
      knob: {
        take: ["0"],
        origin: [15.25, 12],
        parent: "track",
        still: ["duotone"],
      },
      track: { take: ["1"], origin: [12, 12] },
    },
    play: [
      {
        part: "knob",
        duration: 0.86,
        times: [0, 0.12, 0.34, 0.42, 0.64, 0.78, 1],
        ease: [easeOut, inOut, easeOut, inOut, easeOut, easeInOut],
        values: { x: [0, 0.45, -6.5, -6.5, 0.55, -0.15, 0] },
      },
      {
        part: "knob",
        duration: 0.86,
        times: [0, 0.12, 0.23, 0.36, 0.46, 0.55, 0.66, 0.8, 1],
        ease: [
          easeOut,
          easeInOut,
          easeOut,
          easeInOut,
          easeInOut,
          easeOut,
          easeInOut,
          easeOut,
        ],
        values: {
          scaleX: [1, 0.9, 1.22, 0.84, 1, 1.22, 0.84, 1.04, 1],
          scaleY: [1, 1.08, 0.86, 1.12, 1, 0.86, 1.12, 0.98, 1],
        },
      },
      {
        part: "track",
        duration: 0.86,
        times: [0, 0.34, 0.42, 0.54, 0.64, 0.74, 0.88, 1],
        ease: [
          easeInOut,
          easeOut,
          easeInOut,
          easeIn,
          easeOut,
          easeInOut,
          easeOut,
        ],
        values: {
          x: [0, 0, -0.5, 0, 0, 0.7, -0.1, 0],
          scaleX: [1, 1, 1.03, 1, 1, 1.05, 0.99, 1],
          scaleY: [1, 1, 0.97, 1, 1, 0.94, 1.01, 1],
        },
      },
    ],
  },

  // Tuning: the knobs slide to new settings in turn, top right, middle left,
  // bottom right, the tracks giving way; then they spring back home.
  "sliders-horizontal": {
    parts: {
      "knob-1": { take: ["1:0"], origin: [10.5, 6.5] },
      "left-1": { take: ["0:0"], origin: [2.125, 6.5] },
      "right-1": { take: ["0:1"], origin: [21.875, 6.5] },
      "knob-2": { take: ["1:1"], origin: [15.5, 12] },
      "left-2": { take: ["0:2"], origin: [2.125, 12] },
      "right-2": { take: ["0:3"], origin: [21.875, 12] },
      "knob-3": { take: ["1:2"], origin: [7.5, 17.5] },
      "left-3": { take: ["0:4"], origin: [2.125, 17.5] },
      "right-3": { take: ["0:5"], origin: [21.875, 17.5] },
    },
    play: (
      [
        [1, [6.75, 9.75], 2.5],
        [2, [11.75, 4.75], -2.3],
        [3, [3.75, 12.75], 1.9],
      ] as const
    ).flatMap(([row, lengths, by], i) =>
      slide(`knob-${row}`, `left-${row}`, `right-${row}`, lengths, "x", {
        at: i * 0.07,
        duration: 0.76,
        times: [0, 0.1, 0.32, 0.46, 0.74, 0.88, 1],
        ease: [easeOut, out, easeInOut, inOut, easeInOut, easeOut],
        by: [0, -0.15, 1.08, 1, -0.1, 0.03, 0].map((share) => share * by),
      })
    ),
  },

  // Mixing: the faders bounce to a beat like levels on a desk, each out of
  // step with the next, and come to rest back on their marks.
  "sliders-vertical": {
    parts: {
      "fader-1": { take: ["6"], origin: [4.03, 14.28] },
      "top-1": { take: ["7"], origin: [4.03, 0.875] },
      "bottom-1": { take: ["8"], origin: [4.03, 23.125] },
      "fader-2": { take: ["0"], origin: [12, 7.44] },
      "top-2": { take: ["2"], origin: [12, 0.875] },
      "bottom-2": { take: ["1"], origin: [12, 23.125] },
      "fader-3": { take: ["3"], origin: [19.97, 16.56] },
      "top-3": { take: ["4"], origin: [19.97, 0.875] },
      "bottom-3": { take: ["5"], origin: [19.97, 23.125] },
    },
    play: (
      [
        [1, [9.72, 9.72], [0, 0.3, -3, 1.5, -1.4, 0.4, 0]],
        [2, [7.44, 12], [0, -0.3, 3, -1.5, 1.6, -0.3, 0]],
        [3, [12, 7.44], [0, 0.25, -2.5, 2, -0.9, 0.25, 0]],
      ] as const
    ).flatMap(([column, lengths, by], i) =>
      slide(
        `fader-${column}`,
        `top-${column}`,
        `bottom-${column}`,
        lengths,
        "y",
        {
          at: i * 0.05,
          duration: 0.8,
          times: [0, 0.08, 0.26, 0.46, 0.66, 0.84, 1],
          ease: [easeOut, out, inOut, inOut, easeInOut, easeOut],
          by,
        }
      )
    ),
  },
}

/**
 * A slider's knob moving `by` along its track while the track's two pieces
 * stretch and shrink to stay against it. Each piece scales from its outer
 * end; `lengths` run from those ends to the edges the knob covers.
 */
function slide(
  knob: string,
  before: string,
  after: string,
  [toKnob, fromKnob]: readonly [number, number],
  axis: "x" | "y",
  {
    by,
    ...timing
  }: Omit<TrackSpec, "part" | "values"> & { by: readonly number[] }
): TrackSpec[] {
  const scale = axis === "x" ? "scaleX" : "scaleY"
  const round = (value: number) => Math.round(value * 1000) / 1000 + 0
  return [
    { ...timing, part: knob, values: { [axis]: by.map(round) } },
    {
      ...timing,
      part: before,
      values: { [scale]: by.map((d) => round(1 + d / toKnob)) },
    },
    {
      ...timing,
      part: after,
      values: { [scale]: by.map((d) => round(1 - d / fromKnob)) },
    },
  ]
}
