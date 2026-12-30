# Fabricator UI Code Editor for React Native

The page that [Fabricator UI](https://fabricator.sharphaw.com)'s [Code Editor](https://fabricator.sharphaw.com/docs/components/code-editor) draws its code in on iOS and Android: the website's editor, with every language, its styles and the code font, in one file that needs no network.

**You probably want `code-editor`, not this package.** Add it to an app that uses Fabricator UI, and the CLI installs this package with it:

```sh
npx fabcli@latest add code-editor
```

It has no native code of its own. The component shows it with [`react-native-webview`](https://github.com/react-native-webview/react-native-webview), which works in Expo Go.

The rest of this page is for people working on Code Editor. The API can change before 1.0.

## What it exports

```ts
import { html, tokens } from "@fabricator-ui/code-editor-native"
```

- **`html`** is the whole page, about 2.5 MB, or 850 KB compressed.
- **`tokens`** are the theme's variables it reads. The component sends the app's values for them, so the code wears the app's theme.

## How the two sides work

The document, its undo and everything around the code are the app's. The page has a copy of the text to type into, and the two exchange edits, never the whole text. An edit that crosses another on the way is moved over it, so both sides end with the same text. When the system takes the page away to save memory, the component loads it again where it was.

The messages are in `apps/web/registry/native/lib/code-editor-messages.ts`. Raise `CODE_PAGE_PROTOCOL` when one changes meaning.

## Building it

```sh
bun run --cwd apps/web code-editor-page:build
```

`dist/` is generated from `apps/web/scripts/code-editor-page/page.tsx` and the registry's Code Editor, and isn't committed. `--sizes` prints what the page is made of.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md). The page includes [CodeMirror](https://codemirror.net) (MIT) and Geist Mono (SIL Open Font License 1.1).
