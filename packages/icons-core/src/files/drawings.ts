/** Every file drawing. Folders take their marks from here and `folders.ts`. */
import { type FileDrawing, page, withBadge } from "./frames"
import { text } from "./letters"
import type { FileHue } from "./palette"
import {
  dot,
  fill,
  join,
  line,
  type Shape,
  silhouette,
  tile,
  ui,
} from "./shape"

export const square = tile(2, 2, 20, 20)
export const disc = dot(12, 12, 10.5)
/** Cut lines stay a pixel wide at 16px. */
const CUT = 2

function draw(hue: FileHue, front: Shape, back?: Shape): FileDrawing {
  return { hue, front, ...(back && { back }) }
}

function polygon(points: string) {
  return fill(`M${points}Z`)
}

function hexagon(r = 11, round = 2.4) {
  const [x, y] = [r * Math.cos(Math.PI / 6), r / 2]
  return polygon(
    `12 ${12 - r}L${12 + x} ${12 - y}V${12 + y}L12 ${12 + r}L${12 - x} ${12 + y}V${12 - y}`
  ).soften(round, 0)
}

function pick(shapes: Shape[], ...indexes: number[]) {
  const [first, ...rest] = indexes.map((index) => {
    const shape = shapes.at(index)
    if (!shape) throw new Error(`The silhouette has no part ${index}`)
    return shape
  })
  return join(first!, ...rest)
}

export const gear = ui("settings")
const lock = ui("lock", 2.4)
const tag = ui("tag", 2.6)
export const cube = hexagon(11, 1.6).cut(
  line("M12 12.4V24M12 12.4L1 6M12 12.4L23 6", 2.4)
)

const cat = silhouette("yarn").parts()[1]!

// Marks more than one icon uses.
export const marks = {
  audio: join(
    line("M8.6 17.6V6.2L19.6 3.9V15.6", 2.6),
    fill("M8.6 6.2L19.6 3.9V8L8.6 10.3Z"),
    dot(5.9, 17.8, 3.6, 3.2),
    dot(16.9, 15.8, 3.6, 3.2)
  ),
  image: ui("image", CUT),
  database: ui("database", CUT),
  bolt: ui("zap"),
  json: ui("braces", 2.6),
  shell: square.cut(line("M7 8.2L10.8 12L7 15.8M13 15.9H17", 2.1)),
  typescript: square.cut(text("TS", [4.6, 8.2, 14.8, 10.2], 2.1)),
  javascript: square.cut(text("JS", [5.2, 8.2, 13.6, 10.2], 2.1)),
  node: hexagon().cut(text("JS", [6.8, 7.4, 10.4, 9.2], 1.9)),
  luau: silhouetteOfLuau(),
  roblox: silhouette("roblox").soften(1, 0.2),
  storybook: fill("M3 4.6L18.8 1.4L21 1.6V22.4L4 21.6Z")
    .soften(1.5, 0)
    .cut(silhouette("storybook").parts()[1]!, line("M17 0V5.4", 2, "BUTT")),
  nuxt: silhouette("nuxt").grow(0.15),
  vscode: join(
    line("M3.4 8.3L17.4 19.6M3.4 15.7L17.4 4.4", 3.4),
    fill(
      "M16.2 2.2C16.6 1.8 17.2 1.7 17.8 2L21.5 3.8C22.1 4.1 22.5 4.7 22.5 5.4V18.6C22.5 19.3 22.1 19.9 21.5 20.2L17.8 22C17.2 22.3 16.6 22.2 16.2 21.8Z"
    )
  ),
  // The cat sits in its ball, as in the logo.
  yarn: disc.cut(cat.fit([5, 3.8, 14.6, 15.6])),
  git: silhouette("git").soften(0.8, 0.1),
  pen: silhouette("svg").soften(0.1),
}

function silhouetteOfLuau() {
  return tile(3, 3, 18, 18, 3)
    .cut(tile(13.4, 5.4, 5.2, 5.2, 1))
    .turn(15)
}

