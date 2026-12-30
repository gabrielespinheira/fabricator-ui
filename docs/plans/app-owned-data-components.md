# Data components you can use whole or take apart

Status: built on 30 December 2026, awaiting review and release. The one acceptance row still open is Relay's own move to these components, which needs a release

Event Calendar, Resource Timeline, Data Table, Properties, Kanban and Record View.

## Goal and scope

Each of these components should work from one line, and let an app change anything about it without losing the rest: a word, an action, one piece, the layout, or the whole interface. **Our behavior is a default, never a rule.** A clinic, a rental company and an issue tracker should be able to build three very different products from the same parts, and write code only for what makes them different.

**Done means**

1. Every default behavior, word and piece can be changed through a public API, and the component's page says how.
2. Our own assembled component uses only parts an app can import. If our default needs it, an app can have it.
3. Three unrelated example products are built from the npm package with no ejected file, no private import and no CSS aimed at our internals.
4. Relay can delete its forked calendar (about 5,000 lines) and run its board on our components without patches.

**In scope**

- The bugs found while checking Relay's feedback of 29 December 2026.
- One way to compose, shared by all six components, on web and React Native together (contract 9).
- What Relay asked for (43 requests), built on that: its own forms and menus, permissions, messages, server ids, language, dropping items into a calendar, property definitions as table columns, a filter builder, grouped rows, a resizable record panel.

This delivers what [kanban.md](kanban.md) promised and left open: labels, card archive, deleting a column with cards, several sorts, and one property model shared with Data Table (its D10). It also takes over three proposals of [composable-components.md](composable-components.md): Kanban's card footer, the one-line Data Table, and scheduling from outside the calendar. The rest of that plan, recipes and agent guidance for the whole library, stays there.

**Out of scope**

| Left out                                            | Why                                                                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Quarter and year in Resource Timeline               | Relay isn't bringing Roadmap back (decision 3)                                                                             |
| Table groups loaded from a server                   | A separate problem: paging inside each group. Grouping starts with rows already in memory                                  |
| Translation files and right-to-left layout          | We ship English. The app supplies other languages                                                                          |
| `var()`, `color-mix()` and named colours everywhere | React Native can't read them, and we can't derive a tint from them. They stay web-only, where a component only draws a dot |
| Replacing the grid engines                          | FullCalendar and the native calendar engine draw their own cells. An app changes what goes in a cell, not the grid itself  |
| Changing Relay's code                               | Another repository. It follows each release and needs its own go-ahead                                                     |

## Decisions

The first four are settled. Approving this plan approves the rest.

| #   | Topic                      | Decision                                                                                                                                                                                                          | State    |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Empty values in a sort     | Last in both directions, as the new default. `emptyValues: "first"` brings them to the top                                                                                                                        | Settled  |
| 2   | Translation                | One labels and locale system for the whole library, applied to these six first                                                                                                                                    | Settled  |
| 3   | Quarter and year           | Skipped                                                                                                                                                                                                           | Settled  |
| 4   | Composition                | A complete component by default, made of parts, where each project can change any behavior or label and reuse the rest                                                                                            | Settled  |
| 5   | How behavior changes       | **One list of commands per component,** as Canvas already has. Menus, bars, keys, gestures and an app's own buttons all run it. This replaces the separate permission, menu and form callbacks of the first draft | Proposed |
| 6   | How layout changes         | Each component gets a bare `…Root` that draws nothing by itself. Today's component stays, and becomes a short assembly of public parts                                                                            | Proposed |
| 7   | How one piece changes      | A render function for what repeats (an event, a row, a cell, a card). A child part for what appears once (a form, a header, an empty state)                                                                       | Proposed |
| 8   | Logic without interface    | Every interactive part has a public hook with its state and actions, so a custom form keeps our date, conflict and saving logic                                                                                   | Proposed |
| 9   | Where language is set      | `locale` and `labels` props on `FabricatorRoot`, beside `network`. Not a theme field, so contract 11 doesn't change                                                                                               | Proposed |
| 10  | Property columns in tables | A separate item, so a plain table doesn't load the property editors                                                                                                                                               | Proposed |
| 11  | Filter builder             | A new published component, `filter-builder`, in the Advanced group                                                                                                                                                | Proposed |
| 12  | Dragging into a calendar   | Pointer drag on web, and placing an item by keyboard or tap everywhere. Dragging from another list on React Native gets a dated parity exception                                                                  | Proposed |
| 13  | Existing props             | All kept. `canMove`, `canDelete`, `editable`, `onEventOpen`, `getCardActions` and the rest feed the default commands                                                                                              | Proposed |

**Why commands.** Canvas already ships this model, documented on [its commands page](../../apps/web/content/docs/advanced/canvas/commands.mdx): a list with ids, labels, keys and what each one does, which an app can filter, replace or extend. Separate callbacks would need about nine new props across these components (`canChangeCard`, `getCardMenu`, `onEventDraft`, `onEventEdit` and so on), and each new behavior would need another. One list covers all of them, and people learn it once.

## What is closed today

Read on 29 December 2026 on `next` (0.14.0). _Reproduced_ means a script ran the built package and showed it.

