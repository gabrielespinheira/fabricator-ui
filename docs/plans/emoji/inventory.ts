// Run from the repository root with Bun. See README.md for scope and data notices.
import { strict as assert } from "node:assert"
import { createHash } from "node:crypto"
import { mkdir, readdir, writeFile } from "node:fs/promises"

import { loadUiIcons } from "../../../packages/icons-core/src/ui-icons"

const versions = [
  [
    "17.0.0",
    "1d8a944f88d7952f7ef7c5167fef3c67995bcae24543949710231b03a201acda",
  ],
  [
    "18.0.0",
    "8f3735cda1f92a779d78af67cf86066bb1f07143dc22f2ac29394d9bc57ab21a",
  ],
] as const

async function load(version: string, digest: string) {
  const url = `https://www.unicode.org/Public/${version}/emoji/emoji-test.txt`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  const data = await response.text()
  assert.equal(createHash("sha256").update(data).digest("hex"), digest, url)
  const entries = new Map<string, string[]>()
  let group = ""
  let subgroup = ""
  for (const line of data.split("\n")) {
    if (line.startsWith("# group: ")) group = line.slice(9)
    if (line.startsWith("# subgroup: ")) subgroup = line.slice(12)
    const match = /^([0-9A-F ]+); fully-qualified\s+# (\S+) E[\d.]+ (.+)$/.exec(
      line
    )
    if (!match) continue
    const [, hex, text, name] = match
    if (/[\u{1F3FB}-\u{1F3FF}]/u.test(text)) continue
    const key = hex.trim().split(/ +/).join("-")
    assert.equal(
      String.fromCodePoint(...key.split("-").map((n) => parseInt(n, 16))),
      text
    )
    assert(!entries.has(key))
    entries.set(key, [text, name, group, subgroup])
  }
  return entries
}

const [base, latest] = await Promise.all(
  versions.map(([version, sha]) => load(version, sha))
)
assert.equal(base.size, 1914)
assert.equal(latest.size, 1923)
for (const key of base.keys()) assert(latest.has(key))
const names = new Set(loadUiIcons().map((icon) => icon.name))
// Preserve the full tag sequence. The black flag alone has a different meaning.
const england = String.fromCodePoint(
  0x1f3f4,
  0xe0067,
  0xe0062,
  0xe0065,
  0xe006e,
  0xe0067,
  0xe007f
)
const pilot = new Map<string, [string, string]>([
  ["😀", ["grinning-face.svg", "face-grinning"]],
  ["😂", ["tears-of-joy.svg", "face-grinning"]],
  ["😍", ["heart-eyes.svg", "face-grinning"]],
  ["🥹", ["holding-back-tears.svg", "face-grinning"]],
  ["😮", ["open-mouth.svg", "face-grinning"]],
  ["😭", ["loudly-crying.svg", "face-grinning"]],
  ["👀", ["eyes.svg", ""]],
  ["❤️", ["red-heart.svg", "heart"]],
  ["💔", ["broken-heart.svg", "heart-crack"]],
  ["❤️‍🔥", ["heart-on-fire.svg", "heart"]],
  ["🤖", ["robot.svg", "bot"]],
  ["🔥", ["fire.svg", "flame"]],
  ["👍", ["thumbs-up.svg", "thumbs-up"]],
  ["👏", ["clapping-hands.svg", ""]],
  ["🙏", ["folded-hands.svg", ""]],
  ["🫶", ["heart-hands.svg", ""]],
  ["🎉", ["party-popper.svg", "party-popper"]],
  ["🚀", ["rocket.svg", "rocket"]],
  ["🐈", ["cat.svg", "cat"]],
  ["🍕", ["pizza.svg", "pizza"]],
  ["🧑‍💻", ["technologist.svg", ""]],
  ["1️⃣", ["keycap-1.svg", ""]],
  ["🇵🇹", ["portugal.svg", ""]],
  [england, ["england.svg", ""]],
])
assert.deepEqual(
  (await readdir(new URL("./pilot/", import.meta.url)))
    .filter((f) => f.endsWith(".svg"))
    .sort(),
  [...pilot.values()].map(([file]) => file).sort()
)
assert.equal(pilot.size, 24)
const rows = [
  [
    "Scope",
    "Sequence",
    "Emoji",
    "Name",
    "Group",
    "Subgroup",
    "Stage",
    "Pilot SVG",
    "Fabricator reference",
    "Match",
  ],
]
for (const [key, [text, name, group, subgroup]] of latest) {
  const [file, study] = pilot.get(text) ?? ["", ""]
  const slug = name.replaceAll(" ", "-")
  const reference = study || (names.has(slug) ? slug : "")
  const baseline = base.has(key)
  if (study) assert(names.has(study))
  const stage = pilot.delete(text) ? "Pilot" : "Unstarted"
  if (stage !== "Unstarted") assert(baseline)
  rows.push([
    baseline ? "Emoji 17" : "Emoji 18 additions",
    "U+" + key.replaceAll("-", " U+"),
    text,
    name,
    group,
    subgroup,
    stage,
    file,
    reference,
    study ? "Drawing reference" : reference ? "Name only" : "",
  ])
}
assert.equal(pilot.size, 0)
const csv = rows
  .map((row) =>
    row.map((field) => '"' + field.replaceAll('"', '""') + '"').join(",")
  )
  .join("\r\n")
await mkdir("tmp/emoji", { recursive: true })
await writeFile("tmp/emoji/coverage.csv", "\uFEFF" + csv + "\r\n")
