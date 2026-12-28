# Loading without layout shift

The rule behind all of it: the layout is settled before the data arrives, everything already known renders at once, and each part that waits holds the exact space its content will take. This file builds it with each framework's own tools; the other states are in [states.md](../states.md).

## Contents

- Choosing the indicator
- What the components already do
- Next.js
- React
- Data
- React Native
- Checks

---

## Choosing the indicator

| Waiting for                        | Show                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------- |
| The first data of a page or region | One `Skeleton` filling each card's content area, or one per row         |
| New data for what is on screen     | The current content, dimmed                                             |
| The result of an action            | The result at once when it can be undone; else the `Button`'s `loading` |
| Work of known length               | `Progress` with words: "Importing 240 of 1,200 rows"                    |
| Text being written                 | `motion-shimmer` text, then the text streaming in                       |
| An image, a map, a video           | Its `AspectRatio` box until it loads                                    |
| Under about 300ms                  | Nothing                                                                 |

## What the components already do

- `Skeleton` is the hover fill with a slow pulse. Use it as one block filling a box whose size is settled: a card's content area at its set height or `min-h-*`, a stat card's value area, a list or table row at the row height, a whole card in a grid of cards. Don't build placeholders from text bars, avatar circles or badge pills; real text wraps and names vary, so they shift when the content lands.
- `Button` takes `loading`: its label hides in place and a `Spinner` sits over it, so the button keeps its width, its focus and its neighbours, and a press does nothing. Leave the label as it is; "Save" turning into "Saving…" has two widths. A status beside a title that must change its word keeps the room of its longest one: check it at phone width, where the title wraps. The same holds for every component with a wait of its own: pass its `loading` (or `pending`, or a status) rather than drawing a spinner beside it.
- Charts take `loading`: the plot, the legend and the list keep their size, the drawing dims while new data is on the way, `aria-busy` is set, and the `empty` message shows only once loading is over. Use it for the first load too, with the same `config`: a skeleton fills the plot and the legend takes its room from the names in `config`.
- `DataTable` draws skeleton rows when it has none, and a thin shimmering bar over the rows it has while it refreshes. With a loader, rows not loaded yet are skeleton rows in their place, so the scroll never changes length.
- Shimmering text is the `motion-shimmer` utility ("Thinking…", "Saving draft…"): one glint at one pace on any line, timed by the motion speed. `shimmer` from the Fabricator foundations still works, but its sweep speeds up on long lines.
- `McpApp` can't know its page's height before the page says it, so pass `initialHeight` when you do.
- `Spinner` on its own goes in a control you build yourself, over what it covers, which keeps its place at `opacity-0`. `Progress` is for work of known length.

## Next.js

- Keep the App Shell in the layout, so navigating swaps only the page and the frame never reloads.
- A route's `loading.tsx` renders the page's real title, toolbar and card headers, with one skeleton block filling each card's content area.
- Wrap each region that waits in its own `Suspense` boundary, with that region's skeleton as the fallback, so the page streams region by region. Put neighbouring cards of one row under one boundary, so the row appears at once.
- Fetch on the server whatever can be fetched there: it arrives with the HTML and needs no skeleton.
- The HTML is the first state people see. Choose between a phone and a desktop layout with container or media queries, not from the window's size in JavaScript, which the server doesn't know: the page would open in one layout and jump to the other.
- Fade skeletons in after about 300ms (an animation delay with the skeleton starting invisible), so a fast response never flashes a placeholder.
- Images: `next/image` with its width and height, or `fill` inside an `AspectRatio`, and `placeholder="blur"` for photos. Fonts: `next/font`, so text doesn't reflow when the typeface loads. Links prefetch, so most navigations show no loading at all.
- Read the URL's period and filters inside a `Suspense` boundary, as Next.js requires for search params on statically rendered pages.

## React

- Changes to what is already on screen (a period, a filter, a tab) run in a transition (`useTransition`): the current view stays, marked pending, while the next one prepares. Never let them fall back to a skeleton.
- Search as you type defers its results (`useDeferredValue`), so the list doesn't blank between keystrokes.
- Quick, reversible actions (toggle, rename, reorder, add a row) show their result at once (`useOptimistic`) and roll back with an error toast if the server refuses.
- Give the pending flag to the button that started it: `<Button loading={isPending}>Save changes</Button>`.

## Data

- Keep the previous result while refetching (the query library's keep-previous-data option, or the last value held in state), so only the very first load is a skeleton.
- Distinguish "loading" from "empty": `undefined` means waiting, an empty array means nothing to show. `Empty` and a chart's empty message wait for the second.
- Append "load more" rows below; hold live rows behind a "3 new" button rather than inserting them above what someone is reading.

## React Native

- The same components and rules. List rows keep a fixed height (give the list its item layout when rows are uniform), images a fixed size, and the screen's header and tab bar never unmount between screens.

## Checks

Record it with [shift.md](../shift.md): every page on a slow connection with the cache off, at phone and desktop widths, then its main flows. After the first paint nothing moves except placeholders filling in, the layout-shift score stays under 0.1, and no control moves before it is pressed. On a fast connection no skeleton flashes. Changing the period or a filter keeps the content, dims it and updates it in place.