const flask = {
  // The glass stands behind what it holds.
  back: fill(
    "M7.6 1.7H16.4A1.15 1.15 0 0 1 16.4 4H15.7V9.2L18.1 12.6H5.9L8.3 9.2V4H7.6A1.15 1.15 0 0 1 7.6 1.7Z"
  ),
  front: fill(
    "M4.9 14.2H19.1L21.3 17.7C22.7 20 21.3 22.4 18.7 22.4H5.3C2.7 22.4 1.3 20 2.7 17.7Z"
  ).cut(dot(9, 18.4, 1.25), dot(14.4, 17.6, 1.25)),
}

const astro = silhouette("astro").parts()
const nix = silhouette("nixos").parts()
const python = silhouette("python").parts()
const terraform = silhouette("terraform")
  .parts()
  .map((part) => part.soften(0.7, 0))
const julia = silhouette("julia").parts()
const godot = silhouette("godotengine").soften(0.25, 0.15)
const sass = silhouette("sass").parts()[0]!.cut(silhouette("sass"))
const serifF = silhouette("fortran").parts()[1]!.scale(0.84)
const go = square.cut(text("GO", [4.4, 7, 15.2, 10], 2.1))

const astroMark = draw("purple", astro[0]!, pick(astro, 1, 2, 3))
const bun = draw(
  "yellow",
  fill(
    "M12 3.4C18.2 3.4 23 7.6 23 13C23 18 18.2 21.4 12 21.4C5.8 21.4 1 18 1 13C1 7.6 5.8 3.4 12 3.4Z"
  ).cut(
    dot(7, 13, 1.7),
    dot(17, 13, 1.7),
    fill(
      "M9.4 15.4H14.6C14.6 17.3 13.5 18.4 12 18.4C10.5 18.4 9.4 17.3 9.4 15.4Z"
    )
  )
)
const dogHead = draw(
  "orange",
  fill(
    "M12 3C15.2 3 17 4.6 17.4 7.6L17.8 12.2C19 13.2 19.4 14.4 19.4 15.8C19.4 19.6 16.4 22 12 22C7.6 22 4.6 19.6 4.6 15.8C4.6 14.4 5 13.2 6.2 12.2L6.6 7.6C7 4.6 8.8 3 12 3Z"
  ).cut(
    dot(9.4, 10.4, 1.2),
    dot(14.6, 10.4, 1.2),
    fill(
      "M9.6 13.8H14.4C15 15.6 13.6 16.8 13 17V19H11V17C10.4 16.8 9 15.6 9.6 13.8Z"
    ).soften(0.3, 0)
  ),
  join(
    fill(
      "M6.4 2.6C4.2 2 2.4 3.6 1.6 6.6C0.8 9.6 0.8 12 2 12.8C3 13.4 4 12.4 4.5 10.8L5.2 6.4C5.4 4.8 5.8 3.6 6.4 2.6Z"
    ),
    fill(
      "M17.6 2.6C19.8 2 21.6 3.6 22.4 6.6C23.2 9.6 23.2 12 22 12.8C21 13.4 20 12.4 19.5 10.8L18.8 6.4C18.6 4.8 18.2 3.6 17.6 2.6Z"
    )
  )
)
const lua = draw(
  "blue",
  join(dot(10.4, 13.6, 9.2).cut(dot(13.7, 10.3, 2.9)), dot(20.4, 3.6, 2.9))
)
const luau = draw("teal", marks.luau)
const roblox = draw("gray", marks.roblox)
const npm = draw(
  "red",
  square.cut(fill("M6 6H18V18H15.2V9H12.2V18H6Z").soften(0.4, 0.1))
)
const packageBox = draw("yellow", ui("package", CUT))
const rust = draw(
  "orange",
  join(
    dot(12, 12, 9.6).cut(dot(12, 12, 7)),
    ...Array.from({ length: 12 }, (_, i) =>
      line("M12 2.6V1.6", 2.2).turn(i * 30)
    ),
    line(
      "M8.8 16.4V7.8H13C14.9 7.8 15.8 8.7 15.8 10.1C15.8 11.5 14.9 12.4 13 12.4H8.8M12.6 12.4L15.8 16.4",
      2.1
    )
  )
)
const typescript = draw("blue", marks.typescript)
const javascript = draw("yellow", marks.javascript)
const yarn = draw("blue", marks.yarn)
const hammer = draw(
  "orange",
  fill(
    "M7.4 5.4C9.6 2.9 13 1.6 16.6 2.2C17.5 2.4 17.7 3.3 17 3.8C15.6 4.7 15.3 5.7 16 6.6L17.2 7.8L21.6 7.6C22.6 7.6 23 8.4 22.4 9.1L19.2 12.4C18.6 13 17.8 13 17.2 12.4L11.8 7C11.3 6.6 10.6 6.6 9.9 6.9L8.4 7.4C7.2 7.7 6.6 6.4 7.4 5.4Z"
  ).soften(0.3),
  line("M12.2 10.6L3.8 19.6", 4).cut(line("M9 4L18 13", 2))
)

