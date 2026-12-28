# Component groups

The [seven groups](plans/component-groups-2026-12.md) order the docs, gallery and demo explorers. The source of truth is `apps/web/lib/component-groups.ts`. Each page belongs to one group. Surfaces only show entries they can open.

| Group         | Use for                                                           | Examples                                                                            |
| ------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Basics**    | Reusable controls and building blocks                             | Button, Dropdown Menu, Tabs, Table, Scroll Area, Text                               |
| **App Shell** | The app frame and its navigation, account and appearance controls | App Shell, App Nav, Sidebar, Tab Strip, Theme Toggle, User Menu, Workspace Switcher |
| **Layout**    | Containers, page navigation, overlays and feedback                | Card, Breadcrumb, Dialog, Empty, Skeleton, Toast                                    |
| **Forms**     | Inputs, labels, pickers and specialized actions                   | Input, Label, Radio Group, Slider, Switch, Textarea, Date Picker                    |
| **Charts**    | Visual comparisons and measurements                               | Area Chart, Delta, Segmented Meter, Treemap                                         |
| **AI**        | Conversations and agent workflows                                 | Message, Chat Input, Model Picker, Tool Call                                        |
| **Advanced**  | Specialized tools, media and rendering                            | Data Table, Folder, Device, Kanban, Record View, Video Player                       |

## Choosing a group

Start with the closest neighbour in `GROUP_BY_SLUG`. Input and Input Group both belong in Forms. Card groups content in Layout. A Spinner fits inside a control, while Skeleton and Empty stand in for a region of the layout. Table is a basic element, while Data Table adds filtering, sorting and editing. General components used in conversations keep their own group.

The docs and demo sidebars use `apps/web/lib/component-explorer.ts`. App Shell links to its overview. Below it, its companion components and its area pages share one order, `APP_SHELL_ORDER` in `component-groups.ts`: Sidebar, Right Panel and Tab Strip first, because they differ most between products. A component that only works with another sits under it, in the order `COMPANIONS` gives in `component-groups.ts`: Record View under Kanban, and Canvas's four kits, then its four parts, under Canvas. They come before the topic references, and flat directories keep them right after their parent. Other components sort by title. The docs use the same order for pagination. Counts include the overview and nested components once each and exclude reference pages.

Blueprint is an item without a component page: it is documented with the loader on `/docs/foundations/loader#blueprint`, and `/docs/components/blueprint` redirects there. It keeps its Advanced group in `GROUP_BY_SLUG` (in the compatibility block) so the demo explorers still list it.

Typography is a foundation, on `/docs/foundations/typography`, and no component group lists it. The `text` item, which sets the type scale on any text, is a Basics component on `/docs/components/text`. Keep foundations in their owning guides.

The React explorer and Tauri mobile use the same generated catalog. Compatibility `form` maps to Forms and native `sounds` to Layout. Neither adds a component page. Blocks have a separate gallery.

## Adding a component

1. Add its slug to `GROUP_BY_SLUG` in `apps/web/lib/component-groups.ts`, under its group's comment. The slug is the docs page slug, which is the registry item name.
2. Add its homepage card to `app/(app)/(root)/_components/catalog.tsx` with a card height, unless it is one of the kinds the homepage leaves out ([WEBSITE.md](WEBSITE.md#homepage)).
3. Write its one docs page, `content/docs/components/<slug>.mdx`. The folder's `meta.json` lists every page (`"..."`), so the command menu and the sidebar pick it up.
4. Add it to the agent skill's catalogue, `skills/fabricator/components.md`, under the need it answers: when to reach for it and what is worth knowing.
5. Give it a React Native demo, `examples/native/<slug>-example.tsx`, or a dated `kind: "component"` deferral in `registry/native/parity-exceptions.json`, and regenerate the demo app's catalog: the demo's Metro does it on save, or run `bun run registry:native` in `apps/web`. The app lists it in its group under its docs title either way.
6. Run `bun run test`. `lib/skill-catalog.test.ts` fails for a documented component the skill doesn't name. `getComponentGroup` throws `UngroupedComponentError` for a page without a group, `lib/explorer-coverage.test.ts` fails while a published native component isn't browsable in a known group or a web component has neither a native demo nor a deferral, and `scripts/native-explorer-index.test.ts` fails while the demo app's catalog is stale.

## Changing the groups

Adding, removing, renaming or reordering one changes every surface at once, so it needs a plan in `docs/plans/` first. When it happens, the change touches:

- `COMPONENT_GROUPS` and the slugs in `apps/web/lib/component-groups.ts`, with `component-groups.test.ts`.
- The group icons in `apps/web/lib/explorer-icons.ts`, `demos/react/src/app.tsx` and `demos/react-native/src/nav.ts`. Update summaries in `apps/web/lib/docs-overview.ts`.
- The navigation IDs in `apps/web/lib/component-explorer.ts`. Saved navigation preferences store them, so they never change on a rename (`Layout` keeps `group-navigation-layout` and `AI` keeps `group-ai-chat`). A new group gets a new ID.
- The group headings and links in `apps/web/public/llms.txt`. Run `bun run --cwd apps/web html:build` after `bun run registry:build` to regenerate the offline HTML reference.
- This file, the root [`DESIGN.md`](../DESIGN.md) if its "Choosing a component" table moves, and a section in the unreleased changelog page.

## Done when

- [ ] The component has a group in `GROUP_BY_SLUG` that follows the order above, and `bun run test` passes.
- [ ] It appears under that group in the desktop explorer, and the React Native demo when it has a native version. In the docs sidebar, App Shell and Advanced references appear under their owning rows.
