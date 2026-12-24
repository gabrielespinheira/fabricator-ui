# Controls: a composable settings panel

Status: built on web and React Native, not released. `Controls` is a placeholder name: renaming it before release is a find and replace.

## Goal

An Advanced component, on the scale of Data Table, for the settings panels of design tools, editors, playgrounds and app builders: Width, Corner radius, Fill, Easing. Compact rows on one grid, a wide set of value controls, and a store that keeps a panel of hundreds of rows at the display's frame rate. Same API on React web and React Native.

Field stays the form component: a label over an input, validation, submit. Controls edits live values, with no submit.

`docs/plans/field-inspector.html` is the visual reference. Its "inspector" naming is superseded: `controls`, `Controls` and `Control*` are the names here.

## Decisions

| Question             | Decision                                                                                                                                                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One item or several  | One registry item, `controls`, in eleven UI files. Each is its own package subpath, and `controls` re-exports them all, so one import works and bundlers drop what isn't used.                                               |
| Where values live    | A store per panel (`createControlsStore`), keyed by path (`shadow.x`, `stops.0.color`). A row subscribes to its own path, so a drag renders one row. App code reads the same store outside the panel with `useControlValue`. |
| Props or composition | Both. `<ControlNumber label="Width" name="width" />` draws its own row; inside `<Control label="Size">` the same component is only the control, and several share the row.                                                   |
| Standalone use       | Every value control also takes `value`, `defaultValue` and `onValueChange` and works without a panel.                                                                                                                        |
| Number entry         | A plain spinbutton input on the shared model, with arithmetic (`320/2`), drag to scrub on the label or prefix, Shift ×10 and Alt ×0.1. Base UI's Number Field mounts several times the elements and effects per row.         |
| Schema               | `ControlsFields` draws rows from a typed list, for panels that come from data. It is a thin layer over the same components, in `controls-fields.tsx`.                                                                        |
| Rows                 | Each value control is memoized on what it was given, so a parent that holds the values and renders on every frame still draws one row.                                                                                       |
| Heavy editors        | On the web the colour picker loads on first open or intent, as performance-2 asks of popups. A native bundle already holds it.                                                                                               |

## Parts

- **Structure:** `Controls`, `ControlsHeader`, `ControlsTitle`, `ControlsActions`, `ControlsTabs`, `ControlsTabsPanel`, `ControlsBody`, `ControlsSearch`, `ControlsEmpty`, `ControlsFooter`, `ControlsReset`, `ControlsCopy`, `ControlGroup`, `ControlSeparator`, `Control`
- **Numbers:** `ControlNumber`, `ControlSlider`, `ControlRange`, `ControlAngle`
- **Layout:** `ControlVector`, `ControlPoint`, `ControlSize`, `ControlSides`, `ControlCorners`, `ControlAlignment`
- **Choices:** `ControlSegmented`, `ControlBoolean`, `ControlSwitch`, `ControlCheckbox`, `ControlSelect`, `ControlCombobox`
- **Text:** `ControlText`, `ControlTextarea`, `ControlValue`, `ControlButton`
- **Colour:** `ControlColor`, `ControlGradient`, `ControlFill`
- **Files:** `ControlImage`, `ControlFile`
- **Motion:** `ControlEasing`, `ControlSpring`, `ControlTransition`
- **Structures:** `ControlObject`, `ControlList`, `ControlVariable`
- **Schema:** `ControlsFields`
- **State:** `createControlsStore`, `useControlsStore`, `useControls`, `useControlValue`, `useControlValues`, `useControl`, `MIXED`, `mergeControlValues`

## States

| State            | What people see                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Default          | Grey label, filled control                                                                                     |
| Modified         | A dot after the label. Pointing at it, or focusing it, turns it into Reset. On native it is the reset arrow    |
| Mixed            | "Mixed" in place of the value, no unit. Typing or stepping sets every item                                     |
| Invalid          | Red label, red frame, the message under the control                                                            |
| Disabled         | Dimmed, not focusable. A whole group or panel can be disabled                                                  |
| Read only        | Full contrast, focusable, no scrub or steppers                                                                 |
| Bound            | A chip with the variable's name replaces the control; × detaches it                                            |
| Hidden           | `when` isn't met: the row leaves the layout, its value stays. `when` is a value, a list of them, or a function |
| Searching        | Groups open and show only matching rows; no match shows `ControlsEmpty`                                        |
| Empty group/list | One muted line, with the add action when there is one                                                          |
| Loading          | `loading` on `Controls` or a row holds the control's height with a skeleton                                    |
| Failed upload    | The file row shows the error and Retry                                                                         |
| Narrow           | Under 240px a row stacks its label over its control                                                            |

## Keyboard and touch

Arrows step, Shift ×10, Alt ×0.1, Page Up and Down ×10, Enter commits and selects, Escape puts back the value the edit started from. Segmented rows are radio groups. Lists reorder with Alt+Shift+arrows as well as by dragging. On native a horizontal drag on a number row's label scrubs it, a vertical one scrolls the page, and pulling 56pt away from the row takes small steps. Editors open in a sheet on a phone and a popover on a tablet.

## Performance budgets (`controls-panel` fixture)

| Scenario                                | Budget                                                |
| --------------------------------------- | ----------------------------------------------------- |
| 200 number rows, one scrubbed 60 frames | At most 1 component render per frame, 0 page restyles |
| Typing in the search of 200 rows        | Only rows whose match changed render                  |
| Setting one value from outside          | 1 row renders                                         |
| 200 number rows mounted                 | At most 9 elements a row                              |

## Checklist

- [x] Shared model and store, with tests
- [x] Web: structure, numbers, choices, text
- [x] Web: layout, colour, files, motion, structures, schema
- [x] Style map, examples, docs page, group, catalogue card
- [x] React Native: the same parts, styles, example
- [x] Perf fixture and package budgets
- [x] Changelog, DESIGN.md, skill entry
- [x] Checks: `check`, `test`, builds, browser, axe, iPhone and iPad simulators (Android not run)