const chip = {
  front: fill(
    "M9 4.25H15C18.2 4.25 19.75 5.8 19.75 9V15C19.75 18.2 18.2 19.75 15 19.75H9C5.8 19.75 4.25 18.2 4.25 15V9C4.25 5.8 5.8 4.25 9 4.25Z"
  ),
  back: line(
    [8.6, 15.4].map((p) => `M${p} 2.35V21.65M2.35 ${p}H21.65`).join(""),
    2.2
  ),
}

export const files: Record<string, FileDrawing> = {
  "default-file": { hue: "gray", ...page },
  // Columns of opcodes and operands on a chip.
  "file-assembly": draw(
    "seafoam",
    chip.front.cut(
      line(
        "M8.4 8H9.2M12.6 8H15.3M8.4 12H9.2M12.6 12H13.6M8.4 16H9.2M12.6 16H15.3",
        1.8
      )
    ),
    chip.back.cut(chip.front)
  ),
  "file-astro": astroMark,
  "file-astro-config": withBadge(astroMark, gear),
  "file-audio": draw("red", marks.audio),
  "file-binary": draw("gray", square.cut(text("01", [6, 6.4, 12, 11.2], 2.3))),
  "file-bun": bun,
  "file-bun-lock": withBadge(bun, lock),
  "file-c": draw("blue", hexagon().cut(text("C", [7.4, 7, 9, 10], 2.3))),
  "file-c-header": draw(
    "purple",
    hexagon().cut(text("H", [7.8, 7.2, 8.4, 9.6], 2.3))
  ),
  "file-changelog": draw("teal", ui("rotate-ccw-clock", 2.4)),
  // Two hearts: how people treat each other here.
  "file-code-of-conduct": draw(
    "red",
    ui("heart").fit([0.8, 5.4, 17, 17]),
    ui("heart")
      .fit([11, 1.4, 12, 12])
      .cut(ui("heart").fit([0.8, 5.4, 17, 17]).grow(1.6))
  ),
  "file-codeowners": draw(
    "orange",
    join(
      dot(8.6, 7.4, 4.6),
      fill(
        "M8.6 13.8C13.4 13.8 16.4 16.4 16.4 19.6C16.4 21 15.5 21.8 14 21.8H3.2C1.7 21.8 0.8 21 0.8 19.6C0.8 16.4 3.8 13.8 8.6 13.8Z"
      )
    ),
    join(
      fill(
        "M14.2 11.6C17 12.4 19.8 10.6 19.8 7.4C19.8 4.2 17 2.4 14.2 3.2C15.6 5.6 15.6 9.2 14.2 11.6Z"
      ),
      fill(
        "M18 21.8H20.8C22.3 21.8 23.2 21 23.2 19.6C23.2 16.6 20.6 14.2 16.4 13.9C17.9 15.5 18.4 17.4 18.4 19.6C18.4 20.4 18.3 21.1 18 21.8Z"
      )
    )
  ),
  "file-config": draw("gray", gear),
  "file-cpp": draw(
    "blue",
    hexagon().cut(
      text("C", [4.6, 8, 7, 8], 2),
      text("++", [12.6, 9.6, 7.2, 4.8], 1.5)
    )
  ),
  "file-cpp-header": draw(
    "purple",
    hexagon().cut(
      text("H", [4.8, 8, 6.4, 8], 2),
      text("++", [12.6, 9.6, 7.2, 4.8], 1.5)
    )
  ),
  "file-cs": draw(
    "magenta",
    hexagon().cut(
      text("C", [4.6, 8, 7, 8], 2),
      text("#", [12.8, 8.4, 6.8, 7.2], 1.3)
    )
  ),
  "file-css": draw(
    "purple",
    fill(
      "M2 2H17C20.34 2 22 3.66 22 7V17C22 20.34 20.34 22 17 22H7C3.66 22 2 20.34 2 17Z"
    )
      .soften(0.7, 0)
      .cut(text("CSS", [4.8, 11, 14.6, 8], 1.7))
  ),
  "file-css3": draw(
    "teal",
    fill(
      "M4.2 1.6H19.8C20.9 1.6 21.6 2.4 21.5 3.4L20.2 18.2C20.1 18.9 19.8 19.3 19.1 19.6L12.9 22.2C12.3 22.5 11.7 22.5 11.1 22.2L4.9 19.6C4.2 19.3 3.9 18.9 3.8 18.2L2.5 3.4C2.4 2.4 3.1 1.6 4.2 1.6Z"
    ).cut(line("M7.2 6.6H16.6L16 11.4H9M16 11.4L15.6 15.8L12 17.2L8.4 15.8", 2))
  ),
  "file-csv": draw(
    "seafoam",
    square.cut(line("M1 9H23M9.4 9V23M9.4 15.4H23M1 15.4H9.4", 1.7, "BUTT"))
  ),
  "file-dart": draw(
    "teal",
    fill(
      "M6.2 5.6H15.4C16.2 5.6 16.8 5.8 17.4 6.4L22.6 11.6V20.2H18.8L6.2 7.6Z"
    ).soften(0.6, 0),
    join(
      fill("M7.6 4H16L13.7 1.7C12.9 0.9 11.8 0.8 10.9 1.5Z").soften(0.25, 0),
      fill(
        "M4.6 8.4L17.2 21L16.6 22.4H11C10.2 22.4 9.6 22.2 9 21.6L1.8 14.4C1 13.6 1 12.6 1.6 11.8Z"
      ).soften(0.5, 0)
    )
  ),
  "file-database": draw("orange", marks.database),
  "file-docker": draw(
    "blue",
    fill(
      "M1.2 12.2H17.4C18.6 12.2 19.2 11.2 19.2 9.8C19.2 8.8 19.9 8.4 20.5 9L21.4 10C22.2 9.8 22.9 9.9 23.4 10.4C23.8 10.8 23.7 11.3 23.2 11.7C22.4 12.4 21.5 12.7 20.4 12.8C19.2 17.8 15.4 20.8 10 20.8C4.4 20.8 0.8 17.6 0.6 12.8C0.6 12.4 0.8 12.2 1.2 12.2Z"
    ).cut(dot(6, 15.6, 1.1)),
    join(
      tile(3, 7, 3.6, 3.6, 0.8),
      tile(7.8, 7, 3.6, 3.6, 0.8),
      tile(12.6, 7, 3.6, 3.6, 0.8),
      tile(7.8, 2.2, 3.6, 3.6, 0.8),
      tile(12.6, 2.2, 3.6, 3.6, 0.8)
    )
  ),
  "file-drizzle-orm": draw(
    "green",
    line(
      "M2.4 16.6L5.2 11.6M13.2 16.6L16 11.6M8 12.4L10.8 7.4M18.8 12.4L21.6 7.4",
      2.8
    )
  ),
  "file-eslint": draw(
    "purple",
    hexagon(11.4, 1.6).turn(90).cut(hexagon(7.4, 0.8)),
    hexagon(5.4, 0.8)
  ),
  "file-event": draw("yellow", marks.bolt),
  "file-font": draw(
    "orange",
    text("A", [1, 4, 13.6, 16], 2.8),
    text("a", [16.4, 11.2, 6.8, 8.8], 2.2)
  ),
  "file-fortran": draw("purple", square.cut(serifF)),
  "file-fortran-fixed": draw("gray", square.cut(serifF)),
  "file-git": draw("orange", marks.git),
  "file-gleam": draw("magenta", silhouette("gleam")),
  "file-go": draw("teal", go),
  "file-go-mod": withBadge(draw("teal", go), cube),
  "file-godot": draw("blue", godot),
  "file-godot-assets": draw("green", godot),
  "file-hcl": draw("blue", silhouette("hashicorp").soften(0.5, 0)),
  "file-html": draw(
    "orange",
    fill(
      "M4.2 1.6H19.8C20.9 1.6 21.6 2.4 21.5 3.4L20.2 18.2C20.1 18.9 19.8 19.3 19.1 19.6L12.9 22.2C12.3 22.5 11.7 22.5 11.1 22.2L4.9 19.6C4.2 19.3 3.9 18.9 3.8 18.2L2.5 3.4C2.4 2.4 3.1 1.6 4.2 1.6Z"
    ).cut(line("M16.8 6.6H7.4L7.9 11.4H16L15.6 15.8L12 17.2L8.4 15.8", 2))
  ),
  "file-image": draw("teal", marks.image),
  "file-java": draw(
    "red",
    join(
      fill(
        "M4 9.6H17.4V14C17.4 17.2 15.6 18.8 12.6 18.8H8.8C5.8 18.8 4 17.2 4 14Z"
      ).soften(0.5, 0),
      line(
        "M17.4 11H18.6C20.2 11 21 11.9 21 13.2C21 14.6 20 15.4 18.4 15.4H16.6",
        1.9
      ),
      line("M4.6 21.8H16.8", 2)
    ),
    line(
      "M8.4 6.8C7.2 5.6 9.6 4.4 8.6 2.4M13 6.8C11.8 5.6 14.2 4.4 13.2 2.4",
      1.9
    )
  ),
  "file-javascript": javascript,
  "file-javascript-config": withBadge(javascript, gear),
  "file-json": draw("purple", marks.json),
  "file-julia": draw("purple", julia[0]!, pick(julia, 1, 2)),
  "file-just": draw("gray", disc.cut(dot(12, 6.6, 2.3), dot(12, 17.4, 2.3))),
  "file-key": draw("yellow", ui("key", 2.4).cut(dot(17, 6.8, 1.6))),
  "file-kotlin": draw(
    "purple",
    fill("M12.8 2H22L2 22V12.8Z").soften(0.8, 0),
    join(
      fill("M2 2H10.4L2 10.4Z").soften(0.8, 0),
      fill("M13.4 13L22 21.6V22H4.4Z").soften(0.6, 0)
    )
  ),
  "file-latex": draw(
    "gray",
    join(
      text("T", [0.6, 5, 8.4, 11], 2.2),
      text("E", [8.8, 9, 6.2, 11], 2.2),
      text("X", [15, 5, 8.4, 11], 2.2)
    )
  ),
  "file-license": draw(
    "red",
    dot(12, 8.8, 7.4).cut(line("M8.9 9L11.1 11.1L15.2 6.9", 2)),
    fill(
      "M7 16.8C9.9 18.3 14.1 18.3 17 16.8L18 21.6C18.2 22.6 17.3 23.2 16.5 22.7L12 20.2L7.5 22.7C6.7 23.2 5.8 22.6 6 21.6Z"
    )
  ),
  "file-lock": draw("yellow", ui("lock", CUT)),
  "file-lua": lua,
  "file-lua-config": withBadge(lua, gear),
  "file-luau": luau,
  "file-luau-config": withBadge(luau, gear),
  "file-luau-def": withBadge(luau, tag),
  "file-makefile": hammer,
  "file-markdown": draw(
    "blue",
    tile(1, 4.4, 22, 15.2, 4).cut(
      text("M", [4.4, 8, 8, 8], 2),
      line("M17 9V14.6M14.8 12.8L17 15L19.2 12.8", 1.9)
    )
  ),
  "file-markdownx": draw(
    "orange",
    tile(1, 4.4, 22, 15.2, 4).cut(
      text("M", [4.4, 8, 8, 8], 2),
      line("M17 9V14.6M14.8 12.8L17 15L19.2 12.8", 1.9)
    )
  ),
  "file-next": draw(
    "gray",
    disc.cut(line("M8.4 16.6V7.4L18.6 20.6M15.7 7.4V12.8", 2, "BUTT"))
  ),
  "file-nim": draw("yellow", silhouette("nim").soften(0.5, 0.2)),
  "file-nix": draw(
    "blue",
    pick(nix, 0, 3, 5),
    join(pick(nix, 1, 4, 6), nix[2]!)
  ),
  "file-node": draw("green", marks.node),
  "file-npm": npm,
  "file-npm-lock": withBadge(npm, lock),
  "file-nuxt": draw("seafoam", marks.nuxt),
  "file-odin": draw("blue", silhouette("odin").grow(0.3)),
  "file-package-config": withBadge(packageBox, gear),
  "file-package-lock": withBadge(packageBox, lock),
  "file-pcss": draw(
    "red",
    join(line("M12 4.6L18.4 15.7H5.6Z", 1.8), dot(12, 12, 2.2)),
    disc.cut(dot(12, 12, 8.4)).cut(line("M12 4.6L18.4 15.7H5.6Z", 3.6))
  ),
  "file-pdf": {
    hue: "red",
    back: page.back,
    front: page.front.cut(
      line(
        "M6.6 18.6C9.4 17.4 11.4 13.4 10.6 11.4C10.2 10.4 9 10.8 9.2 12.2C9.6 15 13 17.8 16.4 17.4C17.8 17.2 17.4 15.6 16 15.6C13 15.6 9.4 16.6 6.6 18.6Z",
        1.4
      )
    ),
  },
  "file-perl": draw(
    "teal",
    disc.cut(
      silhouette("perl")
        .keep(dot(12, 12, 10.6))
        .scale(0.92)
    )
  ),
  "file-php": draw(
    "purple",
    dot(12, 12, 11.6, 8).cut(
      line(
        "M4.5 9.6V17M4.5 11.6A1.8 1.9 0 1 1 4.5 11.7M10.6 6.6V14M10.6 11.4C10.9 9.4 13.4 9.2 13.4 11.8V14M16.6 9.6V17M16.6 11.6A1.8 1.9 0 1 1 16.6 11.7",
        1.5
      )
    )
  ),
  "file-powershell": draw(
    "blue",
    fill(
      "M7.2 3.4H21.4C22.6 3.4 23.3 4.4 23 5.5L19.8 18.5C19.4 19.9 18.3 20.6 16.8 20.6H2.6C1.4 20.6 0.7 19.6 1 18.5L4.2 5.5C4.6 4.1 5.7 3.4 7.2 3.4Z"
    ).cut(line("M8.8 7.6L12.8 12L6.6 16.4M12.4 16.4H16.4", 2))
  ),
  "file-python": draw(
    "blue",
    python[0]!.cut(python[1]!),
    python[2]!.cut(python[3]!)
  ),
  "file-react": draw("teal", atom()),
  "file-react-typescript": draw("blue", atom()),
  "file-readme": draw(
    "teal",
    disc.cut(dot(12, 7.4, 1.5), line("M12 11.6V17", 2.4))
  ),
  "file-roblox": roblox,
  "file-roblox-config": withBadge(roblox, gear),
  "file-roblox-lock": withBadge(roblox, lock),
  "file-roblox-model": withBadge(roblox, cube),
  "file-ruby": draw(
    "red",
    fill("M1.6 10.4H22.4L13.3 20.8C12.6 21.6 11.4 21.6 10.7 20.8Z")
      .soften(0.4, 0)
      .cut(line("M7.6 9L12 22L16.4 9", 1.6)),
    fill(
      "M6.6 3H17.4C18.2 3 18.8 3.3 19.3 3.9L22.6 8.7H1.4L4.7 3.9C5.2 3.3 5.8 3 6.6 3Z"
    ).soften(0.4, 0)
  ),
  "file-rust": rust,
  "file-rust-config": withBadge(rust, gear),
  "file-scala": draw("red", silhouette("scala").soften(0.5, 0)),
  "file-scss": draw("magenta", disc.cut(sass.scale(0.9).grow(0.3))),
  "file-security": draw("yellow", ui("shield-keyhole", CUT)),
  "file-shell": draw("green", marks.shell),
  "file-storybook": draw("magenta", marks.storybook),
  "file-svelte": draw("orange", silhouette("svelte").soften(0.2)),
  "file-svg": draw("yellow", marks.pen),
  "file-swift": draw(
    "orange",
    silhouette("swift").parts()[1]!.soften(0.25, 0.2)
  ),
  "file-tailwind": draw("teal", silhouette("tailwindcss").soften(0.4, 0.1)),
  "file-terraform": draw("purple", pick(terraform, 1, 2, 3), terraform[0]),
  "file-test-blue": { hue: "blue", ...flask },
  "file-test-teal": { hue: "teal", ...flask },
  "file-test-yellow": { hue: "yellow", ...flask },
  "file-text": {
    hue: "gray",
    back: page.back,
    front: page.front.cut(line("M7.4 13.8H16.6M7.4 18H13", CUT)),
  },
  "file-todo": draw("green", ui("circle-check", 2.4)),
  "file-toml": draw(
    "orange",
    text("T", [7.2, 6.4, 9.6, 11.2], 2.6),
    line("M6 2.6H2.6V21.4H6M18 2.6H21.4V21.4H18", 2.4)
  ),
  "file-typescript": typescript,
  "file-typescript-config": withBadge(typescript, gear),
  "file-typescript-def": withBadge(typescript, tag),
  "file-video": draw(
    "purple",
    fill("M2 9.6H22V17C22 20.34 20.34 22 17 22H7C3.66 22 2 20.34 2 17Z").cut(
      fill(
        "M10 12.4L15.4 15.4C15.8 15.6 15.8 16.2 15.4 16.4L10 19.4C9.6 19.6 9.2 19.4 9.2 18.9V12.9C9.2 12.4 9.6 12.2 10 12.4Z"
      )
    ),
    fill("M7 2H17C20.34 2 22 3.66 22 7V8H2V7C2 3.66 3.66 2 7 2Z").cut(
      line("M9.6 0L6.6 9M16 0L13 9", 1.8, "BUTT")
    )
  ),
  "file-visual-studio": draw(
    "purple",
    join(
      line("M3 7.6V16.4L17.4 4.4M3 7.6L17.4 19.6", 3),
      fill(
        "M16.2 2.2C16.6 1.8 17.2 1.7 17.8 2L21.5 3.8C22.1 4.1 22.5 4.7 22.5 5.4V18.6C22.5 19.3 22.1 19.9 21.5 20.2L17.8 22C17.2 22.3 16.6 22.2 16.2 21.8Z"
      )
    )
  ),
  "file-vite": draw("purple", silhouette("vite").soften(0.4, 0.1)),
  "file-vscode": draw("blue", marks.vscode),
  "file-vue": draw(
    "seafoam",
    fill("M1 2.6H6L12 13L18 2.6H23L12 21.6Z").soften(0.6, 0),
    fill("M8 2.6H10.4L12 5.4L13.6 2.6H16L12 9.6Z").soften(0.35, 0)
  ),
  "file-wally": dogHead,
  "file-wally-lock": withBadge(dogHead, lock),
  "file-web-assembly": draw(
    "purple",
    square.cut(dot(12, 2, 2.8), text("WA", [4.4, 10.4, 15.2, 8.6], 1.8))
  ),
  "file-workflow": draw(
    "orange",
    join(tile(1.6, 1.6, 8.8, 8.8, 2.6), tile(13.6, 13.6, 8.8, 8.8, 2.6)),
    line("M6 12.6V14.4C6 16.8 7.2 18 9.6 18H11.4", 2.4)
  ),
  "file-xml": draw(
    "green",
    tile(1, 4, 22, 16, 4.4).cut(
      line("M8 8.8L4.8 12L8 15.2M16 8.8L19.2 12L16 15.2M13.2 8L10.8 16", 1.9)
    )
  ),
  "file-yaml": draw("red", square.cut(text("Y", [7, 6.6, 10, 10.8], 2.4))),
  "file-yarn": yarn,
  "file-yarn-lock": withBadge(yarn, lock),
  "file-zig": draw("yellow", silhouette("zig").soften(0.1)),
  "file-zip": draw(
    "green",
    square
      .cut(
        line("M10.8 3.4H12M12 6.6H13.2M10.8 9.8H12", 2, "BUTT"),
        tile(9.9, 12.4, 4.2, 6.4, 1.6)
      )
      .add(tile(11.2, 15, 1.6, 2.2, 0.7))
  ),
}

function atom() {
  const orbit = dot(12, 12, 11.2, 4.4)
  const ring = orbit.cut(dot(12, 12, 9.4, 2.7))
  return join(ring, ring.turn(60), ring.turn(120)).add(dot(12, 12, 2.3))
}
