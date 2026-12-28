# Fabricator Icons as files

[Fabricator Icons](https://fabricator.sharphaw.com/icons) and Emoji for any framework: SVG files, sprites, SVG strings and JSON, plus a command that writes PNGs for desktop trays and menus.

[Browse icons](https://fabricator.sharphaw.com/icons) · [Docs](https://fabricator.sharphaw.com/docs/icons/static)

```sh
npm install @fabricator-ui/icons-static
```

Building with React or React Native? Use [`@fab-js/icons`](https://www.npmjs.com/package/@fab-js/icons) or [`@fab-js/icons-react-native`](https://www.npmjs.com/package/@fab-js/icons-react-native) instead.

## SVG strings

For server templates, Vue, Svelte, web components or plain HTML:

```ts
import { House } from "@fabricator-ui/icons-static"
import { Github, GithubColor } from "@fabricator-ui/icons-static/brands"

element.innerHTML = House
```

`/fill`, `/duotone` and `/files` export strings the same way, and `/nodes` holds the outline shapes as typed data.

## Sprite

Serve `sprite.svg` and reference an icon by name:

```html
<svg width="24" height="24" aria-hidden="true">
  <use href="/sprite.svg#house" />
</svg>
```

## PNGs for desktop apps

Electron and Tauri draw their interface with the React icons, but trays, menus and notifications need images:

```sh
npm install --save-dev @resvg/resvg-js
npx fabricator-icons png house bell --template --out icons/tray
```

`--template` writes black `houseTemplate.png` and `houseTemplate@2x.png`, which follow the macOS menu bar's colour. Electron's `Tray` recognises them by name. In Tauri, set `iconAsTemplate` and turn on the `image-png` Cargo feature.

| Option       | Default   | Use                                          |
| ------------ | --------- | -------------------------------------------- |
| `--set`      | `outline` | `outline`, `fill`, `duotone` or `brands`     |
| `--size`     | `16`      | Width and height at 1x                       |
| `--scale`    | `1,2`     | Pixel densities                              |
| `--color`    | `#000000` | Any CSS colour, or `brand` for a brand's own |
| `--stroke`   | `1.75`    | Stroke width                                 |
| `--template` |           | macOS template images                        |
| `--out`      | `.`       | Where to write the files                     |

## Files

| Path                                    | What                                                               |
| --------------------------------------- | ------------------------------------------------------------------ |
| `icons/<name>.svg`                      | Outline icons                                                      |
| `fill/<name>.svg`, `duotone/<name>.svg` | Fill and Duotone icons                                             |
| `brands/<name>.svg`                     | Brand marks in one colour, `currentColor`                          |
| `brands/color/<name>.svg`               | Brand marks in their own colours                                   |
| `files/<name>.svg`                      | File and folder icons that follow light and dark mode              |
| `files/light/`, `files/dark/`           | The same with fixed colours, for renderers without CSS             |
| `emoji/<name>.svg`                      | Emoji, flat and free of ids, gradients and fonts                   |
| `sprite.svg`                            | Every outline icon as a `<symbol>`                                 |
| `brands-sprite.svg`, `files-sprite.svg` | The same for brand marks and file icons                            |
| `icon-nodes.json`, `icon-scales.json`   | Outline shapes, and the scale each is drawn at (1 when not listed) |
| `brand-nodes.json`                      | Brand shapes, artwork, colours and scale                           |
| `tags.json`                             | Search tags for each outline icon                                  |
| `emoji.json`                            | Every emoji's character, file name and Unicode group               |

To find an emoji's file, compare characters without `U+FE0F`, a variation selector some keyboards leave out:

```ts
import emojis from "@fabricator-ui/icons-static/emoji.json"

const key = (text: string) => text.replaceAll("\uFE0F", "")
const files = new Map(emojis.map(({ emoji, name }) => [key(emoji), name]))

files.get(key("🚀")) // "rocket", at emoji/rocket.svg
```

## License

[MIT](./LICENSE.md) for Fabricator's code and artwork. Drawings derived from Lucide and Feather carry their own notices, in the same file. Brand marks are trademarks of their owners: read [BRANDS.md](./BRANDS.md) before using one.
