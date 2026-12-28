import { describe, expect, it } from "vitest"

import type { AnimatedElement } from "../runtime/types"
import { splitPath } from "../ui-geometry"
import { loadUiIcons } from "../ui-icons"
import { compileRig, PLAY_LIMITS, RigError } from "./compile"
import { splitFamily } from "./families"
import { heroes, heroGroups } from "./heroes"
import {
  compileIconMotion,
  getRigInput,
  getRigSpec,
  hasOwnAnimation,
  MAX_REACH,
  softenRig,
} from "./index"
import { getPartRig } from "./parts"
import type { RigSpec } from "./spec"

const icons = loadUiIcons()
const byName = new Map(icons.map((icon) => [icon.name, icon]))
const rigged = icons.filter((icon) => !hasOwnAnimation(icon))
const compiled = new Map(
  rigged.flatMap((icon) => {
    try {
      return [[icon.name, compileIconMotion(icon, byName)] as const]
    } catch {
      return []
    }
  })
)
const icon = (name: string) => {
  const found = byName.get(name)
  if (!found) throw new Error(`no icon ${name}`)
  return found
}

/** Every subpath of a drawing with its paint, in absolute commands: the same ink however it's split. */
function ink(
  elements: readonly (readonly [string, Record<string, unknown>, unknown?])[]
) {
  return elements
    .flatMap(([tag, attributes]) => {
      const { d, ...paint } = attributes
      if (tag !== "path" || typeof d !== "string")
        return [`${tag} ${JSON.stringify(attributes)}`]
      return splitPath(d).map(
        ([, sub]) => `${tag} ${JSON.stringify(paint)} ${sub.d}`
      )
    })
    .sort()
}

describe("animated icon rigs", () => {
  it("compile for every icon in all three weights", () => {
    const failed = rigged
      .filter((icon) => !compiled.has(icon.name))
      .map(({ name }) => {
        try {
          compileIconMotion(icon(name), byName)
          return name
        } catch (error) {
          return String(error)
        }
      })
    expect(failed).toEqual([])
    expect(compiled.size).toBeGreaterThan(2300)
  })

  it(`keep ink within ${MAX_REACH} units of the box`, () => {
    const over = [...compiled]
      .filter(([, { reach }]) => reach > MAX_REACH)
      .map(([name, { reach }]) => `${name} ${reach}`)
    expect(over).toEqual([])
  })

  it(`tell a story of ${PLAY_LIMITS.min} to ${PLAY_LIMITS.max} s that moves from the first frame`, () => {
    const wrong = [...compiled].flatMap(([name, { rig }]) => {
      const end = Math.max(
        ...rig.play.map((track) => (track.at ?? 0) + track.duration)
      )
      const start = Math.min(...rig.play.map((track) => track.at ?? 0))
      return end < PLAY_LIMITS.min || end > PLAY_LIMITS.max || start > 0
        ? [`${name}: ${start}–${end} s`]
        : []
    })
    expect(wrong).toEqual([])
  })

  it("split each weight without losing or changing ink", () => {
    const changed: string[] = []
    for (const [name, { drawings }] of compiled) {
      if (!drawings) continue
      const { weights } = getRigInput(icon(name))
      for (const weight of ["outline", "fill", "duotone"] as const)
        for (const layer of ["node", "secondary", "cutout"] as const) {
          const before = ink(weights[weight][layer] ?? [])
          const after = ink(drawings[weight][layer] ?? [])
          if (JSON.stringify(before) !== JSON.stringify(after))
            changed.push(`${name} ${weight} ${layer}`)
        }
    }
    expect(changed).toEqual([])
  })
})

describe("hero rigs", () => {
  it("name real icons, each in one group", () => {
    const names = Object.values(heroGroups).flatMap((group) =>
      Object.keys(group)
    )
    expect(names.filter((name) => !byName.has(name))).toEqual([])
    expect(
      names.filter((name, index) => names.indexOf(name) !== index)
    ).toEqual([])
    expect(Object.keys(heroes).sort()).toEqual([...names].sort())
  })

  it("are what their icons play", () => {
    for (const name of Object.keys(heroes))
      expect(compiled.get(name)?.source, name).toBe("hero")
  })
})