| Component             | Already open                                                                         | Closed                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Event Calendar**    | Header parts, the event chip, a controller hook, FullCalendar's options              | The event menu, details, quick form, full form and dialogs are always added by the root, even with your own children. The form holds its eight fields in private state, so adding "Guests" means rewriting about 330 lines. Shortcuts are all on or all off. Empty and error states are fixed. Children of `EventCalendarContent` are dropped without a warning (_reproduced_) |
| **Resource Timeline** | Header parts, what a bar shows, `canDrop`, a controller hook                         | Everything above, plus resource rows and cells (text only), the time axis, and a fixed shortcut list                                                                                                                                                                                                                                                                           |
| **Data Table**        | Cells, toolbar, search, pagination, empty and error states, TanStack's state         | Rows, the column menu, the settings panel, the footer and every editor. A column's own `header` component is ignored without a warning and the column's id shows instead (_reproduced_). There is no one-line version: it takes a hook and two components                                                                                                                      |
| **Properties**        | An app's own types, `renderValue` and `renderEditor` per list, rows without settings | The settings panel, with every row and sub-panel in one component. The manager's rows. The built-in editors can't be reused on their own, so a custom editor can't start from our date picker                                                                                                                                                                                  |
| **Kanban**            | Toolbar parts, the whole card, app items in menus, a controller hook                 | Messages and the selection bar are added even with your own children (_reproduced_). `renderCard` replaces the whole face, and the title link goes with it. Column headers, the built-in menu items and keys are fixed                                                                                                                                                         |
| **Record View**       | Sections, extra actions, an aside, a cover                                           | The header's own buttons and their order, the panel's width, the loading, missing and error content                                                                                                                                                                                                                                                                            |

Three patterns explain most of it: behavior written inside the interface (about 25 places open the event form directly), roots that add pieces you can't refuse, and parts that hold their logic in private state.

## The bugs

_Reproduced_ means a script ran our code and showed it. _Read_ means the code says so, and its regression test has to prove it before the fix.

| What someone hits                                                                                                                                                                                                       | Cause                                                                                                                                                                                                                                                      | Where                      | Proof      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---------- |
| **Dates are a day off.** In São Paulo a stored `2026-12-29` shows as Dec 28 and the filter "is Dec 29" misses it, in the table and in Kanban's saved filters. In Tokyo, picking Dec 29 saves `2026-12-28T15:00:00.000Z` | `toTimestamp` in [data-table-model.ts](../../apps/web/registry/fabricator/shared/lib/data-table-model.ts) reads a date as midnight UTC; `toDateValue` in [data-table.tsx](../../apps/web/registry/fabricator/shared/ui/data-table.tsx) saves a UTC instant | Reading: both. Saving: web | Reproduced |
| **A column's own header is ignored** and its id shows                                                                                                                                                                   | `getColumnLabel` in [data-table.tsx](../../apps/web/registry/fabricator/shared/ui/data-table.tsx) and `getLabel` in the [native table](../../apps/web/registry/native/ui/data-table.tsx) accept only text                                                  | Both                       | Reproduced |
| **Custom choice types are missing** from Kanban's card menu and Group by                                                                                                                                                | [kanban-actions.tsx](../../apps/web/registry/fabricator/shared/ui/kanban-actions.tsx) and [kanban-toolbar.tsx](../../apps/web/registry/fabricator/shared/ui/kanban-toolbar.tsx) call `isChoiceProperty` without `board.types`                              | Web                        | Reproduced |
| **A failed save disappears** with its Retry when the next change starts                                                                                                                                                 | [use-kanban.ts](../../apps/web/registry/fabricator/shared/hooks/use-kanban.ts) keeps one failure and clears it on every submit                                                                                                                             | Both                       | Read       |
| **App-owned properties offer Duplicate**                                                                                                                                                                                | `isSystem` hides Delete but not Duplicate in [property-settings.tsx](../../apps/web/registry/fabricator/shared/ui/property-settings.tsx) and its [native version](../../apps/web/registry/native/lib/property-settings.tsx)                                | Both                       | Read       |
| **A date range can have a time on one end only**                                                                                                                                                                        | `write()` in [property-editor.tsx](../../apps/web/registry/fabricator/shared/ui/property-editor.tsx), repeated in native [properties.tsx](../../apps/web/registry/native/ui/properties.tsx)                                                                | Both                       | Read       |
| **Data Table adds an empty column** to hold its settings button                                                                                                                                                         | `withOptionsColumn` in [use-data-table.ts](../../apps/web/registry/fabricator/shared/hooks/use-data-table.ts); `DataTableSettings` isn't exported                                                                                                          | Web                        | Read       |
| **A board that loads in pages can never delete a column,** even an empty one                                                                                                                                            | `isEmpty` in [kanban-column.tsx](../../apps/web/registry/fabricator/shared/ui/kanban-column.tsx) is always false for paged boards                                                                                                                          | Web                        | Read       |
| **Empty values come first** when sorting ascending (decision 1)                                                                                                                                                         | `compareValues` in [data-table-model.ts](../../apps/web/registry/fabricator/shared/lib/data-table-model.ts), and Kanban's sort, which negates it                                                                                                           | Both                       | Reproduced |

## Expected behavior

### From one line to your own interface

Each step keeps everything from the step before. Nobody has to drop to the bottom to change something at the top.

| You want to change…  | You use                                          | You keep                                          |
| -------------------- | ------------------------------------------------ | ------------------------------------------------- |
| Nothing              | The component, with your data                    | Everything                                        |
| A word or a language | `labels`, `locale`                               | Everything                                        |
| What happens         | `commands`                                       | Layout, looks, focus, saving, Undo                |
| One piece            | A render function, or your own part in its place | Every other piece, and the behavior around yours  |
| The layout           | `…Root` with the parts you want, in any order    | Behavior, keyboard, and each part you place       |
| The whole interface  | The hooks                                        | Data, dates, recurrence, drag rules, saving, Undo |

