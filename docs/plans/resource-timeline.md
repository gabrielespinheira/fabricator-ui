# Resource Timeline: plan

Status: built on the web and React Native (2026-12-24), not released. §19 lists what the build changed against this plan, what was measured and what is left.

A Fabricator-exclusive `resource-timeline` item in the Advanced group: resources (rooms, people, machines) down the side, time across, events as bars. Day, Week and Month scales, nested and grouped resources, resource columns, drag to create, move, resize and reassign, recurring events, time zones, a range loader, virtual rows and a default UI that works from two props. It runs on the Event Calendar's event type, change contract, loader, recurrence and editing panels, so one list of events, one `onEventChange` handler and one undo stack can feed a calendar and a timeline side by side.

The renderer is ours on every platform. FullCalendar's timeline and resource views are Premium (AGPLv3 or commercial), so no FullCalendar code is used here, and its Premium source is never read (§3).

References: the two screenshots on the Board card (a resource timeline grouped by building with a "+2 more" overflow, and a Gantt chart), FullCalendar's public docs for `resourceTimeline` behaviour, and the Event Calendar, Data Table and Kanban plans for the controller, loader, optimistic and performance patterns reused here.

---

## 1. Summary of decisions

| #   | Decision         | Pick                                                                                                                                                                     |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Name             | `resource-timeline` ("Resource Timeline"), parts `ResourceTimeline*`, group Advanced                                                                                     |
| D2  | Engine           | Our own renderer on web and native. No FullCalendar, no new engine dependency                                                                                            |
| D3  | Event type       | The Event Calendar's `CalendarEvent`, with one added optional field, `resourceIds?: string[]`                                                                            |
| D4  | Change contract  | The Event Calendar's `onEventChange(change)` with `change.apply`, unchanged. Moving a bar to another row is a `move` whose `resourceIds` differ                          |
| D5  | Shared state     | A new `useEventStore` extracted from `useEventCalendar`: the list or loader, the optimistic layer, undo, the scope question, panels. Both controllers run on it          |
| D6  | Shared files     | The model, recurrence and loader become their own lib item, `event-calendar-model`. The editing panels become `event-calendar-panels`. Neither installs FullCalendar     |
| D7  | Resources        | A flat list with `parentId` for nesting, `groupBy` for header rows, `columns` for the resource area                                                                      |
| D8  | Layout           | One scroll container. A sticky time header, a sticky resource area, rows virtualized down, events windowed across. Row heights come from the model, never from measuring |
| D9  | Drag on web      | Our own pointer adapter inside the item, hit-tested by the model (the Event Calendar's `useDragCreate` precedent). `lib/sortable.tsx` stays for lists                    |
| D10 | Native           | Our own renderer on Reanimated, Gesture Handler and Legend List, all already in the native tree                                                                          |
| D11 | New dependencies | None on web or native. Client bundle cost: our own code only, reported in the PR                                                                                         |
| D12 | Gantt            | A separate later item. The time axis lives in its own model file so `gantt` can import it; nothing else is abstracted for it now                                         |

---

## 2. Scope

### In (1.0)

- **Scales:** Day (hour slots), Week (seven days, hour or day slots by zoom), Month (day slots). Two header tiers (week chip or month over hours or days).
- **Resources:** nested rows with expand and collapse, group header rows from any field, a resource area with one or more columns (resizable, the first holds the tree), resource colour, per-resource business hours and editability.
- **Events:** bars positioned by time, stacked in lanes when they overlap, clipped at the range's edges with a continuation cue, "+N more" past a lane cap, all-day and multi-day events, events assigned to several resources.
- **Create:** drag across empty time in a row, click a slot, the Add Event button, `c`.
- **Edit:** drag to move in time, drag to another row to reassign, resize from either end, Alt-drag to duplicate, details, edit form, event menu, keyboard move, resize and reassign.
- **Recurring events:** the Event Calendar's expansion and its "This event / This and following / All events" question.
- **Data:** a local list or the month loader, with caching, aborts, prefetch and a loading sweep. Resources as a list.
- **Feedback:** optimistic changes, pending state, revert on failure with Retry, Undo on every change.
- **Rules:** `canDrop` for app rules (capacity, permissions), `allowOverlap` per timeline or per resource, blocked drops with a reason.
- **Working with the Event Calendar:** one store behind both, one view switch across both, the same panels.
- **Platforms:** web on Base UI, Radix and React Aria; desktop (Electron, Tauri); React Native on iPhone, iPad and Android.

### Later (the architecture leaves room)

- Quarter and Year scales, a vertical resource view (resources as columns, time down).
- Scrolling sideways past the range without paging (the Event Calendar's `continuous`).
- Loading by visible resources (`resourceIds` on the load request) and lazy children for very large trees.
- Resource area cells typed by the `properties` item, sorting and filtering resources.
- Dragging a resource row to reorder, dragging from an outside list, dependency lines.
- A `gantt` item on the same axis model.
- Printing and image export.

### Out

- A booking backend, availability search, notifications or permissions. The component draws, edits and reports changes; the app stores and decides.

---

## 3. Name, group and licence

- **`resource-timeline`**, title "Resource Timeline", slug `resource-timeline`, group **Advanced**: it loads, lays itself out and edits, like `event-calendar` and `data-table`.
- `scheduler` was the alternative. It is the word Bryntum and DHTMLX sell under, but the Event Calendar's own description already calls itself a "scheduler", and `timeline` alone means a vertical activity list in the shadcn ecosystem.
- Upstream has no `resource-timeline` item (to confirm with `shadcn view` in Phase 0).
- The block is `resource-timeline-01`: a room booking app in the App Shell, with a Calendar and Timeline switch.
- **Clean room.** `@fullcalendar/react-scheduler` is never installed, imported or read. Behaviour is taken from public docs and from using the public demos. The item's description and docs say "our own renderer" and don't claim compatibility with FullCalendar's resource API.
- **Docs that change:** the Event Calendar page's Premium paragraph (resource views need a FullCalendar licence) gains a link to Resource Timeline as the free route. The `fullCalendar` escape hatch stays for licensed consumers.

---

## 4. Architecture

| Layer                 | Holds                                                                                                                    | Shared with the Event Calendar                         | Shared web and native        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ---------------------------- |
| **Event model**       | `CalendarEvent`, changes and their inverses, dates and zones, recurrence, the event index, the month loader, colours     | Yes: the same files, moved into `event-calendar-model` | Yes                          |
| **Axis model**        | Scales, slots, header tiers, time to x and x to time, snapping, DST                                                      | No (the calendar's grid is FullCalendar's)             | Yes                          |
| **Timeline model**    | The resource tree, grouping, visible rows, lane packing, row heights, windows, hit-testing, keyboard moves, drop rules   | No                                                     | Yes                          |
| **Store** (hook)      | `useEventStore`: the list or loader, the index, the optimistic layer, undo and redo, the scope question, notices, panels | Yes: extracted from `useEventCalendar`                 | Yes (the calendar's already) |
| **Controller** (hook) | `useResourceTimeline`: scale, date, range, expansion, column widths, zoom, selection, focus cursor, commands             | Same option names where they overlap                   | Yes                          |
| **Renderer**          | The scroller, header, resource area, rows, bars, drag adapter                                                            | The chip's look and colour variables                   | One per platform             |
| **Chrome**            | Header parts, view switch, settings. Details, forms, menus and the scope dialog come from `event-calendar-panels`        | Panels shared                                          | Names and props identical    |

Rules that follow:

1. **Behaviour is decided in the models.** Where a bar sits, which lane it takes, how tall a row is, where a drop lands and what it writes are pure functions. Renderers draw and report gestures.
2. **One store, many views.** A page can create one store and hand it to `useEventCalendar` and `useResourceTimeline`. A move in the timeline shows in the calendar at once, Undo covers both, and a loaded month is fetched once.
3. **Headless first.** `useResourceTimeline` runs with no part rendered, for tests and custom layouts.
4. **Only adapter files touch platform APIs.** Pointer capture, virtual lists, haptics and sounds each sit in one file per platform.

### 4.1 The extraction (what changes in the Event Calendar)

Today the model, recurrence, loader, controller and panels are files of the `event-calendar` item, so depending on it would install FullCalendar. The extraction, done first and on its own:

| New item                     | Holds                                                                                                                                         | Installed paths                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `event-calendar-model` (lib) | `lib/event-calendar-model.ts`, `-recurrence.ts`, `-loader.ts`, `hooks/use-event-store.ts`                                                     | Unchanged for the three lib files                                  |
| `event-calendar-panels` (ui) | Per base: details, quick create, the form, the event menu, the scope dialog, the Undo and Retry notices. `shared/ui/event-calendar-event.tsx` | New file `ui/event-calendar-panels.tsx`; the chip's path unchanged |

- `event-calendar` depends on both and re-exports every name it exports today, so no import in a consumer's project breaks (contract 1's shape for our own items).
- `useEventCalendar` keeps its options and its return value. It gains one optional option, `store`. Without it, it creates its own store, as now.
- Panels read a narrow type, `EventStore`, instead of `EventCalendarController`. The calendar's controller satisfies it, so existing compositions keep working.
- Native mirrors it: `scripts/native-registry.ts` maps the new lib item, and `native/ui/event-calendar.tsx` splits its sheets and dialogs into `native/ui/event-calendar-panels.tsx`.
- Gate: the Event Calendar's 60-odd model tests, its browser suite on all three bases and `native:parity --strict` pass with no behaviour change before any timeline code lands.

---

## 5. Data model and API

### 5.1 Types

```ts
// event-calendar-model.ts: one added field
type CalendarEvent<TData = unknown> = {
  // ...every field as today
  /** The resources it occupies. Read by Resource Timeline; the calendar ignores it. */
  resourceIds?: string[]
}

type TimelineResource<TData = unknown> = {
  id: string
  title: string
  /** Nesting: a room inside a room, a person inside a team. */
  parentId?: string
  color?: EventCalendarColor
  /** No creating, moving in or changing events on this row. */
  editable?: boolean
  /** Overrides the timeline's working hours for this row. */
  businessHours?: EventCalendarBusinessHours | false
  /** Overrides the timeline's `allowOverlap` for this row. */
  allowOverlap?: boolean
  /** The app's own fields; columns and `groupBy` read them. */
  data?: TData
}

type ResourceTimelineColumn<TData = unknown> = {
  id: string
  header: string
  /** What the cell shows; the first column also carries the tree. */
  value: (resource: TimelineResource<TData>) => string | number
  width?: number
  render?: (props: { resource: TimelineResource<TData> }) => React.ReactNode
}

type ResourceTimelineView = "day" | "week" | "month"
```

- A flat list with `parentId` crosses JSON, a Convex query and the native bridge unchanged. A missing parent or a cycle throws a typed `ResourceTimelineTreeError` in development and is listed in §11's error states.
- An array, not a single id, because a meeting can hold two rooms. Dragging one of its bars to another row replaces that row's id and keeps the rest.
- Events with no `resourceIds`, or ids that match no resource, aren't drawn unless `unassigned` is on (§5.3).

### 5.2 The default

```tsx
const [events, setEvents] = React.useState(initialEvents)

<ResourceTimeline
  resources={rooms}
  events={events}
  onEventChange={(change) => setEvents(change.apply)}
/>
```

That draws the header (Add Event, Today, previous, next, the title, the view switch), one "Resources" column, the Day scale scrolled to the working day, and turns on creating, moving, resizing, reassigning, details, Undo and the keyboard map.

### 5.3 Props

Shared with `EventCalendar`, same names and meaning: `events`, `defaultEvents`, `load`, `onEventChange`, `onEventOpen`, `onRangeChange`, `calendars`, `view` / `defaultView` / `onViewChange`, `views`, `date` / `defaultDate` / `onDateChange`, `settings` / `defaultSettings` / `onSettingsChange`, `timeZone`, `locale`, `businessHours`, `editable`, `readOnly`, `renderEvent`, `renderEventDetails`, `renderEventForm`, `variant`, `size`, `createId`.

Its own:

| Prop                                                | Default          | What                                                                                                        |
| --------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------- |
| `resources`                                         | required         | The rows                                                                                                    |
| `store`                                             |                  | An `EventStore` shared with an Event Calendar, instead of `events` or `load`                                |
| `columns`                                           | one title column | The resource area's columns                                                                                 |
| `groupBy`                                           |                  | `(resource) => string`: header rows, in first-seen order, each collapsible                                  |
| `expanded` / `defaultExpanded` / `onExpandedChange` | all open         | Ids of open groups and parents                                                                              |
| `resourceAreaWidth` / `onResourceAreaWidthChange`   | from the columns | The sticky area's width; dragging its edge resizes it                                                       |
| `visibleHours`                                      | the whole day    | `{ start, end }` for Day and Week: hides the night                                                          |
| `allowOverlap`                                      | `true`           | Whether two events may share time in a row                                                                  |
| `canDrop({ event, resource, start, end })`          | allows           | The app's rule. Return `false` or a reason string; the drop is blocked and the reason shown                 |
| `maxLanes`                                          | `3`              | Lanes per row before "+N more"                                                                              |
| `colorBy`                                           | `"calendar"`     | `"calendar"` or `"resource"`. `event.color` wins over both                                                  |
| `unassigned`                                        | `false`          | A pinned "Unassigned" row for events with no drawn resource, so nothing shared with a calendar is invisible |
| `renderResource(props)`                             | the title cell   | Custom first-column content                                                                                 |

`settings` reuses `EventCalendarSettings` (`weekStartsOn`, `hourCycle`, `slotMinutes`, `eventMinutes`, `showWeekends`, `showWeekNumbers`), so a settings popover written for one drives the other.

### 5.4 Composition

```tsx
const store = useEventStore({ load, calendars, onEventChange })
const timeline = useResourceTimeline({ store, resources, columns, groupBy })

<ResourceTimeline timeline={timeline}>
  <ResourceTimelineHeader>
    <ResourceTimelineCreateButton />
    <ResourceTimelineToday />
    <ResourceTimelineNavigation />
    <ResourceTimelineTitle />
    <ResourceTimelineViewSelect />
    <ResourceTimelineSettings />
  </ResourceTimelineHeader>
  <ResourceTimelineContent />
</ResourceTimeline>
```

Parts: `ResourceTimeline`, `ResourceTimelineHeader`, `ResourceTimelineCreateButton`, `ResourceTimelineToday`, `ResourceTimelineNavigation`, `ResourceTimelineTitle`, `ResourceTimelineViewSelect`, `ResourceTimelineSettings`, `ResourceTimelineContent`, `ResourceTimelineEvent` (the default bar, for reuse in `renderEvent`), `ResourceTimelineEmpty`. Each renders `data-slot="resource-timeline-<part>"`. Details, the form and the menu are the `EventCalendar*` panel parts.

### 5.5 The controller

`useResourceTimeline(options)` returns `ResourceTimelineController`:

- State: `view`, `date`, `range`, `title`, `rows` (visible, flattened, with depth and kind), `expanded`, `zoom`, `isLoading`, `hasLoadError`, `selection`, `cursor`.
- Navigation: `next()`, `previous()`, `today()`, `goTo(date)`, `setView(view)`, `scrollToTime(time)`, `scrollToResource(id)`.
- Rows: `toggle(id)`, `expandAll()`, `collapseAll()`.
- Events: everything the store has (`createEvent`, `updateEvent`, `deleteEvent`, `duplicateEvent`, `undo`, `redo`, `openEvent`, `startCreate`, `refetch`, `retry`).

### 5.6 A calendar and a timeline on one store

```tsx
const store = useEventStore({ events, onEventChange })
const [date, setDate] = useQueryState("date", parseAsIsoDate)
const [mode, setMode] = useQueryState(
  "mode",
  parseAsStringLiteral(["calendar", "timeline"])
)
```

Both controllers take `store`, `date` and `onDateChange`. The date and mode live in the URL (nuqs), so switching keeps the day in view, an open details panel, pending changes and the undo stack.

---

## 6. The models

Written and tested before any UI, in `registry/fabricator/shared/lib/`.

### 6.1 `timeline-axis-model.ts`

- **Scales:** per view, the range (`getViewRange` rules from the event model: zone, week start, weekends), the slot length, the snap, the two header tiers and their labels.
- **Positions:** `getTimeOffset(instant, axis)` and `getOffsetTime(x, axis)` in fractions of the axis, so web multiplies by a width and native by points. Snapping is in wall time.
- **DST:** slots are real instants. A spring-forward day has 23 hour slots and a fall-back day 25; in Month a day is one equal cell whatever its length. Tests pin Lisbon, New York and Lord Howe, as the event model does.
- **Hidden time:** `visibleHours` and hidden weekends cut the axis into segments; an event crossing a cut draws in each visible segment.
- **Zoom:** slot width between a minimum and maximum per view; Week switches from hour slots to day slots under a width threshold.

### 6.2 `resource-timeline-model.ts`

- **Tree:** `buildResourceRows(resources, { groupBy, expanded })` returns flat rows: `group`, `resource` (with depth, has-children, is-expanded) and the optional `unassigned` row. Validates parents and cycles.
- **Assignment:** `bucketEventsByResource(events, rows)` from the store's range query, once per change.
- **Lanes:** `packLanes(events)` gives each event a lane, first fit by start then duration, stable for unchanged events so bars don't shuffle when one moves. Capped by `maxLanes` with the hidden count per time span for "+N more".
- **Row heights:** `getRowHeight(lanes)` from density tokens. Heights are computed over the view's whole range, so they don't change while scrolling sideways. Cached per row by its events' identity.
- **Windows:** `getVisibleRows(scrollTop, viewportHeight, offsets)` and `getVisibleEvents(row, timeWindow)`, both with a buffer.
- **Hit-testing:** `getDropTarget(point, layout)` returns the row and snapped time; `getDragResult(drag, target)` returns the next event (times, `resourceIds`), or a blocked result with its reason (read-only row, overlap, `canDrop`).
- **Keyboard:** `moveTimelineCursor`, `nudgeTimelineEvent` (time by snap, row by row, skipping group headers and collapsed children), resize by snap.
- **Parent rows:** a parent with children draws its own events only. A collapsed parent shows a quiet summary bar per child event span so collapsed work isn't invisible.

---

## 7. Web renderer

- **Structure:** one scroll container (`@container/resource-timeline`). The time header is sticky to the top, the resource area sticky to the start, the corner sticky to both. One vertical scrollbar, one horizontal, no synced panes.
- **Rows:** `@tanstack/react-virtual` over the flat rows with model heights (no `measureElement`). Spacer elements keep sticky parts working, as in the Data Table.
- **Grid lines:** one background gradient per tier on the canvas, sized by CSS variables (`--resource-timeline-slot`), not an element per slot. Zoom writes one variable.
- **Bars:** absolutely positioned inside their row by `inset-inline-start` and `width` from axis fractions, `top` from the lane. Only bars intersecting the time window (viewport plus a buffer) mount. A bar wider than the viewport keeps its title sticky inside the visible part.
- **Now line and today:** one element positioned by a CSS variable, updated on a minute timer that pauses when the tab is hidden. Only drawn when now is inside the range.
- **Non-working time:** background washes per row from the model's segments, merged across rows that share hours.
- **Drag adapter** (`ui/resource-timeline-drag.tsx`): pointer events with capture on the canvas. One always-mounted preview moved by transform; the origin stays as a dashed outline. No React state per pointer move; the controller hears only the drop. Auto-scroll on both axes near the edges. Escape cancels. Touch waits for a 250ms hold, so a swipe still scrolls.
- **Resource area:** column widths in CSS variables on the root, a resize handle per column edge and one on the area's edge, hidden on coarse pointers.
- **Popovers:** one details popover, one quick-create popover, one menu, one "+N more" popover, each a single instance that moves its anchor.
- **Per base:** `<base>/ui/resource-timeline.tsx` holds the root, header parts and anything whose trigger differs. The renderer, bar and drag adapter are shared files.

---

## 8. The default experience

### 8.1 Views

| View  | Slots                               | Header tiers             | Phone                         | Shortcut |
| ----- | ----------------------------------- | ------------------------ | ----------------------------- | -------- |
| Day   | Hours, snap from `slotMinutes`      | Week chip or date, hours | Same, one resource column     | `d`      |
| Week  | Hours when zoomed in, days when not | Days, hours              | Day slots                     | `w`      |
| Month | Days                                | Month or weeks, days     | Day slots, bars without times | `m`      |

### 8.2 Pointer and touch

| Gesture                                   | Result                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| Drag across empty time in a row           | A draft bar follows; release opens quick create anchored to it, resource prefilled |
| Click an empty slot                       | A draft of the default length and quick create                                     |
| Click a bar                               | Details popover (Drawer on phones)                                                 |
| Drag a bar sideways                       | Moves on the snap                                                                  |
| Drag a bar to another row                 | Reassigns; time changes too if it moved sideways. Shift locks the time             |
| Drag a bar's edge                         | Resizes on the snap, minimum one snap                                              |
| Alt-drag (Option on Mac)                  | Duplicates                                                                         |
| Right-click, long press                   | The event menu: Open, Edit, Duplicate, Move to resource, Change calendar, Delete   |
| Click a chevron, a group header           | Expand or collapse                                                                 |
| Drag a column edge, the area's edge       | Resize                                                                             |
| Ctrl/⌘ + wheel, pinch                     | Zoom the slot width                                                                |
| Wheel, trackpad, touch drag on empty time | Scroll both axes                                                                   |

A drop on a blocked target (read-only row, an overlap where it isn't allowed, `canDrop` refusing) returns the bar to its origin and shows the reason in a toast, with the row marked `data-blocked` while hovered, as Kanban blocks a column.

### 8.3 Keyboard

The resource area is an APG treegrid; the canvas is one tab stop with a focus cursor on a row and slot. Tab from the cursor reaches that row's events in time order.

| Keys                       | Action                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Arrows                     | Tree: move by row, Right opens, Left closes or goes to the parent. Canvas: move the cursor by slot and by row |
| Home / End, Page Up / Down | Start or end of the range; a page of rows                                                                     |
| Enter                      | On a slot: quick create there. On a bar: open it                                                              |
| Space on a bar             | Grab: Left and Right move by snap, Up and Down change resource, Shift+arrows resize, Enter drops, Esc cancels |
| `e`, Delete/Backspace      | Edit, delete the focused event                                                                                |
| `t`, `j`/`n`, `k`/`p`      | Today, next range, previous range                                                                             |
| `d`, `w`, `m`              | Switch view                                                                                                   |
| `c`                        | Create                                                                                                        |
| ⌘Z / ⌘⇧Z                   | Undo, redo                                                                                                    |
| `?`                        | Shortcut help                                                                                                 |

Shortcuts are scoped to the timeline's region and never fire while typing or during IME composition. The keys match the Event Calendar's where the action is the same.

### 8.4 Phone and narrow containers

- By container width, not screen: under the narrow breakpoint the resource area shows only the first column at a fixed width, with the other columns' values in the resource's details sheet.
- Day stays the default view. The header folds Today, the view switch and settings into one menu when they don't fit (`getToolbarFit`).
- Details, quick create and "+N more" are a Drawer.
- Touch: a hold picks a bar up, a hold on empty time starts a draft. Resize handles appear on the selected bar only, 44px targets.

---

## 9. States and alternative flows

| State or flow                                                              | Behaviour                                                                                                                                                                                                              |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First load of events                                                       | Rows and grid drawn, no bars, a primary sweep under the header                                                                                                                                                         |
| Refetch, navigation with a loader                                          | Bars stay, the sweep shows after a short delay; the new range's cached months draw at once                                                                                                                             |
| Resources not there yet (`resources` undefined while `isLoadingResources`) | Skeleton rows in the resource area, an empty grid                                                                                                                                                                      |
| No resources                                                               | `ResourceTimelineEmpty`: "No resources yet", with the app's action slot                                                                                                                                                |
| Resources, no events in range                                              | The grid stays drawn, since empty time is the point; no empty state over it                                                                                                                                            |
| All rows collapsed or filtered out by the app                              | Group headers remain; an inline hint under the header when zero rows show                                                                                                                                              |
| Load failure                                                               | An inline Alert under the header with Try again; loaded months stay                                                                                                                                                    |
| Change pending                                                             | The bar sits at its new place at reduced opacity with a spinner; it can't be dragged until it lands                                                                                                                    |
| Change rejected                                                            | The optimistic list rolls back, the bar returns, a toast names the failure with Retry                                                                                                                                  |
| Undo, redo                                                                 | From the toast and the keys; covers reassignment                                                                                                                                                                       |
| Recurring event moved, resized or reassigned                               | The bar waits at the drop under the scope question; Cancel puts it back                                                                                                                                                |
| Blocked drop                                                               | §8.2: bar returns, reason shown, nothing is sent to `onEventChange`                                                                                                                                                    |
| Overlap not allowed                                                        | The target span is marked while dragging; create by drag stops at the neighbour's edge                                                                                                                                 |
| Read-only timeline or row                                                  | No draft on click, no handles, the menu holds only Open; the row carries a lock cue with a tooltip, not colour alone                                                                                                   |
| Event with several resources                                               | A bar in each row, linked: hovering or focusing one lights the others; moving one in time moves all                                                                                                                    |
| Event's resource removed while it shows                                    | The bar leaves with the row; with `unassigned` it moves to the Unassigned row                                                                                                                                          |
| Event dragged into a collapsed parent                                      | Holding over the header for the hover delay expands it; a drop on the collapsed parent assigns to the parent                                                                                                           |
| Event starting or ending outside the range                                 | Clipped at the edge with a continuation cue; its edge on that side can't be resized                                                                                                                                    |
| Event shorter than a readable bar                                          | A minimum visual width with the true time in the label and tooltip                                                                                                                                                     |
| More lanes than `maxLanes`                                                 | "+N more" over the crowded span; the popover lists them and each row can be dragged out of it                                                                                                                          |
| Cancelled, tentative                                                       | As the Event Calendar: struck through and hidden by default, striped outline                                                                                                                                           |
| Past time                                                                  | Past bars and slots dim one step                                                                                                                                                                                       |
| Now outside the range                                                      | No now line; Today brings it back                                                                                                                                                                                      |
| Very long titles, large numbers                                            | Titles truncate with the full value in a tooltip; times and counts never truncate                                                                                                                                      |
| Thousands of resources                                                     | Virtual rows; expand all stays instant because heights come from the model                                                                                                                                             |
| Invalid data                                                               | An event whose end isn't after its start, an unparsable date or a resource cycle throws a typed error in development and is skipped with one warning in production (to confirm against the event model's current rule) |
| Component unmounts mid-request                                             | The loader's request aborts; a pending change still settles in the store if the store outlives the view                                                                                                                |
| Reduced motion                                                             | Fades only: no settle travel on drop, no expanding rows                                                                                                                                                                |
| Time zone change (prop)                                                    | The axis and every bar recompute; the scroll keeps the same instant at the start edge                                                                                                                                  |

---

## 10. Design-system fit

- **Surface:** `variant="card"` (level 2) or `flat`, as the Event Calendar and Data Table. The header is the same toolbar pattern, with the same parts in the same order as the calendar's.
- **Grid:** hairlines at `border/60`, the major tier full strength and the minor at half. Group header rows take the `bg-hover` wash across the whole width. The now line is `destructive` with a dot at the header.
- **Bars:** the Event Calendar's chip tokens (`--event-calendar-fill`, `-text`, `-foreground`, `-border`) from `palette-model`, so an event is the same colour in both components. The soft wash with a start bar by default, solid when selected or dragging.
- **Density:** row lane height, bar text and header controls from `--density-*`. Compact, default and spacious.
- **Drag:** the lifted bar takes `shadow-surface-4` on the press timing and settles on the move timing.
- **Dense grids:** past a bar count in view, bars drop their blur and mix the wash into the surface, the rule the calendar found at about 200 frosted chips.
- **Sounds and haptics:** `tick` on drop and resize release, `popup` on popovers, a haptic per snap crossed on native.
- **Cursors:** pointer on bars, `ew-resize` on bar edges, `col-resize` on column edges, `grabbing` while dragging.
- **Placeholders:** every look in `registry/styles/fabricator/resource-timeline.css` as `cn-resource-timeline-*`, under `/* MARK: Resource Timeline */`.
- **No ancestor `:has()`**, no transitions on inherited properties, `contain: content` on the scroll body.

---

## 11. Performance

### 11.1 Rules

- **Only what shows.** Rows in view plus a buffer; in each, bars inside the time window. 1,000 resources and 10,000 events in a week mount a few dozen rows and a few hundred bars.
- **No measuring.** Row heights and bar boxes are arithmetic from the model, so virtual rows never read layout.
- **Stable identity.** Unchanged events keep their objects (the store already guarantees it), lanes are stable, and a bar is memoized on its event, box and pending state. A move re-renders two rows.
- **A cheap bar.** Plain markup: no primitive part, Tooltip or Popover per bar.
- **No drag state in React.** Preview by transform; one commit on drop.
- **CSS variables for zoom and widths,** written on the root, read by gradients and bars. No per-bar style writes while zooming where the fraction is unchanged.
- **One query per change.** The store's index answers the range; bucketing and lane packing rerun only for rows whose events changed.
- **Formatting is cached** (`Intl.DateTimeFormat` instances and label strings), as the calendar's is.

### 11.2 Budgets

Targets for Phase 0 to confirm or correct on a production build, in a Fabricator-only page and in the docs shell:

| Scenario                                                | Target           |
| ------------------------------------------------------- | ---------------- |
| Day, 200 resources, 2,000 events in range: first render | ≤ 120ms          |
| Vertical fling over 1,000 resources                     | No blank rows    |
| Horizontal scroll, 500 bars in the buffer               | ≤ 16ms per frame |
| Drag or resize frame                                    | ≤ 16ms           |
| Next or previous range (cached)                         | ≤ 80ms to paint  |
| Expand all on 1,000 resources                           | ≤ 100ms          |
| Create, move or reassign one event (optimistic)         | ≤ 50ms to show   |
| Index and bucket 100,000 loaded events                  | ≤ 150ms cold     |

### 11.3 Bench

`tmp/resource-timeline/bench.mjs` on a temporary example with a fixed seed (1,000 resources in 20 groups, 100,000 events over a year), against a production build. Docs previews are `type="frame" fit`, so the demo restyles only its own elements.

---

## 12. Accessibility

- **Roles:** the resource area is a `treegrid` (`aria-level`, `aria-expanded`, `aria-rowindex` against `aria-rowcount`, since rows are virtual). Column headers are `columnheader`s. Each row's time lane is a `gridcell` named with the resource and the range.
- **Bars** are buttons named "Masterclass, Auditorium A, 10:00 to 13:00, Work calendar", with pending, tentative and read-only states in the name.
- **Empty time:** the focus cursor announces "Auditorium A, Thursday 10 December, 10:00".
- **Every drag has two other paths:** grab and arrows, and the menu's Edit, Move to resource and Duplicate.
- **Announcements:** a polite live region says what each move, resize, reassign, create, delete and undo did, blocked drops with their reason, and the range after navigation.
- **Focus:** opening details moves focus into the panel and closing returns it to the bar; deleting moves it to the slot; a virtual row that holds focus stays mounted while scrolled away.
- **Colour:** never alone. Read-only rows have a lock, blocked targets a sign, pending a spinner.
- **Contrast:** bar text and fills pass 4.5:1 on every surface the grid uses; the contrast test covers the timeline's tokens.
- **Native:** every bar is an accessible element with the same label and custom actions (Move earlier, Move later, Move to previous resource, Move to next resource, Lengthen, Shorten, Delete). Rows expose expanded state.

---

## 13. React Native

Our own renderer, since no library draws this and FullCalendar can't run there.

- **Same exports, props and callbacks** as web (contract 9). Dated `parity-exceptions.json` entries for what has no native counterpart: column resize handles, right-click, the shortcut dialog, Ctrl-wheel.
- **Rows:** Legend List over the model's flat rows with known heights. The resource column is pinned at the start; the time header is pinned at the top; both follow the canvas scroll through shared values, so there is one gesture owner.
- **Bars:** plain views positioned from the model's fractions; only those in the window mount.
- **Gestures** (Gesture Handler, Reanimated worklets): hold to lift, drag across time and rows with edge auto-scroll, handles on the selected bar to resize, hold on empty time to draft, pinch to zoom the slot width. Hit-testing calls the same model functions; the ones used on the UI thread are written worklet-safe (no `TZDate` inside them: instants and precomputed axis segments only).
- **Chrome:** rn-primitives parts; details and quick create in a sheet on phones and a popover on tablets; the panels are the Event Calendar's native ones.
- **Layout:** a phone shows one resource column and the Day view; a tablet shows every column that fits and Week.
- **Known traps to plan for:** taps read as long presses under load on the simulator, auto-basis rows overflow (use `shrink-0` and explicit widths), Hermes lacks `Intl.DateTimeFormat#formatRange` (the event model already joins ranges itself).

---

## 14. Registry items and files

| Path (under `apps/web/registry/`)                                                          | What                                                                       |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `fabricator/shared/hooks/use-event-store.ts`                                               | Extracted from `use-event-calendar.ts`                                     |
| `fabricator/<base>/ui/event-calendar-panels.tsx`                                           | Extracted from `<base>/ui/event-calendar.tsx`                              |
| `fabricator/shared/lib/timeline-axis-model.ts` + test                                      | Scales, positions, snapping, DST, hidden time, zoom                        |
| `fabricator/shared/lib/resource-timeline-model.ts` + test                                  | Tree, grouping, lanes, heights, windows, hit-testing, keyboard, drop rules |
| `fabricator/shared/hooks/use-resource-timeline.ts`                                         | The controller                                                             |
| `fabricator/shared/ui/resource-timeline-grid.tsx`                                          | The scroller, header tiers, rows, now line: the renderer                   |
| `fabricator/shared/ui/resource-timeline-event.tsx`                                         | The bar                                                                    |
| `fabricator/shared/ui/resource-timeline-drag.tsx`                                          | The pointer adapter                                                        |
| `fabricator/<base>/ui/resource-timeline.tsx`                                               | Root, header parts, settings, "+N more"                                    |
| `styles/fabricator/resource-timeline.css`                                                  | `cn-resource-timeline-*` rules                                             |
| `native/ui/resource-timeline.tsx`, `-grid.tsx`, `-event.tsx`, `-drag.tsx`                  | The native item                                                            |
| `native/ui/event-calendar-panels.tsx`                                                      | Extracted from the native Event Calendar                                   |
| `styles/native/resource-timeline.css`                                                      | Native rules, same placeholder names                                       |
| `examples/<base>/resource-timeline-*.tsx`, `examples/native/resource-timeline-example.tsx` | Demos (§15)                                                                |
| `fabricator/__tests__/resource-timeline.browser.mjs`                                       | Browser suite                                                              |

The web item declares `date-fns`, `@date-fns/tz@^1.5.0`, `@tanstack/react-virtual@^3.14.32` (all already used by the Event Calendar) and `registryDependencies` on `@fabricator/event-calendar-model`, `@fabricator/event-calendar-panels`, `@fabricator/palette-model`, `button`, `select`, `toggle-group`, `popover`, `drawer`, `dropdown-menu`, `context-menu`, `tooltip`, `kbd`, `skeleton`, `empty`, `alert`, `density`, and `toast` on Base UI or `sonner` on Radix and Aria through `meta.baseRegistryDependencies`. It does not depend on `event-calendar`. Its colour variables ship in `cssVars` (contract 4). The native item declares `@legendapp/list`, `react-native-reanimated`, `react-native-gesture-handler`, `date-fns` and `@date-fns/tz`.

---

## 15. Docs, examples and site

- **Docs page per base** (`content/docs/components/<base>/resource-timeline.mdx`): Preview, Installation, Usage, Composition, Resources (nesting, groups, columns), Views, Loading data, Editing and callbacks, Rules (overlap, `canDrop`), Using it with Event Calendar, Recurring events, Time zones, Customising bars, API reference, Accessibility, Keyboard shortcuts.
- **Advanced references** under `content/docs/advanced/resource-timeline/`: `resources`, `events`, `navigation`, `controller`, `with-event-calendar`.
- **Examples:** `resource-timeline-demo` (rooms by building, the card's first screenshot as the target), `resource-timeline-loader` (1,000 resources, 100,000 events, a mock server with latency and failures), `resource-timeline-calendar` (one store, a Calendar and Timeline switch, URL state), `resource-timeline-columns`, `resource-timeline-rules` (capacity through `canDrop`, no overlap), `resource-timeline-read-only`, `resource-timeline-custom-event`, `resource-timeline-states` (loading, empty, error).
- **Block:** `resource-timeline-01`, on web and native.
- **Group and catalog:** the six steps in `docs/COMPONENT-GROUPS.md` (`GROUP_BY_SLUG`, `meta.json` per base, the skill's catalogue, the native demo, tests). No homepage card, like the Data Table and Event Calendar.
- **Elsewhere:** the unreleased changelog section and `new` frontmatter, `llms.txt` and the `.md` export, both DESIGN.md files (a "Resource timeline" entry and when to pick it over the calendar or a table), `skills/fabricator/components.md`, `packages/html` (an element or an entry in `exceptions.json`).
- **Edits to settled documents:** `COMPONENTS.md` Dependencies (the timeline's canvas drag is its own pointer adapter; `lib/sortable.tsx` stays for lists) and "Logic lives in models" (add the two models to the list to copy from); `docs/COMPONENT-GROUPS.md` (add `resource-timeline` to the Advanced examples); `docs/plans/event-calendar.md` §2 Later and §5.4 (resource views now have a free route).

---

## 16. Testing and phases

### 16.1 Testing

TDD on the models, Vitest, colocated.

- **Axis:** range and slots per view, both header tiers, offsets and their inverses, snapping, DST in three zones, hidden hours and weekends, zoom thresholds.
- **Timeline model:** tree building, missing parents and cycles, grouping order, expansion, lane packing and its stability across a move, `maxLanes` overflow, row heights, windows, hit-testing, every drag result (move, reassign with one and with several resources, resize, duplicate), blocked results and reasons, keyboard nudges across group headers and collapsed rows.
- **Store:** the Event Calendar's existing tests keep passing after the extraction, plus two controllers on one store (a change in one shows in the other, one undo stack, one fetch per month).
- **Browser** (each base, dev server up): create by drag, move, reassign, resize, Alt-duplicate, blocked drop, "+N more", expand and collapse, column resize, keyboard grab and move, undo, the recurring scope dialog, the store shared with a calendar, axe in light and dark at 1280 and 390 wide.
- **Bench:** §11.2 on a production build.
- **Native:** the shared models' tests cover logic; `bun run demo react-native:check`; simulator checks on iPhone, iPad and Android in light and dark; `packages/tests` installs the item into a fresh project on every CLI template.

### 16.2 Phases

Sizes are rough, for one person. Each phase ends with its checks green and this plan's status updated.

| Phase | What                                                                                                                                                                                                                                                                                                                     | Size         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| 0     | **Spike, go or no-go.** A throwaway grid in `tmp/resource-timeline/`: sticky header and area in one scroller with virtual rows, 1,000 rows and 500 bars, a pointer drag, on Chrome, Safari and Firefox. A native scroller with a pinned column and header on an iPhone. Measure §11.2. Confirm the name is free upstream | 3 to 4 days  |
| 1     | **Extraction.** `event-calendar-model`, `use-event-store`, `event-calendar-panels` on web and native; `resourceIds` on `CalendarEvent`. Event Calendar tests and parity unchanged. Shipped as its own change                                                                                                             | 1 week       |
| 2     | **Models and controller.** The axis and timeline models test first, `useResourceTimeline`. No UI                                                                                                                                                                                                                         | 1 week       |
| 3     | **Web renderer on Base UI.** Grid, header tiers, resource area, rows, bars, lanes, now line, the style map, the registry item. Read-only works from two props                                                                                                                                                            | 2 weeks      |
| 4     | **Interaction.** Drag to create, move, reassign, resize, duplicate, rules and blocked drops, the keyboard map, announcements, panels wired, Undo, "+N more", column resize, zoom                                                                                                                                         | 1.5 weeks    |
| 5     | **States, phone, Radix and Aria.** Every row of §9, the narrow layout, the two other bases, the bench against §11                                                                                                                                                                                                        | 1 week       |
| 6     | **Native.** The renderer, gestures, chrome, accessibility actions, tablet layout, `native:parity --strict`                                                                                                                                                                                                               | 3 to 4 weeks |
| 7     | **Docs and release.** Docs per base, references, examples, the block, the skill, changelog, settled-document edits, captures, the definition of done                                                                                                                                                                     | 1 week       |

**No-go on Phase 0** (sticky parts plus virtual rows can't hold the frame budget): the resource area and the canvas become two panes with synced scroll. The models and API don't change.

### 16.3 Risks

| Risk                                                                          | Response                                                                                                   |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| The extraction breaks the Event Calendar                                      | Its own phase and change, gated on the existing suites, re-exports for every moved name                    |
| Sticky header, sticky area and virtual rows fight in Safari                   | Phase 0 measures it on three engines; the fallback is two synced panes                                     |
| Our own drag is less robust than a library's (scroll during drag, touch, pen) | One adapter file, the calendar's `useDragCreate` as the base, a browser suite per input type               |
| Row heights jump when lanes change after a drop                               | Stable lane packing; height changes animate on the move timing and the scroll anchor holds the dragged row |
| DST and hidden hours produce off-by-one slots                                 | The axis works in instants with fixtures in three zones before any UI                                      |
| Native renderer scope delays the release                                      | Web can ship first with a dated `component` exception; the API is final either way (§17)                   |
| Worklet hit-testing drifts from the JS model                                  | One set of functions, written worklet-safe, tested once                                                    |
| Someone reads FullCalendar Premium source for reference                       | §3's clean-room rule, repeated in the item's header comment                                                |
| The docs site's `:has()` rules slow scrolling, as they did the Data Table     | Bench with and without the site CSS; frame previews                                                        |
| People expect Gantt features (dependencies, progress, milestones)             | The docs say plainly this is resource scheduling and name `gantt` as planned                               |

---

## 17. Decisions for you

**1. Name.**
Pick: `resource-timeline`, because it says what it draws and leaves `gantt` and the calendar's "scheduler" wording alone.
Alternative: `scheduler`, the word the paid libraries sell under, which the Event Calendar's description already uses for itself.

**2. Where the resource lives on an event.**
Pick: `resourceIds?: string[]` on `CalendarEvent`, because both components then read one event shape and a meeting can hold two rooms.
Alternative: an accessor prop (`getResourceIds(event)`) that keeps the event type untouched but makes every drop need a second writer function.

**3. The extraction.**
Pick: extract `event-calendar-model`, `use-event-store` and `event-calendar-panels` first, because without it the timeline either installs FullCalendar or duplicates about 4,000 lines.
Alternative: copy what the timeline needs and reconcile later, faster now and a guaranteed drift between the two.

**4. Release shape.**
Pick: web first with a dated native exception, because the native renderer is three to four weeks of new gesture work and the API is final either way.
Alternative: web and native in the same release, true to "cross-platform" on day one and a month later.

**5. Scroll structure.**
Pick: one scroller with sticky parts, because it gives one scrollbar per axis and no sync lag.
Alternative: two synced panes, simpler stacking and a visible lag on fast flings.

**6. Where it's built.**
Pick: a `feat/resource-timeline` branch off `main`, with the extraction as its first pull request.
Alternative: the next release branch, which ties the timeline to that release's date.

---

## 18. Not verified

- That upstream's catalog has no `resource-timeline` item (Phase 0, `shadcn view`).
- Sticky positioning on both axes with virtual rows at the frame budget in Safari and Firefox.
- Every budget in §11.2: targets, not measurements.
- How the event model treats an event whose end isn't after its start today (§9's invalid data row follows whatever it does).
- Whether the native panels split cleanly from `native/ui/event-calendar.tsx`; the file was listed, not read in full.
- Whether `lib/sortable.tsx`'s `useDraggable` could carry a free two-axis drag with snapping. D9 assumes our own adapter is simpler; Phase 0 can overturn it.
- Legend List with a pinned column and a pinned header driven by shared values on Android.
- The feature lists of FullCalendar Premium, Bryntum and DHTMLX beyond what their public pages say; none was read for this plan.

---

## 19. What was built (2026-12-24)

**Changed against the plan**

- Base UI only: Radix and React Aria left the library before the build.
- Web and native in one release (decision 4), on the current branch (decision 6).
- Native draws rows with its own windowing instead of Legend List: names and time are two scroll views that share one vertical scroll, and rows mount in steps.
- Native resizes by holding within 18 points of an event's end, as the native Event Calendar does, instead of handles on a selected bar.
- Native has no right-to-left layout: nothing in the native tree mirrors yet.
- The bench is a fixture of the repo's own (`bun run perf resource-timeline`), not a script in `tmp/`.
- The block's calendar shows your bookings read-only, so every change passes the timeline's rules. The shared store has its own docs example.

**Measured** on the web in headless Chrome, a production bundle, 1,000 resources and 100,000 events:

| Scenario          | Target           | Result                                             |
| ----------------- | ---------------- | -------------------------------------------------- |
| First render      | ≤ 120ms          | 138ms of script, at five times the planned rows    |
| Vertical fling    | No blank rows    | 0 blank frames of 40, worst frame 19ms             |
| Horizontal scroll | ≤ 16ms per frame | 0 blank frames of 40, worst frame 18ms, no renders |
| Drag, 40 moves    | ≤ 16ms per frame | No React commits, 5ms of script in all             |
| Next day          | ≤ 80ms           | 13ms of script                                     |
| Expand all        | ≤ 100ms          | 5ms of script                                      |
| Drop              | ≤ 50ms           | 27ms of script                                     |

**Seen working:** iPhone and iPad simulators in light and dark, an Android emulator in dark (opening, moving, creating).

**Left**

- Real phones, and frame rates in a release build. The native checks ran on simulators with a development build.
- Android flings and sideways scrolling, and light mode there.
- Safari and Firefox.
- The block's React Native screen, under a dated exception.

---

## Done when

- [ ] The Event Calendar behaves as before on all three bases and native after the extraction, with every former export still exported.
- [ ] `<ResourceTimeline resources events onEventChange />` gives the full default experience on Base UI, Radix and React Aria, and on React Native or under a dated exception.
- [ ] One `useEventStore` drives an Event Calendar and a Resource Timeline in the same page: shared changes, one undo stack, one fetch per month.
- [ ] Every row of §9 is reachable in an example and checked in light and dark, keyboard only, at phone and desktop widths, axe clean.
- [ ] §11.2's budgets are measured on a production build and recorded here.
- [ ] `bun run check`, `bun run test`, a full `bun run registry:build` and the area docs' own checks pass; the unreleased changelog has its section.
