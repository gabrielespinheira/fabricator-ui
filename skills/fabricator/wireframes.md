# Wireframes in HTML

A wireframe is a static HTML page built from the real components through `@fabricator-ui/html`: `<fab-button>` renders the actual Button, with the Fabricator look, keyboard and accessibility. Use it when the person asks for a wireframe, mockup or clickable prototype, or wants to see a flow before it is built. Design it with the same process as a screen in an app (brief, pattern, components, states, platforms); only the build step changes.

Every element, its attributes and an example are in [wireframes/elements.md](wireframes/elements.md), generated from the registry. Search it for the tag before you write one; `npx fabcli@latest docs <component> --html` prints a component's examples too.

## 1. Start the page

```bash
npx fabcli@latest html new members.html               # sidebar, header, dialog, load check
npx fabcli@latest html new login.html --block login-01  # a block as the start
```

Or put this in any page's `<head>`:

```html
<style>
  :not(:defined) {
    visibility: hidden;
  }
</style>
<script type="module" src="https://fabricator.sharphaw.com/html.js"></script>
```

One page per screen of the flow, linked with plain `<a href="next.html">`.

Give the page the project's look with the keys of `fabricator.theme.ts`: `<html data-look="primary=violet,shape=pill,density=compact">`, or `?look=` in the URL to try one. `data-density` and the other switches also work alone, on `<html>` or a region.

Done when the page opens and `<html>` has `data-fab-ready`.

## 2. Write the screen

Translate each component you chose into its element:

- **Tag**: the React export in kebab case with `fab-`: `CardHeader` → `<fab-card-header>`. Nest them as in React.
- **Attributes**: props in kebab case. `variant="outline"`, `default-value="email"`; booleans bare (`disabled`, `default-open`); numbers as numbers.
- **Data**: JSON in single quotes, `items='[{"label":"Admin","value":"admin"}]'`, or a `<script type="application/json" slot="items">` child for long data.
- **Elements as props**: a child with `slot="render"` (or the prop's name).
- **End tags on every element**: `<fab-input></fab-input>`. A self-closed custom element swallows its siblings.
- **Icons**: `<fab-icon name="user-plus"></fab-icon>`, names from Fabricator Icons. **Blocks**: `<fab-block name="dashboard-01"></fab-block>`.
- **Layout**: Tailwind classes with the theme's tokens on components and plain HTML (`grid gap-4`, `text-muted-foreground`, `bg-card`), as in [rules/styling.md](rules/styling.md).
- **Content**: real names, long values, large numbers, a negative change, as in the app.

Behaviour comes from the components (menus open, tabs switch) and from `wf-*` attributes for what code would do:

| Attribute                                           | On click                                                                     |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| `wf-open="id"` / `wf-close="id"` / `wf-toggle="id"` | Opens, closes or toggles the dialog, sheet, popover or drawer with that `id` |
| `wf-toast="Saved"`                                  | Shows a toast; `wf-toast-type` is `success`, `error`, `warning` or `info`    |

Function props (handlers, formatters, render functions) have no HTML form: show the result as content or a `wf-note`.

Done when every region from the brief is on the page with real content.

## 3. Show the states

Each region's states from [states.md](states.md) go side by side in `<wf-states>`, one `<template state="…">` each:

```html
<wf-states>
  <template state="filled">…</template>
  <template state="empty"><fab-empty>…</fab-empty></template>
  <template state="error"
    ><fab-alert variant="destructive">…</fab-alert></template
  >
  <template state="loading"
    ><fab-skeleton class="h-16"></fab-skeleton
  ></template>
</wf-states>
```

`<wf-placeholder label="Revenue chart" class="h-64"></wf-placeholder>` holds content not designed yet. `<wf-note>` records a decision or an open question for the reviewer.

Done when every state cell from step 5 of the process is on a page or in a note saying why it cannot happen.

## 4. Check it

Open every page in the browser and wait for `html[data-fab-ready]`. Then:

1. Read `window.fabricator.diagnostics`: it lists unknown tags (with the closest name), unknown attributes, bad values and broken JSON. A failed component shows a red box in its place. Fix each one.
2. Look at it with `?frames=390,1280` (phone and desktop side by side), with `?theme=dark`, and with `?fidelity=low` (greyscale, to judge structure).
3. Click every `wf-open`, `wf-toast` and link in the flow.

Done when diagnostics hold no errors on any page, every action does what the flow says, and you have looked at each page at both widths. Report what you didn't open.

## Moving to code

The markup maps one to one: `<fab-button variant="outline">` → `<Button variant="outline">`, `class` → `className`, JSON → JavaScript values, `wf-*` → state and handlers, `data-look` → `defineTheme` in `fabricator.theme.ts`. Install the components with the CLI and keep the structure.

## Limits

- Data Table columns, chart formatters and other function props need code; their wireframe shows data through JSON or a placeholder.
- `<track>` captions load only from the page's own origin.
- For a page opened from disk (`file://`) or offline, load `fabricator.standalone.js` as a classic script with `fabricator.css` beside it.