_Every name below that doesn't exist today is a working name._

**1. Use it.**

```tsx
<EventCalendar events={events} onEventChange={save} />
<DataTable data={deals} columns={columns} onCellChange={save} />
```

**2. Change a word.**

```tsx
<EventCalendar labels={{ newEvent: "New booking", event: "booking" }} />
```

**3. Change what happens.** Turn a command off, replace it, wrap it, or add one. It changes everywhere at once: menu, keyboard, drag, details panel.

```tsx
<EventCalendar
  commands={{
    duplicate: false,
    edit: { run: ({ event }) => openBooking(event.id) },
    resize: { canRun: ({ event }) => !event.data?.isPaid },
    delete: {
      label: "Cancel booking",
      run: async ({ event, runDefault }) => {
        if (await askReason(event)) runDefault()
      },
    },
    checkIn: {
      label: "Check in",
      shortcut: "i",
      surfaces: ["event-menu", "event-details"],
      run: ({ event }) => checkIn(event.id),
    },
  }}
/>
```

**4. Change one piece.** Here, a Guests field in the event form. Title, times, repeat, conflicts, saving and Undo stay ours.

```tsx
;<EventCalendarEventForm>
  <EventFormTitle />
  <EventFormTimes />
  <GuestsField />
  <EventFormActions />
</EventCalendarEventForm>

function GuestsField() {
  const form = useEventForm<Booking>()
  return (
    <Field>
      <FieldLabel>Guests</FieldLabel>
      <PeoplePicker
        value={form.data?.guests ?? []}
        onValueChange={(guests) => form.setData({ ...form.data, guests })}
      />
    </Field>
  )
}
```

**5. Change the layout.** This is also the exact source of `<EventCalendar>`, which the docs show as the starting point:

```tsx
<EventCalendarRoot events={events} onEventChange={save}>
  <EventCalendarHeader />
  <EventCalendarContent />
  <EventCalendarDetails />
  <EventCalendarQuickCreate />
  <EventCalendarFormDialog />
  <EventCalendarScopeDialog />
  <EventCalendarShortcuts />
  <EventCalendarMessages />
</EventCalendarRoot>
```

Leave a line out and that piece is gone. Put your own in its place and it receives the same state. Without `EventCalendarShortcuts`, for example, the keys still work and only the help dialog goes.

**6. Bring the whole interface.** The hooks keep the hard parts: time zones, repeating events, conflicts, saving and Undo.

```tsx
const calendar = useEventCalendar({ events, onEventChange: save })

<DaySheet
  bookings={calendar.visibleEvents}
  onMove={(event, next) => calendar.runCommand("move", { event, next })}
/>
```

### Commands

- **Everything a person can do is a command with an id,** including gestures. Pressing an event runs `open`. Dragging it runs `move`, pulling its edge runs `resize`, selecting free time runs `create`.
- **Off means off everywhere.** With `delete: false` the item leaves the menu and the panel, and the Delete key does nothing. With `resize` off, events have no handles.
- **Rules can depend on the records.** `isShown` hides a command and `canRun` greys it out. Both receive every record the command would act on, so one rule covers one card or twenty.
- **The default is always within reach.** `runDefault()` does what we would have done, so "ask first, then delete" is two lines.
- **An app's command is a full citizen.** It appears in the surfaces it names, answers its shortcut, shows in the shortcuts help, and works on a phone.
- **Order and groups** change with the function form, which Canvas has today: `commands={(defaults) => […]}`.
- **Two commands on one shortcut** throw while developing and name both, as in Canvas.

| Component                            | Default commands                                                                                                                                                                                                      |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event Calendar and Resource Timeline | `create`, `open`, `edit`, `move`, `resize`, `duplicate`, `delete`, `pick-up`, `place`, `undo`, `redo`, `today`, `next`, `previous`, one per view, `zoom-in`, `zoom-out`, `help`                                       |
| Data Table                           | `sort-ascending`, `sort-descending`, `clear-sort`, `filter`, `pin`, `hide`, `move-left`, `move-right`, `group`, `open-row`, `edit-cell`, `select`, `select-all`                                                       |
| Properties                           | `add`, `rename`, `change-icon`, `describe`, `change-type`, `edit-options`, `change-settings`, `set-visibility`, `show-on-card`, `set-default`, `set-required`, `reorder`, `duplicate`, `delete`                       |
| Kanban                               | `add-card`, `open`, `edit`, `move`, `duplicate`, `archive`, `delete`, `select`, `undo`, `search`, `rename-column`, `color-column`, `add-column`, `reorder-column`, `limit-column`, `collapse-column`, `delete-column` |
| Record View                          | `copy-link`, `change-mode`, `close`                                                                                                                                                                                   |

Kanban's `archive` stays off until an app turns it on, so no board gains an action by updating. The Delete key belongs to `delete`; an app that archives instead moves the shortcut in one line. Data Table has no row menu until a command names the `row-menu` surface.

### Defaults, and how to change them

The list below is a start. The first task of each part completes it for that component, and the finished table goes on its docs page. A default without a way to change it is a bug.

