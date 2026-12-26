# @fabricator-ui/icons

The [Fabricator UI](https://fabricator.sharphaw.com) icon library for React, with rounded Outline, Fill, Duotone and Animated icons, plus brand marks, file icons and emoji. Browse the [Fabricator catalog](https://fabricator.sharphaw.com/icons).

```sh
npm install @fabricator-ui/icons
```

React 19 or later. Icons are plain server-renderable components: no context, no `"use client"`.

## UI icon weights

```tsx
import { BellIcon } from "@fabricator-ui/icons/animated"
import { PencilIcon } from "@fabricator-ui/icons/duotone"
import { BookmarkIcon } from "@fabricator-ui/icons/fill"

;<BellIcon variant="duotone" />
```

Each variant uses the same canonical names and aliases. All UI strokes are 1.75 units at 24px, including open paths and cutouts in Fill. With a numeric `size` and no `strokeWidth`, an icon picks a heavier stroke as it shrinks, so the line stays readable: 2.125 at 16px, 2.5 at 12px (`getAutoStrokeWidth`). Set `strokeWidth` to fix it.

## Animated icons

```tsx
import { BellIcon, UploadIcon } from "@fabricator-ui/icons/animated"

<BellIcon />
<button>
  <UploadIcon /> Upload
</button>
```

Each animated icon acts out what it means with its own parts, in Outline, Fill and Duotone, and comes back to its static drawing. It plays on hover or keyboard focus of the button, link, menu item or tab around it, or of the icon when nothing around it is a control (`trigger="auto"`). `trigger` also takes `hover`, `click` and `manual`. With a `ref`, `startAnimation()` and `stopAnimation()` play it yourself, and `loop` replays it while hovered. Reduced motion and `data-motion="off"` keep every icon still.

`motion` (13 or later) is an optional peer dependency that only `/animated` uses. An animated `BellIcon` adds about 4.3 KB, minified and gzipped, plus Motion.

## Outline icons

```tsx
import { HouseIcon } from "@fabricator-ui/icons"

<HouseIcon />
<HouseIcon size={16} strokeWidth={1.5} className="text-muted-foreground" />
```

Each icon is exported with and without the `Icon` suffix, for example `HouseIcon` and `House`. Catalog aliases such as `HomeIcon` resolve to the same component.

| Prop                           | Default        | Notes                                                    |
| ------------------------------ | -------------- | -------------------------------------------------------- |
| `size`                         | `24`           | Width and height                                         |
| `color`                        | `currentColor` | Stroke colour                                            |
| `strokeWidth`                  | By `size`      | 1.75 at 24px, heavier on smaller numeric sizes           |
| `absoluteStrokeWidth`          | `false`        | Keeps the stroke's pixel width at any size               |
| `nonScalingStroke`             | `false`        | Adds `vector-effect="non-scaling-stroke"` to every shape |
| `className`, any SVG attribute |                | `className` is merged after `fab-icon fab-icon-<name>`   |

Icons get `aria-hidden="true"` unless you give them `aria-label`, `aria-labelledby`, `title` or children such as `<title>`.

## Brand marks

```tsx
import { GithubIcon, GoogleIcon } from "@fabricator-ui/icons/brands"

<GithubIcon />                 // one colour, follows the text colour
<GoogleIcon color="brand" />   // the brand's own colours
```

`color="brand"` uses multi-colour art where the mark has it (the Google family, Figma, TikTok, YouTube, …), keeps black and near-black marks on the text colour, and lifts any hex that would vanish in dark mode. The switch is CSS `light-dark()`, so it follows `color-scheme`: next-themes sets it for you; apps that only toggle a `.dark` class add `.dark { color-scheme: dark }`.

Brand marks are trademarks of their owners. Read [BRANDS.md](./BRANDS.md) before using one.

## Names from data

```tsx
import { DynamicIcon } from "@fabricator-ui/icons/dynamic"
import { searchIcons } from "@fabricator-ui/icons/catalog"

<DynamicIcon name="house" fallback={null} />
<DynamicIcon set="brands" name="instagram" />

searchIcons("twitter", { set: "brands" }) // [{ name: "x", title: "X", … }]
```

`DynamicIcon` loads each icon on demand and renders `fallback` for names the set doesn't have. The catalog lists names, aliases, tags, categories and brand provenance; import it lazily, it covers every icon.

## Custom icons

```tsx
import { Icon, createIcon } from "@fabricator-ui/icons"

const Burger = createIcon({ name: "burger", node: [["path", { d: "M4 12h16" }]] })
<Icon data={{ name: "burger", node: [["path", { d: "M4 12h16" }]] }} />
```

## File icons

```tsx
import { FileTypeIcon, FileTypescriptIcon } from "@fabricator-ui/icons/files"

<FileTypeIcon name="page.tsx" />
<FileTypeIcon name="components" kind="folder" open />
<FileTypescriptIcon size={20} />
```

249 file and folder drawings from Charmed Icons (MIT), default size 16px. `getFileIconName` and `getFolderIconName` expose the case-insensitive filename associations. Colours follow CSS `color-scheme`; override `--file-icon-*` tokens to retint them. Direct imports tree-shake (about 1.4 KB min+gzip for TypeScript); `FileTypeIcon` includes all drawings and associations (about 138 KB min+gzip, React excluded).

## Emoji

```tsx
import { Emoji, ThumbsUpEmoji } from "@fabricator-ui/icons/emoji"

<Emoji emoji="🚀" size={16} />
<ThumbsUpEmoji aria-hidden />
```

Fabricator Emoji covers all 1,914 emoji in Unicode 17, without the skin-tone variants. `Emoji` draws a character and loads its drawing on demand; a character without one, such as a skin tone, shows as the system draws it. Each emoji is also a component named after its Unicode name (😂 face with tears of joy is `FaceWithTearsOfJoyEmoji`), about 800 B min+gzip, React excluded. An emoji reads as its Unicode name to assistive technology until you pass `aria-label` or `aria-hidden`. `searchEmojis` in `@fabricator-ui/icons/catalog` finds them by name, keyword or character.

## Licence

Fabricator's code and original artwork are MIT-licensed. Drawings derived from Lucide and Feather carry their upstream notices. See [LICENSE.md](./LICENSE.md).
