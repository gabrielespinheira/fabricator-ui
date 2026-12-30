# App Shell

The frame an app lives in, and the one part of a product every screen depends on. It starts small on purpose: an inset sidebar, the page's title in the header, and on phones a bottom bar for the main places beside a header toggle that slides the sidebar in from the left. Everything else (a breadcrumb, header actions, panels, a status bar, a reorderable sidebar) is a part you add when the product needs it. Adapt it by composing its primitives: they already handle phones, tablets, focus, shortcuts, resizing, saved layout and desktop windows, and each of those depends on the parts being where the shell expects them. The frame's code is in [recipes/app-shell.md](recipes/app-shell.md), and complete sidebars, right panels and tab strips are in [recipes/app-shell-parts.md](recipes/app-shell-parts.md). Props are in the docs: `/docs/components/app-shell.md` for the shell, then `/docs/components/sidebar.md`, `/docs/app-shell/panel.md` and `/docs/components/tab-strip.md` for the three parts that vary most, and `header`, `main`, `bottom-nav` and `titlebar` under `/docs/app-shell/`.

## Contents

[The structure](#the-structure) · [What breaks it](#what-breaks-it) · [Design the frame from the product](#design-the-frame-from-the-product) · [The sidebar](#the-sidebar) · [The header](#the-header) · [The right panel](#panels) · [Tab strips](#tab-strips) · [Phone navigation](#phone-navigation) · [Pages and routes](#pages-and-routes) · [Responsive and desktop](#responsive-and-desktop) · [Look](#look) · [Changing a shell that exists](#changing-a-shell-that-exists)

## The structure

```text
AppShell                       one per app, in the root layout, never remounted
├── Sidebar                    before the main column; AppNav and friends inside
├── AppShellPanel side="left"  optional: a list that belongs beside the page
├── AppShellMain               exactly one on screen
│   ├── TabStrip               optional, above or below the header
│   ├── AppShellHeader         the page's title; breadcrumb, actions, panel trigger when added
│   ├── AppShellContent        exactly one: the only page scroller
│   │   └── AppShellPageTitle  the h1
│   ├── AppNavBottomBar        phones: tabs, search; last in AppShellMain
│   └── AppShellBottomBar      optional: a page's own actions in the phone bar
├── AppShellPanel              optional, right by default
│   ├── AppShellPanelHeader    Back, Tabs or Title (or a TabStrip), Expand, Close, in that order
│   ├── AppShellPanelContent   the only scroller; AppShellPanelSection per topic
│   │   (or AppShellPanelView) one per view, when the panel has views
│   └── AppShellPanelFooter    optional: the panel's action or a composer
└── AppShellStatusBar          optional, last
titlebar={<AppShellTitlebar/>} a prop of AppShell: a row over sidebar and main
```

Three facts explain the rules:

1. **Layout is by direct children and order.** `Sidebar`, `AppShellMain`, `AppShellPanel` and `AppShellStatusBar` are siblings in the DOM, in that order. A component or a fragment that renders one of them is fine; an element around it is not.
2. **The shell provides the context.** `AppShell` already is the `SidebarProvider`, and `AppShellMain` already is the `SidebarInset`. `useAppShell`, `useShellPanel`, `useShellShortcut`, `useSidebar`, App Nav, Workspace Switcher and User Menu work only below it, in client components.
3. **It measures itself.** Phone, tablet and desktop are the shell's own width (768 and 1024px), panels dock while the main column keeps 520px, and everything it remembers is saved under `storageKey`.

## What breaks it

None of these throws or logs. Most look right at one width and wrong at another.

| Mistake                                                                     | What happens                                                                                                                                                            | Instead                                                                                                                     |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| A `div` around `Sidebar`, `AppShellMain` or a panel                         | The inset card, its corners and its margins disappear; the status bar runs under the sidebar                                                                            | Make them siblings; put the wrapper inside                                                                                  |
| `SidebarProvider` or `SidebarInset` added inside                            | The sidebar and the shell keep two states; the status bar loses its start                                                                                               | `AppShell` takes the provider's props                                                                                       |
| `AppShellMain` before `Sidebar`                                             | The page starts under the sidebar                                                                                                                                       | Sidebar first                                                                                                               |
| A panel inside `AppShellMain` or `AppShellContent`                          | It stacks under the page; its trigger lands off screen                                                                                                                  | A sibling after `AppShellMain`                                                                                              |
| A right panel placed before `AppShellMain`, or a left one after             | The toggle lands off screen                                                                                                                                             | Order follows `side`                                                                                                        |
| `AppShellStatusBar` inside `AppShellMain`                                   | It covers the page, shifted by the sidebar's width                                                                                                                      | Last in `AppShell`                                                                                                          |
| A wrapper between `AppShellMain` and `AppShellContent`                      | Nothing scrolls, the page's end and the bottom nav are cut off                                                                                                          | Direct child; wrap inside the content                                                                                       |
| `AppShellHeader` inside `AppShellContent`                                   | It scrolls away and loses its edge                                                                                                                                      | Above it                                                                                                                    |
| A second `AppShellContent`, or `h-screen` and `overflow-auto` around a page | Two scrollbars, a header that never learns the page scrolled                                                                                                            | One scroller. Only a page split in panes takes it over: `className="overflow-hidden"` on the content, and panes that scroll |
| A shell inside a shell for a section                                        | Two sidebars, two sets of shortcuts                                                                                                                                     | Swap the groups ([The sidebar](#the-sidebar))                                                                               |
| `AppShell` rendered by each page                                            | The sidebar remounts and flashes, panels forget                                                                                                                         | One in the root layout                                                                                                      |
| `renderLink` missing on App Nav                                             | Every click reloads the page; in older copies rows also lose their icon and badge, as with a link that has children                                                     | `renderLink={(item) => <Link href={item.href ?? "/"} />}`                                                                   |
| An `AppShellPageTitle` that a width hides, or two of them                   | The header takes it for scrolled away and shows the wrong page's name                                                                                                   | One, always displayed; move it to the pane that shows                                                                       |
| A trigger for a panel the page doesn't render                               | A button that does nothing                                                                                                                                              | Render them together                                                                                                        |
| A right panel's trigger anywhere but last in its row                        | It jumps when the panel opens                                                                                                                                           | Last, in the top row                                                                                                        |
| Two panels open on one side                                                 | They dock without counting each other and leave the page about 160px at 1280; the pinned trigger of one sits on the other's header and takes the close button from both | One panel a side ([Panels](#panels))                                                                                        |
| A `div` around a panel's header, body or footer                             | The body stops scrolling and the footer leaves the screen                                                                                                               | Direct children of `AppShellPanel`                                                                                          |
| Padding on `AppShellPanelContent` around `AppShellPanelSection`s            | The sections' text sits further in than the panel's title                                                                                                               | Sections pad themselves; pad the content only when it has none                                                              |
| `AppShellPanelContent` in a panel with `views`                              | It shows under every view, and two bodies share the height                                                                                                              | An `AppShellPanelView` per view                                                                                             |
| State kept inside a panel                                                   | Lost when the panel changes from docked to sheet to drawer                                                                                                              | State above the panel                                                                                                       |
| `--background` set on the shell, or a background on a part                  | Parts read different planes                                                                                                                                             | `--app-shell-frame`, `--app-shell-main`, `--app-shell-panel`                                                                |

[probe.js](probe.js) reports those a page can show as `shellProblems`. Run it at 1440 and 390 after any change to the frame: an empty list is the check, because the eye misses them.

## Design the frame from the product

Decide from what people do, in this order.

1. **What do they switch between?** Places in the product become sidebar items; several organizations become a `WorkspaceSwitcher`; several open documents become a `TabStrip`; views of one thing stay in the page as `Tabs`.
2. **What do they make?** Their own things (projects, channels, boards) become groups of their own, from data, with a create action in the group's label.
3. **What stays open beside the work?** Details, comments, an inspector, tools: a right panel, in one of its [shapes](#panels). A list they pick from while reading: two panes of the main column, so the panel is free for context.
4. **What is true of the whole workspace all the time?** Sync, branch, environment, connection: the status bar. Nothing: no status bar.
5. **How many hours a day?** All day: resizable, peek, shortcuts, customizable order. Now and then: a fixed sidebar with labels.
6. **How do they get around on a phone?** Pick the pattern in [Phone navigation](#phone-navigation) before ordering the sidebar: the tabs are the places people reach for first.

| Product                              | Sidebar                                                           | Top                                 | Beside                                                                            | Phones                                      | Extras                           |
| ------------------------------------ | ----------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------- |
| SaaS admin, dashboard                | `icon` rail; switcher, search, 5 to 7 items, settings last        | Breadcrumb, actions                 | Details panel where a page needs one                                              | Bar and sidebar                             |                                  |
| Agents, assistants with tools        | Threads with search, status and age; `limit` per group            | `TabStrip` of sessions, or a title  | Tools in tabs: browser, terminal, changes, with Expand                            | Sidebar only                                | A spinner where a thread runs    |
| Queue: inbox, support, approvals     | `icon` rail; queues with counts                                   | Breadcrumb, filters in the page     | List and open item as two panes of the page; the customer or the rules in a panel | Bar and sidebar, the busiest queues as tabs | Shortcuts to act and advance     |
| Editor, IDE, design tool             | `offcanvas` with `peek="hover"`, or a `FileTree` in it            | `TabStrip` above the header         | Inspector with `views`, triggers in the tab row                                   | Sidebar only                                | Status bar, compact, snappy      |
| Chat                                 | Conversations as a data group, newest first, create in the header | Conversation title, model           | Sources or artifacts panel                                                        | Sidebar only                                | `AppShellContent` without a size |
| Operations, monitoring               | `icon` rail, closed                                               | Environment in the header           | Incident panel                                                                    | Bar and sidebar                             | Status bar with "Live"           |
| Settings, admin area                 | The same sidebar, its sections in a `SubSidebar`                  | Breadcrumb                          | None                                                                              | The app's                                   | `size="sm"`                      |
| Onboarding, checkout, a focused flow | None; `AppShellHeader trigger="never"`, or outside the shell      | A way out                           | None                                                                              | None                                        |                                  |
| Desktop app                          | `offcanvas`, translucent frame                                    | Tabs in the main column or titlebar | Panels                                                                            | The app's                                   | `window`, `createLocalStorage()` |
| Mobile-first                         | In the sidebar                                                    | Current page only                   | Swap                                                                              | Bar and sidebar                             | `app-shell-05`                   |

Start from the closest `app-shell-01` to `-05`, or the options at `/app-shell`, which install `components/app-shell-layout.tsx` with the choices made. That file is yours to edit.

## The sidebar

From top to bottom: identity (`WorkspaceSwitcher`, or a product mark), the toggle (`SidebarTrigger`), search, navigation (`AppNav`), then what belongs to the account (usage, `UserMenu`). `SidebarHeader` and `SidebarFooter` stay put, `SidebarContent` scrolls, `SidebarRail` drags to resize.

- **The toggle goes in `SidebarHeader`.** `AppShellHeader` shows one only while the sidebar is collapsed or on phones, so without it the expanded sidebar closes only by ⌘B or its edge.
- **Navigation is a pure function of the product:** `getNavigation({ role, plan, counts, projects })` returns `AppNavGroup[]`. Permissions leave items out, counts become `badge`, data becomes items. The same groups feed the sidebar, the bottom nav, breadcrumbs (`getNavPath`) and the palette, and React Native. Keep it in a client file: icons are components and can't cross from a server component as props.
- **Ids are permanent and unique** across groups and items. Saved order, pins and open groups are stored by them, so derive them from records, never from position or label.
- **The current page is found by path:** the longest `href` or `match.prefixes` wins. `match: { exact: true }` on Home. A section whose pages live elsewhere lists them in `prefixes`. A detail page lights its list without doing anything.
- **Order:** what is used most first; their own things in their own group; settings and help last, in a group without a label. Five to seven items before the first label.
- **What it holds decides its shape.** Places: `AppNav` groups. Conversations or runs: search and create in the header, one group with descriptions, statuses and a `limit`. Files: a `FileTree`. Several of these: `Tabs` in the header with a `SidebarContent` per view. Code for each: [recipes/app-shell-parts.md](recipes/app-shell-parts.md#threads-sidebar).
- **A page with its own list** (mail, cases, settings sections) writes a `SubSidebar` before its `AppShellHeader`: `SubSidebarHeader`, then a `SidebarContent` with the rows. It takes the place of the app's rows while the page is mounted, and the header and footer stay. Pass `mobile="page"` while nothing is open and `"sidebar"` once a record is, give the record's header a back button on phones, and pass `hasSubSidebar` to `AppShell` from the route so its place is held. A few fixed children are nested rows instead; a list compared with the record all day on wide screens is a start panel. Props: `/docs/components/sidebar.md`.
- **Rows:** an icon and one or two words, sentence case. A count only when it asks for something. Give every row of a group an icon or none, never a mix.
- **`status` replaces the icon.** `unread`, `active` and `idle` draw a dot in the icon column, on rows without an icon. The other rows keep the column, so labels line up. With icons, use `badge`.
- **Second line:** `description` says what a row is doing or who has it. Use it for conversations and runs, never for places.
- **Row's end:** `renderBadge` puts an element where the badge goes: a `Spinner` while it runs, an `Avatar`, a check. Return `item.badge` for the rest. Reach for custom markup only when a row differs all the way through.
- **Row actions** go in `actions` (rename, archive, then `destructive` with `separatorBefore`); a group's create button goes in the group's `actions`.
- **Their own arrangement** is opt-in, for products people shape over months of daily use: `reorderable` groups, `customizable` with `AppNavCustomize`, one `preferences` value stored per person and read back with `parseNavPreferences`. Leave it off otherwise; the shell never turns it on.
- **A section with its own navigation** (settings, a project's admin) swaps the groups by path, with a row back as the first group and a `key` per set. The frame, the switcher and the account stay.
- **Two levels** are `children`. A third means a page with `Tabs`, or a panel.
- **Anything custom** composes the same parts: `SidebarGroup` > `SidebarGroupLabel` + `SidebarGroupContent` > `SidebarMenu` > `SidebarMenuItem` > `SidebarMenuButton icon tooltip`. Search, a usage meter, a checklist, a promotion go in the header or the footer, not between groups. Hide what a rail can't hold with `group-data-[collapsible=icon]:hidden`.
- **Loading:** the frame, the switcher and the search are real at once. A group that waits for data takes `loading`, which draws its rows as placeholders until the first ones arrive.
- **Empty:** a data group with nothing takes `empty`, one line that says what to do next. Its label and its create action stay. Leave a group out of the data when the person can't fill it.
- **Long:** `limit` shows the first rows with Show more, and always the open one, so one long group never pushes the others out of view.

| `collapsible` | For                                    | Collapsed                                                                                                        |
| ------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `offcanvas`   | Content first, desktop apps, editors   | Gone; `peek="hover"` brings it back as a card                                                                    |
| `icon`        | Products people hop around in; tablets | A 48px rail with tooltips. Every top-level row needs its own icon: a group of identical ones is unreadable there |
| `none`        | A short, constant list                 | Doesn't collapse                                                                                                 |

Inside the shell the sidebar is always inset: the main column and the panels are cards on the frame, whatever `variant` the Sidebar is given. `variant` changes only a Sidebar used without a shell.

## The header

`AppShellHeader` is one row of fixed height that starts with the sidebar's toggle and the page's title. Add the rest only when the pages need it, each in its place:

| Add                     | When                                                           | Where                                                      |
| ----------------------- | -------------------------------------------------------------- | ---------------------------------------------------------- |
| `AppShellBreadcrumb`    | Pages nest: a record inside a list, a setting inside a section | In the title's place, with `AppShellPageTitle` in the page |
| `AppShellHeaderActions` | The page has actions of its own: create, share, export         | After the title or breadcrumb                              |
| `AppShellPanelTrigger`  | The page has a panel                                           | Last                                                       |
| `TabStrip`              | People keep several documents open                             | In the title's place, or a row above or below the header   |

- **The breadcrumb** is the page's place, current page last, real links, `renderLink` always. On phones it is the current page with a menu of its parents.
- **Actions are data,** not buttons dropped in the row: `actions` (icons with tooltips), one `primaryAction` with an icon, `menu` for the page. That is what lets phones fold them and put the primary in the bottom bar. `shortcut` registers the key and shows it.
- **What doesn't belong:** search and filters (the toolbar), tabs of the page (the page), status (the title or the status bar).
- **Tabs of documents** are a `TabStrip`: inside `AppShellHeader` in place of the breadcrumb, as a row above or below it in `AppShellMain`, or in `AppShellTitlebar` across the whole frame. Keep the tab state above them, so moving the row keeps the selection.
- `AppShellPageTitle` is the h1 in the content; the header shows it in the breadcrumb's place once it scrolls away. Its text is what both say, so a page shows exactly one at every width. In a split page it belongs to the open item, and to the list while nothing is open. Without a breadcrumb, the header's title says the page's name and the page needs no `AppShellPageTitle`.

## Panels

Something secondary that a person keeps open while working. A task with an end is a `Dialog` or a `Sheet`. Pick the shape from what the panel holds; the code for each is in [recipes/app-shell-parts.md](recipes/app-shell-parts.md#inspector).

| The panel holds                        | Shape                                                                                                 |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Facts about what's open                | `AppShellPanelContent` with an `AppShellPanelSection` per topic                                       |
| Two to four kinds of thing             | `views`, `AppShellPanelTabs`, an `AppShellPanelView` each                                             |
| One of those things, opened from a row | A view with a `parent`, and `AppShellPanelBack` in the header. One level; deeper is a page            |
| The row picked in a table              | `useShellPanel(id).setOpen(true)` on the row, `onOpenChange` to clear it, no trigger, `mobile="swap"` |
| Tools or files people open and close   | A `TabStrip` in the header, one `AppShellPanelContent` below                                          |
| A chat about the page                  | The messages in the body, the composer in `AppShellPanelFooter`                                       |

- **The header reads left to right:** where you are (Back, Tabs, Title or a `TabStrip`), at most two icon buttons, then `AppShellPanelExpand`, then `AppShellPanelClose`. The rest is a menu.
- **Sections** are a heading, its small `actions` and content. `collapsible` is for the long ones at the end. No cards inside a panel, and no separators: the headings and the space do that work.
- **The footer** holds the one action that's about the whole panel. With views, `view="files"` ties it to its own. A page's main action stays on the page, since a panel can be closed.
- **Expand** gives the panel the page's room and gives it back, for a diff, a preview or a terminal. The page keeps its scroll and drafts. A panel of facts doesn't need it.
- **Views carry an icon** (below 360px the tabs show icons alone) and, when it helps to choose, a `badge` count. Three short names fit at 400px.
- **`id` is a role,** not a record: `details`, `thread`, `inspector`. Open state, width and view are saved under it, so one id per role keeps a person's choice across records, and a different id means a different panel. Saved values beat `defaultOpen` and `defaultWidth` from then on.
- **The record is state above:** the URL or the page holds which one is open; the panel renders it, and an `Empty` when there is none.
- **From code:** `useShellPanel("details")` has `setOpen`, `toggle`, `reveal(view)` (shows a view), `select(view)` (toggles it, as an activity bar does) and `setExpanded`. `onOpenChange` and `onViewChange` on the panel hear every change, whatever made it. Never mirror the panel's open state in your own.
- **Anything floating starts closed** and doesn't save that it was opened, so a phone never opens on a drawer. What the page is about therefore never lives only in a panel: a left panel of threads is missing on a phone, and a conversation in a right panel leaves a tablet with a bare list. Reading and answering happen in the main column, split by a container query ([recipes/app-shell.md](recipes/app-shell.md#a-queue)); the panel holds what helps.
- **`mobile`:** `drawer` for details and filters, `swap` for a record opened from a table, `none` for what has another home on phones. A `swap` panel covers the page, so its header starts with a way back: `<AppShellPanelClose aria-label="Back to customers"><ArrowLeftIcon /></AppShellPanelClose>`, in place of the sidebar glyph it draws by default.
- **Widths:** 320 for details, 400 for a list and one item or a chat, 420 to 560 for code, a diff or a preview, with `maxWidth` to match. Floating, it is 384px at most until it's expanded. A panel docks while the page keeps 520px, else it floats; `minMainWidth` on `AppShell` moves that line for the whole product.
- **One panel a side.** What two would hold is one panel with `views` or tabs. When two must exist, one is `defaultOpen`, the top row has that one's trigger only, the other opens from what it belongs to and closes from inside, and 1280 is looked at with both open.
- **One shortcut each.** The right panel owns ⌘\; another gets its own or `null`.

## Tab strips

`TabStrip` is for what people open and close: documents, sessions, terminals. Views you decide on are `Tabs`, or a panel's `views`. Places are the sidebar. If nothing can be closed, it isn't a tab strip.

| Where                             | When                                                              |
| --------------------------------- | ----------------------------------------------------------------- |
| In `AppShellHeader`, as the title | The tab names the page. The panel's trigger stays last in the row |
| A row above `AppShellHeader`      | Each open document has a header of its own: a breadcrumb, actions |
| In `AppShellPanelHeader`          | The panel holds tools or files                                    |
| In `AppShellTitlebar`             | A desktop window whose tabs span the sidebar as well              |

- **Keep the state above the strip** with `useTabStripState`, and render from `state.tabs`. Ids are strings that say what they are (`file:src/a.ts`, `terminal:2`), so the list can be saved with `storage` and `storageKey`.
- **Opening** from a list is a preview (`open(id, { preview: true })`), which the next one replaces; a double click or an edit keeps it. A document that's already open is shown, never opened twice.
- **More than one kind** of tab: the plus opens a menu, `<DropdownMenuTrigger render={<TabStripNew />} />`, and `onNew` opens the usual kind for ⌘T.
- **Status** on the tab: `loading`, `dirty`, `error`, `waiting`. Closing a dirty tab asks first, in your `onClose`.
- **The page and the panel can each have a strip.** The one in the panel answers the shortcuts while focus is in it.
- **The URL follows the active tab** with `replace`, so Back moves through pages.
- **The last tab closed** leaves something to do: what was open before, or how to open one.
- Phones have no room for a strip of documents: show the current one and let the sidebar switch.

## Phone navigation

The bottom bar is the phone's main navigation, and the sidebar slides in from the left beside it. The two are independent: the header's toggle opens and closes the sidebar on phones whether or not the bar shows, and the bar only switches between its tabs. Pick one pattern from what people switch between:

| Pattern                   | When                                                                                                                                       | Write                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Bar and sidebar (default) | Three to five places people move between all day, and more that they visit now and then: a workspace, the account, the rest of the sidebar | `AppNavBottomBar` last in `AppShellMain`; three to five items `mobile: "tab"` |
| Sidebar only              | No fixed top places: a file tree, docs, conversations, a long list that is the navigation                                                  | `mobileNav="sidebar"` on `AppShell`, and no bar                               |

- **The tabs come from the sidebar.** Mark items `mobile: "tab"` at any depth, or the bar takes the first four top-level items with icons. Past five, the rest stay in the sidebar. Order the sidebar so the tabs are its first items.
- **The header's toggle is the way into the sidebar.** Keep `AppShellHeader`'s default `trigger`: on phones it always shows, so the switcher, the user menu and every other place stay one tap away. Don't hide it because the bar is there.
- **More is opt-in.** `<AppNavBottomBar more />` adds a More tab that opens the same sidebar, for apps whose people live one-handed in the bar. It is a second way in, never a replacement for the toggle.
- **Sidebar only** has no bar; the toggle opens the sidebar as in every pattern.
- **The sidebar always comes in from its side.** By default (`mobileSidebar="reveal"`) the page moves aside and shrinks to show it, with the page still in view at the edge; `"sheet"` slides it over the page. Never raise the sidebar from the bottom as a drawer: drawers are for panels and pickers.
- **What people act on there** (availability, an incident, offline) needs a second home in the bar or drawer patterns: a small control in the header, or the user menu.
- **Build the bar yourself** with `AppShellBottomNav` and `AppShellBottomNavItem`s (and `AppShellBottomNavMore` if wanted) when the tabs aren't sidebar destinations.

## Pages and routes

The frame must persist while pages bring their own header, actions and panel. A page can't put a panel beside `AppShellMain` from inside it, so the layout stops at the sidebar and **each page renders its column**:

- The root layout renders `AppShell`, the sidebar, `{children}` and the status bar.
- Each page renders a `PageFrame`, a fragment of `AppShellMain` (header, content, bottom nav) and, when it has one, its `AppShellPanel`.

A layout generated with the header inside it works while every page has the same header. Move to `PageFrame` with the first page that needs its own actions or panel.

- Route groups that have no frame (sign in, onboarding) sit outside the shell's layout.
- Route loading states render inside `AppShellContent`, with the page's real title; the sidebar and the header never reload.
- `AppShellContent size` is per page. A page that needs the full width leaves it out and pads itself.
- Server rendering: read the layout cookie into `defaultLayout` and the sidebar cookie into `defaultOpen`, so the first paint is right. `storageKey` is one per app, never per page. Apps without a server pass `storage={createLocalStorage()}`.

## Responsive and desktop

- **Phones:** navigation follows [Phone navigation](#phone-navigation). Panels are drawers or the screen, actions fold, the primary action joins the bar as a tinted button, the status bar hides. Tab `badge`s show on the bar. Pass `search={<BottomNavSearch />}` when the app's search is a main place. A page with its own actions (a selection, a cart, a checkout) renders `AppShellBottomBar` with `BottomNavAction`s while it shows, and the tabs come back when it leaves; never stack a second bar or a floating button. The shell pads the page's end clear of the bar, so add no `pb-20`.
- **Tablets:** 834px minus an open sidebar is a phone's column. Use `collapsible="icon"` and collapse it on entering that size ([recipes/app-shell.md](recipes/app-shell.md#tablets)).
- **Don't branch on `window.innerWidth`.** Use `useAppShell().size` for behaviour and container queries for layout.
- **Desktop windows:** pass `window` from `useDesktopWindow()` and let the same tree render. The shell owns traffic lights, insets, drag regions and the toggle; mark custom interactive parts in a top row `data-no-drag`.
- **React Native** shares the model and the names; parts and props differ where the docs page says so ([platforms.md](platforms.md#react-native)).
- **Shortcuts:** register with `useShellShortcut`, never a `keydown` listener. Give `webKeys` for what browsers keep.

## Look

The planes are the depth, in three layers:

1. **The base:** the frame, painted once by `AppShell` itself. The sidebar, the titlebar and the status bar are see-through on it, solid window or glass.
2. **The cards:** the main column and the side panels, a step lighter, each with its own surface.
3. **What floats:** a peeking sidebar, a phone's sheet, the bottom bar, menus. Each has its own surface, because the page is under it.

Never give a part of the base a background, and set `--app-shell-frame` on `AppShell`, not on `Sidebar`. Change the look in this order:

1. The project's surface tint and brand ([setup/theming.md](setup/theming.md)).
2. The shell's tokens, in its `style`: `--app-shell-frame`, `--app-shell-main`, `--app-shell-panel`, `--app-shell-card-shadow`, with a surface or a shadow.
3. The density of a region.

Parts keep their own heights, borders, corners, hover and z-index. Custom rows use the sidebar's parts rather than styled links, so the gliding highlight, the rail and the keyboard keep working.

## Changing a shell that exists

1. Find the one `AppShell`. Read the layout, the navigation source and one page; draw its tree against [the structure](#the-structure).
2. Capture it first at 1440 with panels open and closed, 1440 collapsed, 834 and 390 with the sidebar open ([refine.md](refine.md)). Run the probe.
3. Change the smallest layer that does it: data (groups, actions, views), then a prop, then composition of parts, then tokens. The component's source is the last resort, in package mode never.
4. Keep every `id`, `storageKey` and shortcut that people's saved state depends on. Renaming one resets it for everybody; say so if it has to happen.
5. Check again with the same shots, the probe empty at 1440 and 390, the keyboard (⌘B, ⌘\, F6, arrows in the sidebar, Escape in a drawer), a reload (layout kept), a route change (the sidebar doesn't remount, the active row moves) and every role.