| Default                                                       | To change it                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Empty values sort last                                        | `emptyValues: "first"`, on the table, the board or one column          |
| Both ends of a date range have a time, or neither             | `normalize` on the date type, in `definePropertyType`                  |
| App-owned properties (`isSystem`) can't be renamed or deleted | `isShown` on those commands                                            |
| A column is deleted only when it's empty                      | `delete-column`: allow it, and ask where the cards go in `run`         |
| New events open a short form, then a full one                 | Replace `create`, or leave out `EventCalendarQuickCreate`              |
| Option-drag copies an event                                   | `duplicate`                                                            |
| Events snap to the slot length                                | `settings.slotMinutes`, or `next` in `move`                            |
| Success messages leave after six seconds, failures stay       | `duration` on the messages part, or show them yourself with `onNotice` |
| Table groups follow the options' order, with "No value" last  | `getGroup` and `compareGroups`                                         |
| Clicking a cell edits it                                      | `edit-cell`                                                            |
| A sorted board refuses reordering                             | `canRun` on `move`                                                     |

### What stays fixed

Some things aren't a taste. Parts keep their accessible names, focus order, keyboard reach and screen-reader announcements when an app replaces their neighbours. A replaced piece gets the props it needs to keep them, and its docs say which.

### Bug fixes

- **A date without a time is a day, not a moment.** `2026-12-29` shows, sorts, filters and saves as Dec 29 in every time zone. A cell keeps the form its value had. An empty cell takes the form of the column's other values, or a day if there are none.
- **Saved filters keep working.** New date filters also carry the day itself, so a server in another time zone reads the same one.
- **A column's own header is drawn,** with our sort, filter and resize around it.
- **A failed Kanban save stays** until someone retries or dismisses it. Several wait in order.
- **By default,** adding a time to one end of a range gives the other the same time, an hour later when both fall on one day (23:59 at the latest). Removing one removes both.
- **`settings: false`** leaves the settings column out, and `DataTableSettings` can go in the app's own toolbar.
- **An empty column in a paged board** can be deleted once its first page has loaded and the total is zero.

### Messages and saving

- Every success, failure and refusal reaches `onNotice` once, with its text, its change and its Undo or Retry. An app that shows it returns `false`; otherwise the component does.
- Messages wait in a queue, so two in the same moment both arrive. Undo and Retry act once, however late or often they're pressed.
- A card edit names the property, the new value and the previous one. An undo names what it undoes. Property changes say what happened: added, changed, moved, duplicated or removed.
- A new record appears at once under a temporary id. When the save returns the server's id, selection, focus, Undo and later edits follow it. An edit made in between waits for the real id.

### Language

One `locale` and one list of labels at the root change every converted component: text, screen-reader names, dates, numbers and plurals. A label on one component wins over the root. The default is `en-US`, never the browser's language, so the server and the browser draw the same text.

### Event Calendar and Resource Timeline

- **Pieces an app can replace:** the event, a resource's row and cells, day headers, time labels, the details panel, both forms and each field, the empty, loading and error states, and the messages. Children of `EventCalendarContent` draw over the grid.
- **Selected events** keep the standard design with a selected state, for one occurrence or a whole series.
- **Dropping items in.** An item dragged from the app's list shows where it will land. The app is told the day, time and length, and the resource on a timeline, and creates the event. With the keyboard, arrows move the preview, Enter places it and Escape cancels. On React Native, a tap places it.
- **Agenda shows the preview** while an event is moved with the keyboard.

### Properties and filters

- **One definition, four places:** Kanban cards, table columns, filters and record details.
- **Each built-in editor is a part,** so a custom editor can start from our date picker or people picker. `usePropertyEditor` gives the saving, validation and error handling to any editor.
- **The settings panel is a list of parts.** An app removes, reorders or adds rows, and adds panels of its own.
- **The app chooses the types people can create.** Properties reorder by drag or keyboard even when settings are off.
- **A file can be an app's own reference.** A provider supplies its link and thumbnail, and is asked again once if a picture fails to load.

The filter builder is made of the same kind of parts. Its default:

```text
┌───────────────────────────────────────────────────────────────┐
│ Match [ all ▾ ] of these                                      │
│                                                               │
│ [ Status   ▾ ]  [ is any of ▾ ]  [ ● Doing  ● Review      ]  ⋯ │
│ [ Due date ▾ ]  [ is within ▾ ]  [ the next 7 days      ▾ ]  ⋯ │
│                                                               │
│ ┌ Match [ any ▾ ] of these ───────────────────────────────┐ ⋯ │
│ │ [ Assignee ▾ ]  [ is       ▾ ]  [ Maya Chen           ] ⋯ │   │
│ │ [ Points   ▾ ]  [ is above ▾ ]  [ 5                   ] ⋯ │   │
│ │ + Add condition                                         │   │
│ └─────────────────────────────────────────────────────────┘   │
│                                                               │
│ + Add condition    + Add group                      Clear all │
└───────────────────────────────────────────────────────────────┘
```

- It holds one level of groups by default (`maxDepth`). An unfinished condition filters nothing. A condition whose property was deleted stays visible and can be removed.
- On a phone each condition takes two lines and the builder opens in a drawer.
- A sort builder orders several properties. Kanban's sort menu gains "Then by".

### Data Table

- **Rows are parts.** `renderRow` wraps or replaces a row's content while scrolling, column widths and pinning stay ours. The open row is highlighted separately from checked ones.
- **The column menu, settings, footer and each editor** can be replaced or rearranged.
- **Rows group** by a status, a single choice, one person, a checkbox, or the app's own rule. Groups collapse and hide. Select all includes collapsed groups and leaves out hidden ones. With pages, a continued group repeats its header.