describe("composed rigs", () => {
  it.each([
    ["square-check", "frame", "check"],
    ["circle-arrow-right", "frame", "arrow-right"],
    ["shield-x", "frame", "x"],
    ["bell-plus", "state", "plus"],
    ["folder-check", "state", "check"],
    ["calendar-check", "state", "check"],
    ["camera-off", "off", "slash"],
  ])("split %s into a %s and its %s", (name, kind, mark) => {
    const split = splitFamily(icon(name), byName)
    expect(split?.kind).toBe(kind)
    expect(split?.markName).toBe(mark)
    expect(compiled.get(name)?.source).toBe("family")
  })

  it.each([
    ["list-checks", "row-0"],
    ["chart-column", "bar-0"],
    ["chart-bar", "bar-0"],
    ["clock-3", "hands"],
    ["sun-dim", "rays"],
    ["wifi-high", "arc-0"],
    ["cloud-snow", "fall"],
  ])("find the parts of %s", (name, part) => {
    const { spec, source } = getRigSpec(icon(name), byName)
    if (source === "hero") return
    expect(source).toBe("parts")
    expect(Object.keys(spec.parts)).toContain(part)
  })

  it.each(["hash", "baseline", "a-large-small", "ligature"])(
    "keep the crossbars of %s on their glyphs, not sliding as rows",
    (name) => {
      const parts = Object.keys(getPartRig(icon(name))?.parts ?? {})
      expect(parts.filter((part) => part.startsWith("row-"))).toEqual([])
    }
  )

  it.each(["mic-off", "repeat-off"])(
    "move Duotone's tint along the slash of %s with the slash",
    (name) => {
      const isSlash = ([, { d }]: AnimatedElement) =>
        /^M1\.75 1\.75/.test(d ?? "")
      const { node, secondary } = compiled.get(name)!.drawings!.duotone
      const slash = node?.find(isSlash)?.[2]
      expect(slash).toBeDefined()
      expect(secondary?.find(isSlash)?.[2]).toBe(slash)
    }
  )

  it("turns a cog whole: its teeth grow out of its rim", () => {
    expect(getRigSpec(icon("cog"), byName).source).toBe("archetype")
  })
})

describe("softenRig", () => {
  const spec: RigSpec = {
    parts: { a: { take: ["0"] }, b: { take: ["1"] } },
    play: [
      {
        part: "a",
        duration: 0.6,
        values: { y: [0, -4, 0], scale: [1, 1.4, 1] },
      },
      { part: "b", duration: 0.6, values: { rotate: [0, 90] } },
    ],
    reset: { b: { rotate: 0 } },
  }

  it("moves every value toward rest and keeps a turn's angle", () => {
    const soft = softenRig(spec, 0.5)
    expect(soft.play[0]!.values).toEqual({ y: [0, -2, 0], scale: [1, 1.2, 1] })
    expect(soft.play[1]!.values.rotate).toEqual([0, 90])
  })
})

describe("compileRig", () => {
  const input = getRigInput(icon("x"))
  const base: RigSpec = {
    parts: { stroke: { take: ["0"], origin: "center" } },
    play: [{ part: "stroke", duration: 0.6, values: { rotate: [0, 20, 0] } }],
  }
  const refuse = (spec: RigSpec, message: RegExp) =>
    expect(() => compileRig(input, spec)).toThrow(message)

  it("compiles a plain rig", () => {
    expect(compileRig(input, base).rig.play).toHaveLength(1)
    expect(() => compileRig(input, base)).not.toThrow(RigError)
  })

  it("hands a still part's shapes to its parent in the weights it names", () => {
    const { drawings } = compileRig(getRigInput(icon("toggle-right")), {
      parts: {
        knob: { take: ["0"], parent: "track", still: ["duotone"] },
        track: { take: ["1"] },
      },
      play: [{ part: "knob", duration: 0.6, values: { x: [0, -6, 0] } }],
    })
    const partsOf = (weight: "outline" | "duotone") =>
      drawings?.[weight].node?.map(([, , part]) => part)
    expect(partsOf("outline")).toEqual([0, 1])
    expect(partsOf("duotone")).toEqual([1, 1])
  })

  it("refuses rigs that leave the rest drawing", () => {
    refuse(
      {
        ...base,
        play: [{ part: "stroke", duration: 0.6, values: { rotate: [0, 20] } }],
      },
      /ends at 20, not 0/
    )
    refuse(
      {
        ...base,
        play: [{ part: "stroke", duration: 0.6, values: { rotate: [5, 0] } }],
      },
      /starts at 5, not 0/
    )
    refuse(
      { ...base, reset: { stroke: { rotate: 90 } } },
      /resets rotate to 90, not rest/
    )
    refuse(
      { ...base, hold: true, reset: { stroke: { rotate: 0 } } },
      /hold story/
    )
  })

  it("refuses parts and tracks it can't play", () => {
    refuse({ ...base, parts: { stroke: { take: ["9"] } } }, /doesn't have/)
    refuse(
      { ...base, play: [{ ...base.play[0]!, part: "lid" }] },
      /isn't a part/
    )
    refuse(
      {
        ...base,
        play: [{ part: "stroke", duration: 0.6, values: { width: [0, 1, 0] } }],
      },
      /animates width/
    )
    refuse(
      { ...base, play: [{ ...base.play[0]!, times: [0, 0.6, 0.4] }] },
      /times must/
    )
    refuse(
      { ...base, play: [{ ...base.play[0]!, ease: ["easeIn"] }] },
      /one ease per segment/
    )
  })

  it(`refuses stories shorter than ${PLAY_LIMITS.min} s or longer than ${PLAY_LIMITS.max} s`, () => {
    refuse({ ...base, play: [{ ...base.play[0]!, duration: 0.3 }] }, /outside/)
    refuse(
      { ...base, play: [{ ...base.play[0]!, at: 0.5, duration: 0.6 }] },
      /outside/
    )
  })

  it("refuses effects that show at rest", () => {
    refuse(
      {
        ...base,
        effects: [
          { part: "glint", shape: ["circle", { cx: "12", cy: "12", r: "2" }] },
        ],
        play: [
          ...base.play,
          { part: "glint", duration: 0.6, values: { opacity: [1, 0, 1] } },
        ],
      },
      /start and end hidden/
    )
  })
})
