/**
 * bun run --cwd packages/icons-core emoji
 *
 * Writes .tmp-sheet/emoji.html, one page with every emoji to review the set:
 * search, resize, switch theme, and open one to see it from 14 to 160px.
 */
import path from "node:path"

import { type Emoji, loadEmojis, renderEmojiSvg } from "../src/emoji"
import { writeGeneratedFile } from "../src/output"
import { PACKAGE_ROOT } from "../src/paths"

const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")

const emojis = loadEmojis()
const groups = new Map<string, Emoji[]>()
for (const emoji of emojis)
  groups.set(emoji.group, [...(groups.get(emoji.group) ?? []), emoji])
const id = (group: string) => group.toLowerCase().replace(/[^a-z]+/g, "-")
const sections = [...groups].map(
  ([group, items]) => `<section id="${id(group)}">
<h2>${escape(group)} <span>${items.length}</span></h2>
<div class="grid">${items
    .map(
      ({ emoji, name, title, subgroup, source }) =>
        `<button type="button" title="${escape(title)}" aria-label="${escape(title)}" data-emoji="${emoji}" data-name="${name}" data-search="${escape(`${title} ${subgroup} ${emoji}`.toLowerCase())}">${renderEmojiSvg(source)}</button>`
    )
    .join("")}</div>
</section>`
)

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Fabricator Emoji</title>
<style>
:root { color-scheme: light; --size: 40px; --page: #fff; --text: #171717; --muted: #616161; --line: #e6e6e6; --hover: #f2f2f2 }
:root[data-theme="dark"] { color-scheme: dark; --page: #161616; --text: #f5f5f5; --muted: #a3a3a3; --line: #2e2e2e; --hover: #262626 }
* { box-sizing: border-box }
body { margin: 0; background: var(--page); color: var(--text); font: 14px/1.5 system-ui, sans-serif }
header { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; padding: 12px 24px; background: var(--page); border-bottom: 1px solid var(--line) }
h1 { margin: 0; font-size: 16px }
header input[type="search"] { flex: 1 1 200px; min-width: 0; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; background: none; color: inherit; font: inherit }
header label { display: flex; gap: 8px; align-items: center; color: var(--muted) }
header output { width: 5ch; font-variant-numeric: tabular-nums }
header > button { height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; background: none; color: inherit; font: inherit }
nav { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 16px 24px 0 }
nav a { color: var(--muted) }
section { padding: 8px 24px 16px; scroll-margin-top: 72px }
h2 { margin: 16px 0 8px; font-size: 14px }
h2 span { color: var(--muted); font-weight: 400 }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(var(--size) + 16px), 1fr)); gap: 4px }
.grid button { display: grid; place-items: center; padding: 8px 0; border: 0; border-radius: 10px; background: none; cursor: pointer }
.grid button:hover { background: var(--hover) }
.grid svg { width: var(--size); height: var(--size) }
[hidden] { display: none !important }
dialog { width: min(560px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--line); border-radius: 20px; background: var(--page); color: var(--text) }
dialog::backdrop { background: rgb(0 0 0 / .4) }
dialog h3 { margin: 16px 0 0; font-size: 18px }
dialog p { white-space: pre; margin: 0; color: var(--muted) }
.sizes { display: flex; flex-wrap: wrap; gap: 10px; align-items: end }
#empty { padding: 48px 24px; color: var(--muted) }
</style>
</head>
<body>
<header>
<h1>Fabricator Emoji</h1>
<input type="search" id="search" placeholder="Search ${emojis.length.toLocaleString("en")} emoji" aria-label="Search emoji">
<label>Size <input type="range" id="size" min="14" max="128" value="40"> <output id="value">40px</output></label>
<button type="button" id="theme">Dark</button>
</header>
<nav aria-label="Groups">${[...groups.keys()].map((group) => `<a href="#${id(group)}">${escape(group)}</a>`).join("")}</nav>
<main>${sections.join("\n")}<p id="empty" hidden>No emoji match that search.</p></main>
<dialog id="detail" closedby="any" aria-labelledby="title"><div class="sizes"></div><h3 id="title"></h3><p></p></dialog>
<script>
const root = document.documentElement
const $ = (id) => document.getElementById(id)
const setTheme = (dark) => { root.dataset.theme = dark ? "dark" : "light"; $("theme").textContent = dark ? "Light" : "Dark" }
setTheme(location.search.includes("dark") || matchMedia("(prefers-color-scheme: dark)").matches)
$("theme").onclick = () => setTheme(root.dataset.theme !== "dark")
$("size").oninput = (event) => { root.style.setProperty("--size", event.target.value + "px"); $("value").textContent = event.target.value + "px" }
$("search").oninput = (event) => {
  const words = event.target.value.toLowerCase().split(/\\s+/).filter(Boolean)
  let found = 0
  for (const section of document.querySelectorAll("section")) {
    let shown = 0
    for (const button of section.querySelectorAll("button")) {
      button.hidden = !words.every((word) => button.dataset.search.includes(word))
      if (!button.hidden) shown++
    }
    section.hidden = !shown
    section.querySelector("h2 span").textContent = shown
    found += shown
  }
  $("empty").hidden = found > 0
}
document.querySelector("main").onclick = (event) => {
  const button = event.target.closest("button")
  if (!button) return
  document.querySelector(".sizes").innerHTML = [160, 96, 48, 32, 24, 20, 18, 16, 14].map((size) => button.innerHTML.replace('width="24" height="24"', 'width="' + size + '" height="' + size + '"')).join("")
  $("title").textContent = button.title
  document.querySelector("dialog p").textContent = button.dataset.emoji + "  " + button.dataset.name + ".svg"
  $("detail").showModal()
}
</script>
</body>
</html>
`

const file = path.join(PACKAGE_ROOT, ".tmp-sheet", "emoji.html")
writeGeneratedFile(file, html)
console.log(`${emojis.length} emoji → ${path.relative(process.cwd(), file)}`)
