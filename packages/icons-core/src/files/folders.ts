/** What each named folder holds, drawn heavier than at full size. */
import { cube, disc, files, gear, marks, square } from "./drawings"
import {
  type FileDrawing,
  namedFolder,
  page,
  plainFolder,
  plainOpenFolder,
} from "./frames"
import { text } from "./letters"
import type { FileHue } from "./palette"
import { dot, fill, join, line, type Shape, silhouette, ui } from "./shape"

/** Marks shrink to about half, so their lines start almost twice as thick. */
const HEAVY = 3

const pages = join(page.front, page.back)

const named: Record<string, [FileHue, Shape]> = {
  admin: ["red", ui("shield-user", 2.4)],
  animation: [
    "magenta",
    join(
      fill("M8.6 4.4L16 12L8.6 19.6L1.2 12Z").soften(1.4, 0),
      line("M13.6 4.8L20.6 12L13.6 19.2", HEAVY)
    ),
  ],
  assets: [
    "yellow",
    join(
      fill("M9 1.6L17 14.4H1Z").soften(1.4, 0),
      dot(17, 16.4, 6).cut(fill("M9 1.6L17 14.4H1Z").grow(2.2))
    ),
  ],
  audio: ["red", marks.audio],
  auth: ["teal", ui("shield-keyhole", 2.6)],
  benchmark: ["orange", ui("gauge", HEAVY)],
  bin: ["purple", text("01", [1, 3, 22, 18], 4.2)],
  builder: [
    "red",
    square.cut(
      line(
        "M1 8.7H23M1 15.3H23M12 1V8M7.6 9V15M16.4 9V15M12 16V23",
        2.4,
        "BUTT"
      )
    ),
  ],
  camera: ["gray", ui("camera", 2.6)],
  changesets: ["teal", ui("butterfly", 2.4)],
  client: ["blue", ui("monitor", 2.4)],
  commands: [
    "blue",
    line(
      "M8.6 8.6H15.4V15.4H8.6ZM8.6 8.6H5.4A3.2 3.2 0 1 1 8.6 5.4ZM15.4 8.6V5.4A3.2 3.2 0 1 1 18.6 8.6ZM15.4 15.4H18.6A3.2 3.2 0 1 1 15.4 18.6ZM8.6 15.4V18.6A3.2 3.2 0 1 1 5.4 15.4Z",
      2.4
    ),
  ],
  component: ["seafoam", ui("component", 2.4)],
  config: ["gray", gear],
  connection: ["teal", ui("link", HEAVY)],
  constant: ["gray", ui("pi", HEAVY)],
  content: ["teal", ui("archive", 2.4)],
  context: ["teal", join(dot(12, 6, 5), dot(6, 17.4, 5), dot(18, 17.4, 5))],
  coverage: ["seafoam", ui("shield-check", 2.8)],
  database: ["orange", ui("database", 2.4)],
  dist: ["purple", ui("rocket", 2.4)],
  docs: ["blue", pages.cut(line("M7.4 13.8H16.6M7.4 18H13", 2.4))],
  effects: ["yellow", ui("sparkles", 2.6)],
  error: ["red", ui("circle-x", 2.8)],
  event: ["yellow", marks.bolt],
  fonts: ["orange", text("A", [2, 2, 20, 20], 4)],
  function: ["purple", text("fx", [1, 2, 22, 19], 3.4)],
  github: ["gray", silhouette("github").soften(0.1)],
  hooks: ["purple", ui("fishing-hook", HEAVY)],
  image: ["teal", ui("image", 2.6)],
  input: ["gray", ui("keyboard", 2.2)],
  javascript: ["yellow", square.cut(text("JS", [4.4, 7.2, 15.2, 11.4], 2.6))],
  json: ["seafoam", ui("braces", 3.4)],
  layout: ["blue", square.cut(line("M1 9H23M9.4 9V23", 2.4, "BUTT"))],
  lib: ["seafoam", ui("library", 3.2)],
  luau: ["teal", marks.luau],
  lune: ["purple", ui("moon")],
  marketing: ["seafoam", ui("megaphone", 2.4)],
  middleware: ["purple", ui("layers", 2.8)],
  model: ["red", cube],
  module: ["gray", ui("puzzle")],
  node: ["green", files["file-node"]!.front],
  nuxt: ["seafoam", silhouette("nuxt").grow(0.4)],
  package: ["yellow", ui("package", 2.6)],
  page: ["teal", pages],
  provider: ["yellow", ui("radio", HEAVY)],
  roblox: ["gray", marks.roblox],
  routes: ["seafoam", ui("map-pin", 2.4)],
  script: ["purple", ui("square-terminal", 2.8)],
  server: ["seafoam", ui("server", 2.6)],
  service: ["gray", ui("concierge-bell", 2.6)],
  source: ["seafoam", ui("code", HEAVY)],
  storybook: ["magenta", marks.storybook],
  styles: ["teal", ui("palette")],
  svg: ["orange", marks.pen],
  temp: ["gray", ui("clock", 2.6)],
  template: ["blue", ui("layout-dashboard", 2.6)],
  test: [
    "seafoam",
    join(files["file-test-teal"]!.back!, files["file-test-teal"]!.front),
  ],
  types: ["blue", ui("tag", 2.6)],
  typescript: ["blue", square.cut(text("TS", [3.8, 7.2, 16.4, 11.4], 2.6))],
  util: ["gray", ui("wrench")],
  video: ["purple", ui("play")],
  vscode: ["blue", marks.vscode],
  web: [
    "teal",
    disc.cut(
      line("M1 12H23", 2, "BUTT"),
      line("M12 1C6 7 6 17 12 23C18 17 18 7 12 1Z", 2)
    ),
  ],
  yarn: ["blue", marks.yarn],
}

export const folders: Record<string, FileDrawing> = {
  "default-folder": plainFolder,
  "default-folder-open": plainOpenFolder,
  ...Object.fromEntries(
    Object.entries(named).flatMap(([name, [hue, mark]]) => [
      [`folder-${name}`, namedFolder(hue, mark, false)],
      [`folder-${name}-open`, namedFolder(hue, mark, true)],
    ])
  ),
}