```text
┌───┬──────────────────────────┬────────────┬──────────┐
│   │ Task                     │ Assignee   │ Due      │
├───┴──────────────────────────┴────────────┴──────────┤
│ ▾  ● Doing   12                                    ⋯ │
├───┬──────────────────────────┬────────────┬──────────┤
│ ☐ │ Port the drag layer      │ Maya Chen  │ Dec 30   │
│ ☐ │ Check the date filters   │ Leo Park   │ Jan 2    │
├───┴──────────────────────────┴────────────┴──────────┤
│ ▸  ● Review   4                                    ⋯ │
└──────────────────────────────────────────────────────┘
```

### Kanban and Record View

- **A card in pieces:** title, badges, details and footer. Replacing one keeps the link, menu, selection and dragging. The column header, empty column, messages and selection bar are parts too.
- **`manual`** shows records in the order given, as Data Table already does. **`bottomInset`** keeps cards and bars clear of a floating composer. **`colors`** limits the colours people can pick.
- **Record View's side panel** resizes by drag or arrow keys, and a double-click resets it. A `wide` centre shows properties beside the content; today's size stays the default.
- **Its title** takes a placeholder and a maximum length. If a save fails, the typed text stays, with Retry. The header and the loading, missing and error states are parts.

## Technical approach

### One list of commands

```mermaid
flowchart LR
  props["Existing props<br/>canMove, editable, onEventOpen"] --> defaults["Our default commands"]
  defaults --> list["One command list"]
  app["App's commands<br/>off, replace, wrap, add"] --> list
  list --> menu["Menus and bars"]
  list --> keys["Keyboard"]
  list --> gesture["Drag, resize, press"]
  list --> own["App's own buttons"]
  menu --> run["run, or runDefault"]
  keys --> run
  gesture --> run
  own --> run
  run --> change["One change<br/>saved, reported, undoable"]
```

_Proposed._

- **Extract, don't invent.** [canvas-command-model.ts](../../apps/web/registry/fabricator/shared/lib/canvas-command-model.ts) already handles shortcuts on any keyboard layout, clashes, groups, surfaces and menus, with tests, on both platforms. The parts that don't know about nodes move to `lib/command-set.ts`. Canvas keeps its exports and builds on it, and gains the object form.
- **The type:** Canvas's fields, with a context per component. A draft of this API passed strict type checks, including custom `data` on events: known commands complete by id, and a wrong field or value is an error.

```ts
type Command<Context> = {
  id: string
  label: string | ((context: Context) => string)
  icon?: ReactNode
  shortcut?: string | readonly string[]
  surfaces?: readonly string[]
  group?: string
  variant?: "default" | "destructive"
  isShown?: (context: Context) => boolean
  canRun?: (context: Context) => boolean
  isActive?: (context: Context) => boolean
  items?: readonly Command<Context>[] | ((context: Context) => readonly Command<Context>[])
  run?: (context: Context & { runDefault: () => unknown }) => unknown
}

commands?:
  | ((defaults: readonly Command<Context>[]) => readonly Command<Context>[])
  | Record<string, false | Partial<Command<Context>>>
```

- **Gestures carry what they would do.** `move`, `resize` and `create` receive the proposed event as `next`, so an app can adjust it, ask, or refuse. The `source` says whether it came from a pointer, a key, a menu or code.
- **One place opens things.** About 25 places call `startCreate`, `editEvent` or `openEvent` today, and many also call `setFormOpen(true)`. They all become commands. The separate "is the form open" state joins the controller's `panel`, which an app can then control.
- **An inline `commands` object doesn't redraw rows or events.** Canvas compares what a command looks like and reads what it does when it runs. `canRun` and `isShown` on gestures run for each drawn record, so results are kept per record.
- **`useCommands(surface)`** returns the commands for an app's own menu or toolbar, and `runCommand(id)` on the controller runs one.
- **Menus.** `ControlMenuItem` is the same type in [property-controls.tsx](../../apps/web/registry/fabricator/shared/ui/property-controls.tsx) and native [control-sheet.tsx](../../apps/web/registry/native/lib/control-sheet.tsx). It moves to a shared file, and one menu draws any surface. Native events have no menu, because a long press picks them up (an existing exception), so their commands appear in the details sheet and as VoiceOver actions.

### Roots, parts and hooks

- **`EventCalendarRoot`, `ResourceTimelineRoot`, `KanbanRoot`, `RecordViewRoot`** hold the controller, context, frame and keyboard. They draw no piece by themselves. Data Table's frame already works this way, and `PropertyList` gets a `PropertyListRoot`.
- **Today's components keep their behavior.** `<EventCalendar>` with children still adds its panels, and `<Kanban>` its messages, so no app changes. The docs move custom layouts to the root.
- **`<DataTable data columns />`** draws the whole table. With `children` and no `data`, it is the frame it is today.
- **Parts find their controller in the context** and also take it as a prop, for a part placed elsewhere. The calendars do this now; Kanban and Data Table gain the context and keep their props, which carry the row types.
- **Three layers per interactive piece:** a pure model where there is logic, a hook with state and actions, and a part that draws them. The hooks are `useEventForm`, `useCellEditor`, `usePropertyEditor` and `usePropertySettings`.
- **Files split by piece.** The event form, details, dialogs and settings leave the 1,667-line [panels file](../../apps/web/registry/fabricator/shared/ui/event-calendar-panels.tsx), which keeps re-exporting them. An app with its own form then doesn't load our date picker and selects. Data Table's 4,023 lines split the same way.
- **Engine limits.** FullCalendar and the native engine accept content for day headers, time labels and events. We expose those and say so on the page. The native engine's column headers take classes only, which is already a dated exception.
- **A test keeps us honest.** For each component, the assembly printed in the docs is compiled against the npm package's public entry points, and its HTML must match the component's.

