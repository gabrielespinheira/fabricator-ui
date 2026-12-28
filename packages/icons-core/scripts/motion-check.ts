/**
 * Compiles animated icons' rigs in every weight and reports what the browser
 * audit would refuse before it runs:
 *   bun run --cwd packages/icons-core motion:check [<name>…]
 *
 * With names it prints each icon's rig, story length and reach past the box;
 * without, every icon, and only the failures. It exits 1 when a rig doesn't
 * compile or a hero reaches more than MAX_REACH units past the box (other
 * rigs soften themselves until they fit).
 */
import {
  compileIconMotion,
  hasOwnAnimation,
  MAX_REACH,
} from "../src/motion/index"
import { loadUiIcons } from "../src/ui-icons"

const names = process.argv.slice(2)
const icons = loadUiIcons()
const byName = new Map(icons.map((icon) => [icon.name, icon]))
const chosen = names.length
  ? names.map((name) => {
      const icon = byName.get(name)
      if (!icon) {
        console.error(`${name}: no such icon`)
        process.exit(1)
      }
      return icon
    })
  : icons

const failures: string[] = []
const sources = new Map<string, number>()
for (const icon of chosen) {
  if (hasOwnAnimation(icon)) {
    if (names.length) console.log(`${icon.name}: its own component`)
    continue
  }
  try {
    const { rig, reach, source } = compileIconMotion(icon, byName)
    sources.set(source, (sources.get(source) ?? 0) + 1)
    const length = Math.max(
      ...rig.play.map((track) => (track.at ?? 0) + track.duration)
    )
    const isOver = reach > MAX_REACH
    if (isOver)
      failures.push(`${icon.name}: reaches ${reach} units past the box`)
    if (names.length)
      console.log(
        `${icon.name}: ${source} rig, ${Math.round(length * 100) / 100} s, reach ${reach}${isOver ? " (over)" : ""}${rig.hold ? ", holds" : ""}`
      )
  } catch (error) {
    failures.push(
      `${icon.name}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

if (!names.length)
  console.log(
    `${chosen.length} icons: ${[...sources].map(([source, count]) => `${count} ${source}`).join(", ")}`
  )
for (const failure of failures) console.error(failure)
if (failures.length) process.exit(1)
