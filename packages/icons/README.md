# Fabricator Icons for React

2,300+ rounded icons in Outline, Fill, Duotone and Animated, with 230+ brand marks, 240+ file icons and all 1,914 Unicode 17 emoji.

[Browse icons](https://fabricator.sharphaw.com/icons) · [Docs](https://fabricator.sharphaw.com/docs/icons/react) · [React Native](https://fabricator.sharphaw.com/docs/icons/react-native) · [SVG files](https://fabricator.sharphaw.com/docs/icons/static)

```sh
npm install @fabricator-ui/icons
```

```tsx
import { HouseIcon } from "@fabricator-ui/icons"

export function Home() {
  return <HouseIcon size={20} className="text-muted-foreground" />
}
```

You need React 19. Static icons are plain components that render on the server, with no context and no `"use client"`.

## Entry points

| Import                          | What                                                                     |
| ------------------------------- | ------------------------------------------------------------------------ |
| `@fabricator-ui/icons`          | Outline icons, `Icon` and `createIcon`                                   |
| `@fabricator-ui/icons/fill`     | The same names, filled                                                   |
| `@fabricator-ui/icons/duotone`  | The same names, with a translucent second layer                          |
| `@fabricator-ui/icons/themed`   | The same names, in the style the Fabricator theme picks                  |
| `@fabricator-ui/icons/animated` | The same names, animated, with a `variant` for each drawing              |
| `@fabricator-ui/icons/brands`   | Brand marks, in one colour or their own                                  |
| `@fabricator-ui/icons/files`    | File and folder icons, picked by filename                                |
| `@fabricator-ui/icons/emoji`    | Emoji that look the same on every platform                               |
| `@fabricator-ui/icons/dynamic`  | `DynamicIcon`, which loads an icon by name                               |
| `@fabricator-ui/icons/catalog`  | Names, aliases, tags and search; it covers every icon, so load it lazily |

Every icon is exported with and without the suffix, as `HouseIcon` and `House`. Aliases such as `HomeIcon` work too. Moving from `lucide-react`? Most names and props carry over; see [what differs](https://fabricator.sharphaw.com/docs/icons).

## Props

| Prop                                 | Default            | Notes                                                        |
| ------------------------------------ | ------------------ | ------------------------------------------------------------ |
| `size`                               | `24`               | Width and height                                             |
| `color`                              | `currentColor`     | Any CSS colour                                               |
| `strokeWidth`                        | By `size`          | 1.75 at 24px and heavier when smaller, such as 2.125 at 16px |
| `absoluteStrokeWidth`                | `false`            | Keeps the stroke's pixel width at any size                   |
| `nonScalingStroke`                   | `false`            | Adds `vector-effect="non-scaling-stroke"` to every shape     |
| `secondaryColor`, `secondaryOpacity` | Icon colour, `0.2` | Duotone's second layer                                       |

Other SVG attributes pass through. Icons are hidden from assistive technology until you give them `aria-label`, `aria-labelledby`, `title` or a `<title>` child. On an icon-only button, label the button.

## Animated icons

```sh
npm install motion
```

```tsx
import { BellIcon, UploadIcon } from "@fabricator-ui/icons/animated"

export function Actions() {
  return (
    <>
      <BellIcon variant="duotone" />
      <button>
        <UploadIcon /> Upload
      </button>
    </>
  )
}
```

An icon plays on hover or keyboard focus of the button, link, menu item or tab around it, or of the icon itself when it stands alone. `trigger` also takes `hover`, `click` and `manual`, `loop` repeats it while hovered, and a `ref` gives you `startAnimation()` and `stopAnimation()`. Reduced motion and `data-motion="off"` keep every icon still.

[Motion](https://motion.dev) 13 or later is an optional peer that only animated icons need. An animated `BellIcon` adds about 4.3 KB, minified and gzipped, plus Motion.

## Brand marks

```tsx
import { GithubIcon, GoogleIcon } from "@fabricator-ui/icons/brands"

export function Providers() {
  return (
    <>
      <GithubIcon />
      <GoogleIcon color="brand" />
    </>
  )
}
```

A mark follows the text colour, or uses the brand's own colours with `color="brand"`, adjusted where they would vanish in dark mode. That switch follows CSS `color-scheme`. `next-themes` sets it for you; if your app only toggles a class, add `.dark { color-scheme: dark }`.

Brand marks are trademarks of their owners. Read [BRANDS.md](./BRANDS.md) before using one.

## File icons

```tsx
import { FileTypeIcon, FileTypescriptIcon } from "@fabricator-ui/icons/files"

export function Files() {
  return (
    <>
      <FileTypeIcon name="page.tsx" />
      <FileTypeIcon name="components" kind="folder" open />
      <FileTypescriptIcon size={20} />
    </>
  )
}
```

`FileTypeIcon` picks a drawing from the file or folder's name. It includes them all, about 92 KB minified and gzipped, while a direct import such as `FileTypescriptIcon` is about 1.2 KB. `getFileIconName` and `getFolderIconName` return the name alone. Colours follow `color-scheme`, and the `--file-icon-*` variables change them.

## Emoji

```tsx
import { Emoji, ThumbsUpEmoji } from "@fabricator-ui/icons/emoji"

export function Reactions() {
  return (
    <>
      <Emoji emoji="🚀" size={16} />
      <ThumbsUpEmoji aria-hidden />
    </>
  )
}
```

`Emoji` takes a character and loads its drawing on demand. A character without one, such as a skin tone, shows as the system draws it. Each emoji is also a component of about 800 B, named after its Unicode name. An emoji reads as that name to assistive technology, unless you pass `aria-label` or `aria-hidden`.

## Icons by name, and your own

```tsx
import { createIcon } from "@fabricator-ui/icons"
import { searchEmojis, searchIcons } from "@fabricator-ui/icons/catalog"
import { DynamicIcon } from "@fabricator-ui/icons/dynamic"

export const icon = <DynamicIcon name="house" fallback={null} />
export const brand = <DynamicIcon set="brands" name="instagram" />

export const matches = searchIcons("twitter", { set: "brands" })
export const rockets = searchEmojis("rocket")

export const BurgerIcon = createIcon({
  name: "burger",
  node: [["path", { d: "M4 12h16" }]],
})
```

`DynamicIcon` shows its `fallback` while an icon loads, and for a name the set doesn't have. Icons made with `createIcon` take the same props as the rest.

## License

[MIT](./LICENSE.md) for Fabricator's code and artwork. Drawings derived from Lucide and Feather carry their own notices, in the same file.