### Messages, saves and ids

```ts
type Notice<Change> = {
  id: string
  status: "done" | "failed" | "blocked"
  message: string
  change?: Change
  action?: { label: string; run: () => void }
}
onNotice?: (notice: Notice<Change>) => void | false

type SaveResult = void | { ids?: Record<string, string> } // temporary id → server id
```

- The type comes from `EventCalendarNotice` in [use-event-store.ts](../../apps/web/registry/fabricator/shared/hooks/use-event-store.ts). Kanban's single `notice`, `failure` and `undo` slots become a queue, and the calendar's `claimNotice`, which can drop one of two, reads the same one. The old fields show the first in line.
- `KanbanChange` gains `edits`, `items` and `undoes`. `onPropertiesChange` gains a second argument with the reason, the property, its previous version and its place, and may return a promise.
- `onCardsChange`, `onEventChange` and `onPropertiesChange` may resolve with `ids`. Pending changes are kept as steps whose ids are looked up when they're applied or sent. The temporary id stays as the React key, so nothing is drawn again.

### Labels and locale

- Each component owns its English in `lib/<component>-labels.ts`: strings, and functions where a number or a name is involved. `labels` takes any part of it, as Canvas's does today.
- `FabricatorRoot` takes a list of `translate(kanbanLabels, { … })` sets, so it never imports a component's labels. Projects without a root use `LocaleProvider`. Canvas reads the root's labels too.
- Dates and numbers use `Intl` with a formatter cache per locale. `en-US` is fixed today in [property-model.ts](../../apps/web/registry/fabricator/shared/lib/property-model.ts), [data-table-model.ts](../../apps/web/registry/fabricator/shared/lib/data-table-model.ts), kanban-column, property-controls, both calendar hooks and their native versions. File Diff, Input Number and two chart models have it too; they read the root's locale, and their labels come later.
- A usage test like `density-usage.test.ts` fails on fixed text in a converted component. The others are on a list that can only get shorter. A rough scan counted 550 strings in the six.

### Dates and sorting

- `toTimestamp` reads `YYYY-MM-DD` as local midnight, as `parsePropertyDay` already does. The table, its native version and Kanban's filters share it.
- A date filter keeps its milliseconds and gains `day` and `toDay`, preferred when present. A helper turns "the next 7 days" into two days before a request goes to a server.
- TanStack negates a `sortFn` for descending order, so ours reads the direction from the table's sorting state when one side is empty. An app's own `sortFn` is untouched.

### Calendars, properties and tables

- **Dropping in:** `EventDragSource` wraps an item in the app's list. The web calendar uses FullCalendar's external drag, already in its interaction plugin; the timeline extends its own drag layer. `placeItem(item)` starts keyboard or tap placement on both.
- **Shared by both calendars.** Commands, forms, selection and dropping live beside `use-event-store.ts`, so the timeline gets them with the calendar.
- **`data-table-properties`** exports `createPropertyColumns(properties, options)`, whose cells use the property parts. Data Table itself gains `renderRow`, `meta.renderEditor`, `openId`, and `queryKey`, so a loader runs again when the app's filter changes.
- **`filter-builder`** works on `PropertyFilterGroup` and `PropertySort[]`, which already handle all/any, groups and several sorts.
- **Colours** go through `parseColor` in [color-model.ts](../../apps/web/registry/fabricator/shared/lib/color-model.ts): palette names, roles, hex, `rgb`, `hsl` and `oklch`. `DataTableOption` gains `color`; `tone` stays.
- **Grouping** is a pure model that turns filtered, sorted rows into a flat list of group and row entries for the existing virtualizer. TanStack's grouping nests rows inside the table's row model, which selection, paging and row lookup read.
- **File references:** `readPropertyFiles` drops a file without a `url` today. It keeps one with a reference, and `getFileSource(file)` returns its link, directly or as a promise.

### Compatibility and rollout

- No export, prop, slot or variant is renamed or removed (contract 1).
- Four things change on purpose, all in the first release and listed under "Changed": empty values sort last, days no longer shift, picking a day in a column of days saves `YYYY-MM-DD`, and a column's own header is drawn. An app that read the saved value as an ISO instant has to accept a day.
- Values already saved a day early can't be told apart from correct ones, so we don't repair them. The changelog says how to look for them.
- Each part is its own release and pull request into `next`.

```mermaid
flowchart LR
  p1["1. Bug fixes"] --> p2["2. The base<br/>and both calendars"]
  p2 --> p3["3. Properties<br/>and filter builder"]
  p3 --> p4["4. Data Table"]
  p3 --> p5["5. Kanban<br/>and Record View"]
```

_The calendars prove the base before it spreads: they are the most closed today, share their panels, and remove the most code from Relay. Parts 4 and 5 don't depend on each other._

Two other sessions have uncommitted work this touches: Event Calendar on native with the `calendar-app-01` block, and a new Code Editor with its own command file. Part 2 starts after the first is committed, and the Code Editor can adopt `command-set.ts` later.

