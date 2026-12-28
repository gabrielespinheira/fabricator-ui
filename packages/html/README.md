# Fabricator UI for HTML

[Fabricator UI](https://fabricator.sharphaw.com) components as HTML elements, for wireframes and prototypes. Add one script tag, write `<fab-button>`, and open the file: you get the real component, with no build step and no React code.

[Guide](https://fabricator.sharphaw.com/docs/html) · [Components](https://fabricator.sharphaw.com/docs/components) · [Icons](https://fabricator.sharphaw.com/icons)

## Start a page

```bash
npx fabcli@latest html new home.html
npx fabcli@latest html new sign-in.html --block auth-01   # from a ready-made screen
```

Or add the script to any page:

```html
<!doctype html>
<html lang="en" data-look="primary=violet,radius=large">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :not(:defined) {
        visibility: hidden;
      }
    </style>
    <script
      type="module"
      src="https://fabricator.sharphaw.com/html.js"
    ></script>
  </head>
  <body class="p-6">
    <fab-card class="max-w-sm">
      <fab-card-header>
        <fab-card-title>Invite people</fab-card-title>
      </fab-card-header>
      <fab-card-content class="grid gap-3">
        <fab-input
          placeholder="name@company.com"
          aria-label="Email"
        ></fab-input>
        <fab-button wf-toast="Invite sent">Send invite</fab-button>
      </fab-card-content>
    </fab-card>
  </body>
</html>
```

That address always serves the latest release. To keep a page as it is, pin a version: `https://cdn.jsdelivr.net/npm/@fabricator-ui/html@<version>/dist/fabricator.js`.

## Write a page

- **Elements** are the React names in kebab case: `DialogTrigger` is `<fab-dialog-trigger>`. Always write the closing tag.
- **Attributes** are the props in kebab case: `variant="outline"`, `default-open`. Data takes JSON: `items='[{"label":"Admin","value":"admin"}]'`.
- **`class`** takes Tailwind classes and Fabricator's tokens, on components and plain HTML.
- **Icons and blocks** are `<fab-icon name="user-plus"></fab-icon>` and `<fab-block name="settings-01"></fab-block>`.
- **Actions** stand in for code: `wf-open="invite"`, `wf-close`, `wf-toggle` and `wf-toast`.

`npx fabcli@latest docs button --html` prints a component's examples as HTML.

For reviews, `<wf-states>` shows several states side by side, `<wf-frames>` several widths, `<wf-note>` a comment, and `<wf-placeholder>` a box for what isn't designed yet. Page settings go in the URL: `?theme=dark`, `?fidelity=low`, `?frames=390,1280`, `?notes=off`.

## Theme

`data-look` on `<html>` takes the keys of [`fabricator.theme.ts`](https://fabricator.sharphaw.com/docs/foundations/theme), so a wireframe and the app you build from it look the same. `?look=` in the URL overrides it. Without either, the page uses the default theme.

## Files

| File                            | Use                                                                  |
| ------------------------------- | -------------------------------------------------------------------- |
| `dist/fabricator.js`            | The ES module; each component loads on first use                     |
| `dist/fabricator.standalone.js` | One classic script with everything inside, for `file://` and offline |
| `dist/fabricator.css`           | The styles; both scripts load it from their own folder               |
| `dist/manifest.json`            | Every element, its React export and its typed attributes             |
| `dist/snippets/`                | The docs examples as HTML, indexed by component in `index.json`      |

## Development

`dist/` is generated from the registry, so nothing in it is edited by hand. From the repository's root:

```bash
bun run registry:build              # compile the registry
bun run --cwd apps/web html:build   # build this package
bun run --cwd apps/web html:smoke   # render every snippet in Chrome
bun run --cwd packages/html test    # unit tests for the runtime
```

[`docs/REGISTRY.md`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/docs/REGISTRY.md) covers the build, and [`exceptions.json`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/packages/html/exceptions.json) lists the components left out, with reasons.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md). Parts derive from [shadcn/ui](https://github.com/shadcn-ui/ui); see [`NOTICE.md`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/NOTICE.md).
