/**
 * Lists the outline units of icons, the shapes a hero rig takes by number,
 * and the rig each icon plays now:
 *   bun run --cwd packages/icons-core motion:parts <name> [<name>…]
 */
import { getUnits } from "../src/motion/compile"
import { getRigSpec, hasOwnAnimation } from "../src/motion/index"
import { takeOf } from "../src/motion/shapes"
import { loadUiIcons } from "../src/ui-icons"

const names = process.argv.slice(2)
if (names.length === 0) {
  console.error(
    "Usage: bun run --cwd packages/icons-core motion:parts <name> [<name>…]"
  )
  process.exit(1)
}

const icons = loadUiIcons()
const byName = new Map(icons.map((icon) => [icon.name, icon]))
const fixed = (value: number) => String(Math.round(value * 100) / 100)

for (const name of names) {
  const icon = byName.get(name)
  if (!icon) {
    console.log(`${name}: no such icon`)
    continue
  }
  let rig = "its own component"
  if (!hasOwnAnimation(icon)) {
    const { spec, source } = getRigSpec(icon, byName)
    rig = `${source} rig, parts ${Object.keys(spec.parts).join(", ")}`
  }
  console.log(`${name} (motion ${icon.motion}): ${rig}`)
  for (const unit of getUnits(icon.node, "node", "outline")) {
    const { minX, minY, maxX, maxY } = unit.bounds
    const [tag, attributes] = unit.shape
    const shape = tag === "path" ? attributes.d : JSON.stringify(attributes)
    console.log(
      `  ${takeOf(unit).padEnd(5)} [${fixed(minX)}, ${fixed(minY)} → ${fixed(maxX)}, ${fixed(maxY)}]  ${tag} ${String(shape).slice(0, 72)}`
    )
  }
}