**Risk.** Part 2 is the largest and settles the names everyone will use. It ends with a review of three small products built on it, before part 3 copies the pattern.

## Implementation

### Part 1: bug fixes

- [x] Add regression tests that fail first: day values in São Paulo, UTC and Tokyo (show, edit, sort, filter), empty values in both directions, a column's own header, custom choice types, range times, system properties, and deleting a column in a paged board.
- [x] Add `kanban.browser.mjs` and `properties.browser.mjs`, starting with two failed saves in a row and with range times.
- [x] Fix `toTimestamp`, `toDateValue` and the `<time>` attribute, and add `day`/`toDay` and the preset helper.
- [x] Sort empty values last in `useDataTable`, `queryRows` and Kanban, with `emptyValues` to change it.
- [x] Draw a column's own header, with sort, filter and resize around it.
- [x] Pass `board.types` in Kanban's card menu and Group by.
- [x] Queue Kanban's failures, and keep each until it's retried or dismissed.
- [x] Hide Duplicate for system properties. Move the range-time default into the property model as the date type's `normalize`, used by both platforms.
- [x] Add `settings: false`, export `DataTableSettings`, and allow deleting an empty column in a paged board.
- [x] Apply every fix marked "Both" to the native tree.
- [x] Update the pages and the changelog, run the project checks, then stop for review and release.

### Part 2: the base and both calendars

