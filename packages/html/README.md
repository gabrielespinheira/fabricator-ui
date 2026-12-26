# @fabricator-ui/html

[Fabricator UI](https://fabricator.sharphaw.com) components as HTML elements, for wireframes and prototypes in a static page. No build step and no React code: add one script tag and write `<fab-button>`.

```html
<style>
  :not(:defined) {
    visibility: hidden;
  }
</style>
<script type="module" src="https://fabricator.sharphaw.com/html.js"></script>

<fab-card class="max-w-sm">
  <fab-card-header>
    <fab-card-title>Invite people</fab-card-title>
  </fab-card-header>
  <fab-card-content class="grid gap-3">
    <fab-input placeholder="name@company.com" aria-label="Email"></fab-input>
    <fab-button wf-toast="Invite sent">Send invite</fab-button>
  </fab-card-content>
</fab-card>
```

Or start a page with the CLI:

```bash
npx fabcli@latest html new home.html
```

Read the [HTML Wireframes guide](https://fabricator.sharphaw.com/docs/html) for attributes, actions (`wf-open`, `wf-toast`), the wireframe kit (`wf-states`, `wf-frames`, `wf-note`, `wf-placeholder`) and page settings (`?theme=dark`, `?fidelity=low`, `?frames=390,1280`).

Theme a page with the same keys as [Get started](https://fabricator.sharphaw.com/create): `<html data-look="primary=260_0.15,radius=large,density=compact,font=geist">`, or `?look=` in the URL, which wins. Without a look, a page draws the default theme, with Squircle corners. `data-density`, `data-shape` and the other switches also work on their own, on `<html>` or any element.

## Files

| File                            | Use                                                                  |
| ------------------------------- | -------------------------------------------------------------------- |
| `dist/fabricator.js`            | The ES module entry; components load on first use                    |
| `dist/fabricator.standalone.js` | One classic script with everything inside, for `file://` and offline |
| `dist/fabricator.css`           | Styles; both entries load it from beside themselves                  |
| `dist/manifest.json`            | Every element, its React export and its typed attributes             |
| `dist/snippets/`                | Every docs example converted to HTML, with `index.json` by item      |

## Development

The package is generated from the registry: nothing in `dist/` is written by hand. From the repository root:

```bash
bun run registry:build                  # registry build
bun run --cwd apps/web html:build       # package
bun run --cwd apps/web html:smoke       # render every snippet in Chrome
bun run --cwd packages/html test        # runtime unit tests
```

See [`docs/REGISTRY.md`](../../docs/REGISTRY.md) for the build and [`exceptions.json`](exceptions.json) for items left out.

MIT licensed. Parts derive from shadcn/ui; see `LICENSE.md` and `NOTICE.md`.
