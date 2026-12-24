# @fabricator-ui/icons-react-native

The [Fabricator UI](https://fabricator.sharphaw.com) icon library for React Native and Expo, with rounded Outline, Fill and Duotone icons, brand marks, file icons and emoji drawn with `react-native-svg`. Browse the [Fabricator catalog](https://fabricator.sharphaw.com/icons).

```sh
npx expo install @fabricator-ui/icons-react-native react-native-svg
```

## Usage

```tsx
import { HouseIcon, IconProvider } from "@fabricator-ui/icons-react-native"
import { GithubIcon } from "@fabricator-ui/icons-react-native/brands"

<HouseIcon />
<IconProvider color={colors.foreground} size={20} strokeWidth={1.5}>
  <HouseIcon />
  <GithubIcon color="brand" />
</IconProvider>
```

React Native has no colour inheritance, so icons default to the provider's `color`, or else Fabricator's foreground for the device's colour scheme (`#171717` light, `#f5f5f5` dark). They follow light and dark mode with no setup. `IconProvider` takes `color`, `size`, `strokeWidth`, `absoluteStrokeWidth` and `colorScheme` (for apps that pick their own theme).

Props match `@fabricator-ui/icons`. Brand marks accept `color="brand"` for their own colours.

Brand marks are trademarks of their owners. Read [BRANDS.md](./BRANDS.md) before using one.

## File icons

```tsx
import { FileTypeIcon, FileTypescriptIcon } from "@fabricator-ui/icons-react-native/files"

<FileTypeIcon name="page.tsx" />
<FileTypeIcon name="components" kind="folder" open />
<FileTypescriptIcon size={20} />
```

249 file and folder drawings from Charmed Icons (MIT), default size 16px. `getFileIconName` and `getFolderIconName` expose the case-insensitive filename associations. Colours follow the device scheme, or `IconProvider`’s `colorScheme`.

## Emoji

```tsx
import { Emoji, ThumbsUpEmoji } from "@fabricator-ui/icons-react-native/emoji"

<Emoji emoji="🚀" size={16} />
<ThumbsUpEmoji aria-hidden />
```

Fabricator Emoji covers all 1,914 emoji in Unicode 17, without the skin-tone variants. `Emoji` draws a character; one without a drawing, such as a skin tone, shows as the system draws it. Each emoji is also a component named after its Unicode name: 😂 face with tears of joy is `FaceWithTearsOfJoyEmoji`. An emoji reads as its Unicode name to assistive technology until you pass `aria-label` or `aria-hidden`. `size` defaults to the `IconProvider`’s. Single modules such as `@fabricator-ui/icons-react-native/emoji/rocket` keep the rest out of a Metro bundle.

## Licence

Fabricator's code and original artwork are MIT-licensed. Drawings derived from Lucide and Feather carry their upstream notices. See [LICENSE.md](./LICENSE.md).
