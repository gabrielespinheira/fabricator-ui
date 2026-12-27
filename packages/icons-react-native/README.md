# Fabricator Icons for React Native

2,300+ rounded icons in Outline, Fill and Duotone, with 230+ brand marks, 240+ file icons and all 1,914 Unicode 17 emoji, drawn with `react-native-svg`.

[Browse icons](https://fabricator.sharphaw.com/icons) · [Docs](https://fabricator.sharphaw.com/docs/icons/react-native) · [React](https://fabricator.sharphaw.com/docs/icons/react)

```sh
npx expo install @fabricator-ui/icons-react-native react-native-svg
```

```tsx
import { HouseIcon, IconProvider } from "@fabricator-ui/icons-react-native"
import { GithubIcon } from "@fabricator-ui/icons-react-native/brands"

export function Links() {
  return (
    <IconProvider size={20}>
      <HouseIcon />
      <GithubIcon color="brand" />
    </IconProvider>
  )
}
```

You need React 19 and `react-native-svg` 15. Names and props match [`@fabricator-ui/icons`](https://fabricator.sharphaw.com/docs/icons/react), so one icon looks the same in your website and your app.

## Entry points

| Import                                       | What                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| `@fabricator-ui/icons-react-native`          | Outline icons, `IconProvider` and `createIcon`                            |
| `@fabricator-ui/icons-react-native/fill`     | The same names, filled                                                    |
| `@fabricator-ui/icons-react-native/duotone`  | The same names, with a translucent second layer                           |
| `@fabricator-ui/icons-react-native/themed`   | The same names, in the style `IconProvider` or the Fabricator theme picks |
| `@fabricator-ui/icons-react-native/brands`   | Brand marks, in one colour or their own                                   |
| `@fabricator-ui/icons-react-native/files`    | File and folder icons, picked by filename                                 |
| `@fabricator-ui/icons-react-native/emoji`    | Emoji that look the same on iOS and Android                               |
| `@fabricator-ui/icons-react-native/animated` | `SidebarToggleIcon`, which needs Reanimated 4.7                           |

To keep a Metro bundle small, import single modules: `@fabricator-ui/icons-react-native/icons/house`, `@fabricator-ui/icons-react-native/themed/house` or `@fabricator-ui/icons-react-native/emoji/rocket`.

## Colour and size

React Native doesn't inherit colour. An icon takes its `color` prop, then the nearest `IconProvider`'s, then Fabricator's foreground for the device's light or dark mode, so it works with no setup.

`IconProvider` also takes `size`, `strokeWidth`, `absoluteStrokeWidth`, `variant` for icons from `/themed`, and `colorScheme`, for apps that choose their own light or dark mode. Providers nest, and an inner one changes only what it sets. Without a `strokeWidth`, smaller icons get a heavier stroke and stay readable.

On a pressable icon, put `accessibilityLabel` on the `Pressable`.

## File icons and emoji

```tsx
import { Emoji, ThumbsUpEmoji } from "@fabricator-ui/icons-react-native/emoji"
import {
  FileTypeIcon,
  FileTypescriptIcon,
} from "@fabricator-ui/icons-react-native/files"

export function Examples() {
  return (
    <>
      <FileTypeIcon name="page.tsx" />
      <FileTypeIcon name="components" kind="folder" open />
      <FileTypescriptIcon size={20} />
      <Emoji emoji="🚀" size={16} />
      <ThumbsUpEmoji aria-hidden />
    </>
  )
}
```

`Emoji` draws a character, and one without a drawing, such as a skin tone, shows as the system draws it. An emoji reads as its Unicode name to screen readers, unless you pass `aria-label` or `aria-hidden`.

## License

[MIT](./LICENSE.md) for Fabricator's code and artwork. Drawings derived from Lucide and Feather carry their own notices, in the same file. Brand marks are trademarks of their owners: read [BRANDS.md](./BRANDS.md) before using one.