- [x] Compare Relay's fork with the version it was copied from, and list anything this plan misses.
- [x] Complete the calendars' table of defaults: every behavior, word and piece, and how it will change. Review it before building.
- [x] Extend `event-calendar.browser.mjs` and `resource-timeline.browser.mjs` with one case per route that creates, opens, edits, moves, resizes, duplicates or deletes.
- [x] Extract `lib/command-set.ts` from Canvas (`command-model.ts` is the Command palette's), with Canvas's tests unchanged, and add the object form and `runDefault`.
- [x] Add `lib/notice-model.ts`, the shared menu, `LocaleProvider`, `translate`, and the `locale` and `labels` props on `FabricatorRoot` for web and native.
- [x] Turn every calendar and timeline action into a command, and move the form's open state into `panel`.
- [x] Split the panels file, then add `useEventForm` and the form, details, dialog and message parts.
- [x] Add both roots, rewrite both components as assemblies of public parts, and add the test that compiles the printed assembly.
- [x] Add render functions for resource rows and cells, day headers and time labels, and the empty, loading and error states.
- [x] Add `selectedIds`, the Agenda preview, event colours, server ids in the event store, `EventDragSource`, `placeItem` and the `place` command. Record the native drag exception with its date.
- [x] Convert the calendars' text to labels and add the usage test.
- [x] Build the first two example products: a clinic's bookings, and an equipment rental timeline.
- [x] Rewrite the two pages around these six levels, add the tables of commands, parts and defaults, add a Composing page and a Language page, and update `COMPONENTS.md` with the model as the rule for advanced components.
- [x] Run the project checks, then stop to review the API with both examples before release.

### Part 3: Properties and the filter builder

- [x] Complete the table of defaults for Properties and review it.
- [x] Turn property actions into commands. Export each editor and the settings rows and panels, with `usePropertyEditor` and `usePropertySettings`.
- [x] Add `PropertyListRoot`, the change details and promise on `onPropertiesChange`, server ids, `creatableTypes`, reordering without settings, and `getFileSource`.
- [x] Accept the same colours in options and columns, and add `colors`.
- [x] Add the filter and sort helpers with tests for every property kind and operator.
- [x] Build `filter-builder` from parts on web and native, with its page, group entry, gallery card, native demo and skill entry ([COMPONENT-GROUPS.md](../COMPONENT-GROUPS.md)).
- [x] Convert the text, update the pages, run the project checks, then stop for review and release.

### Part 4: Data Table

- [x] Complete its table of defaults and review it.
- [x] Split the file by piece, with a performance run before and after.
- [x] Add the one-line form, the context, commands, `renderRow`, `meta.renderEditor`, `useCellEditor`, `openId` and `queryKey`, and export the column menu, settings, footer and editors as parts.
- [x] Add `data-table-properties`, and prove a plain table didn't get heavier.
- [x] Write the grouping model with tests for order, collapsing, hiding, paging and selection, then draw it on web and native.
- [x] Build the third example product: a media library with thumbnails, its own row and its own editor.
- [x] Convert the text, update the pages, run the project checks, then stop for review and release.

### Part 5: Kanban and Record View

- [x] Complete both tables of defaults and review them.
- [x] Turn the menu, selection bar, keys and drag into commands, with Archive and `delete-column`.
- [x] Add `KanbanRoot`, the card, column header and message parts, `manual`, `bottomInset`, change details, server ids and "Then by".
- [x] Add `RecordViewRoot`, the resizable panel, the `wide` centre, the header and state parts, and the title states. Pass key events through and export the "is typing" check. Add `record-view.browser.mjs`.
- [x] Use Archive and the app's own toasts in `board-01`, and add one example where a single property list drives a board, a table, the filter builder and a record.
- [x] Convert the text, update the pages, mark kanban.md's open items as delivered, then run the project checks and the full acceptance table.

## Acceptance Criteria

**Composition**

| Observable outcome                                | Verification                                                                                                                                                                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Three different products come from the same parts | A clinic's bookings, an equipment rental and a media library, installed from the packed npm package. No ejected file, private import or selector into our slots. Each changes words, behavior, a piece and the layout. The clinic and the library also run on Expo |
| Our default has no private advantage              | For each component, the assembly in the docs compiles from public entry points and renders the same HTML as the component. Removing a needed export makes the test fail                                                                                            |
| Every default can be changed                      | Each row of each table of defaults has a test that changes it through the public API. A fixed key, outcome or string not in the table fails review                                                                                                                 |
| One command changes every route                   | Browser: for each calendar command, turn it off, replace it and wrap it, then try pointer, keyboard, menu and panel. All follow. With no `commands`, all behave as in 0.14                                                                                         |
| Rules see every record                            | Browser: select 20 cards of which one is locked. The rule receives all 20. Refusing hides or greys the action, the Delete key does nothing, and nothing is saved                                                                                                   |
| A replaced piece keeps its surroundings           | Browser: add a Guests field to the event form. Create, edit, conflicts, repeats, Undo and focus still work, and the guests are saved. Repeat with an own row, cell editor, settings row and card title                                                             |
| A root adds nothing by itself                     | Render each root with one part. Only that part appears, its keyboard works, and nothing throws                                                                                                                                                                     |
| Lighter when you take less                        | Bundle a calendar with an own form: our date picker, select and form aren't in it. A plain table contains no property editor. `react:size` before and after                                                                                                        |
| Inline options don't slow it down                 | `perf` with `commands`, `labels` and render functions written inline: no extra row or event draws while scrolling or typing                                                                                                                                        |
| It stays accessible when customized               | axe and a keyboard pass on every example product, in light and dark, not only on the defaults                                                                                                                                                                      |

**Features and fixes**

| Observable outcome                              | Verification                                                                                                                                                                                                                           |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A day stays the same day                        | Unit tests with `TZ` set to São Paulo, UTC and Tokyo: store `2026-12-29`, then show, edit to the 30th, sort and filter. Always Dec 29, then a saved `2026-12-30`. A stored moment keeps its time. A filter saved by 0.14 still matches |
| Empty values are last, or first when asked      | Sort empty, "a" and "b" both ways in Data Table, `queryRows` and Kanban, with and without `emptyValues: "first"`. A column with its own `sortFn` keeps its order                                                                       |
| No failed save or message is lost               | Browser: fail two moves, then make a third that works. Both can be retried, once each. With `onNotice` returning `false` the app gets every message and the component shows none                                                       |
| A new record takes the server's id              | Browser: create a card, rename it before the server answers, then resolve with an id. The rename is sent with that id, focus and element stay, Undo removes the right card. Reject instead: the card leaves and Retry works            |
| An item can be dropped or placed                | Browser: drag onto a day, an hour and a resource; the preview matches the result. Repeat with the keyboard. Escape cancels. A rejected save removes the preview and says so. Native: place by tap                                      |
| Another language reaches everything             | Browser with `pt-BR` and a test language that brackets every string: no English in text or accessible names, dates and numbers change, and the server's HTML matches the browser's                                                     |
| One property list drives four places            | Browser: change a date range, a file, a custom type and a colour in the table, and see them in the board, the record and the filter                                                                                                    |
| Filters and sorts are right                     | Unit test for every property kind and operator, all and any, one group. Browser: build a filter by keyboard, on a phone and on desktop                                                                                                 |
| Grouped tables stay fast                        | 10,000 rows in 20 groups: scrolling and collapsing stay within the ungrouped table's budget. Collapse, hide, select all, and a page break inside a group behave as described                                                           |
| Record View keeps what people do                | Browser: resize by drag and keys, within limits, and reset. Reject a title save while the record refreshes: the text, error and Retry stay                                                                                             |
| Nothing changes for apps that customize nothing | Existing examples and the blocks `board-01`, `calendar-app-01`, `copilot-01`, `landing-01`, `resource-timeline-01` and `saas-01` run unchanged after each part. Screenshots match, apart from the four changes listed                  |
| React Native has the same API                   | `bun run native:parity --strict` passes with only the dated exceptions named here. Each part is checked in the iOS and Android demo                                                                                                    |
| Relay needs no patches                          | A fixture for each reason Relay forked or wrapped a component passes with the public API. The real proof is Relay's own change, after release                                                                                          |

## Definition of Done

For each part:

- [x] Its acceptance rows pass, and its regression tests failed before the fix.
- [x] Its table of defaults is complete, tested and on the docs page.
- [x] `bun run check` and `bun run test` pass, and `bun run demo check` if `demos/` changed. Four block tests, one type in `blocks.test.ts` and one CLI test already failed where this branch started.
- [x] A full `bun run registry:build` ran, and `bun run native:parity --strict` passes.
- [x] `bun run --cwd apps/web native:differences`, `react:build`, `react:size` and `react-native:build` ran, and the committed output is current.
- [x] The browser scripts for the touched components pass against the running site, with axe clean.
- [x] `perf data-table-options`, `perf table-properties` and `perf resource-timeline` run with `--compare` and show no regression where those components changed. All are within budget; on 100,000 events a drop commits once more than before.
- [x] Web was checked in light and dark, keyboard only, at phone and desktop widths. Native was checked on iOS and Android. Before and after screenshots are attached.
- [x] A new item was installed into a fresh app, web and Expo.
- [x] Docs, `skills/fabricator` and `unreleased.mdx` describe what shipped.
- [x] `bun scripts/rebrand.ts --check` passes.
