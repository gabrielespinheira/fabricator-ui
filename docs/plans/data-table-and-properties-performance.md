# Faster Data Table sorting and Properties timestamps

Status: implemented, verification gaps recorded below

## Goal and scope

Reduce the cost of sorting option-backed columns and displaying dates with times on web and React Native. Start with sorting because it saved the most time per operation. Preserve the [Data Table](../../apps/web/content/docs/components/data-table.mdx) and [Properties](../../apps/web/content/docs/components/properties.mdx) contracts, including custom sorting, stored values and display text. Search, filtering, virtualization, network delays and visual design stay unchanged.

## Implementation results

Run `bun apps/web/registry/fabricator/__tests__/perf/table-properties.bench.mjs 4edeaa21` from the repository root. The [runner](../../apps/web/registry/fabricator/__tests__/perf/table-properties.bench.mjs) bundles the baseline and working tree together, then compares results outside each timed interval. The following medians are in milliseconds across 11 measured runs per version.

| Operation                               |           Node 22.24.0 |              Bun 1.4.4 |
| --------------------------------------- | ---------------------: | ---------------------: |
| 10,000 rows, 1,000 owners               | 383.13 → 21.12 (18.1×) | 329.46 → 21.10 (15.6×) |
| 10,000 rows, 10 owners                  |           11.40 → 9.02 |           10.85 → 8.95 |
| 10,000 rows, two tags each, 500 choices |         371.02 → 40.64 |         504.18 → 38.49 |
| 1,000 timestamps                        |   27.94 → 1.65 (16.9×) |   19.60 → 1.12 (17.6×) |
| 1,000 dates without times               |            1.22 → 1.15 |            0.73 → 0.67 |

In Chromium, `bun run perf table-properties --compare` measured scripting for a keyboard sort through the hook at 392.25 → 33.13 ms and rendering 1,000 timestamps at 30.04 → 7.43 ms. Layout took 0.10 → 0.10 ms and 1.22 → 1.24 ms respectively. The fixture displays the first and last owner and checks all rendered timestamps. It excludes network and loader delays. These single browser runs do not establish native or library-wide speedups.

The live zone test exposed stale calendar dates when switching from UTC to Los Angeles across midnight. Both date and time formatters now use UTC internally with local fields read from each instant. The benchmark checks the warm cache against fresh local formatters in UTC, Los Angeles and Lisbon.

All 136 focused tests passed in UTC and Europe/Lisbon, including custom sorting, local and server ordering with a secondary key, duplicate choices and work counts. The registry build, strict native parity, both local install dry runs, React build and size check, React Native build, root check and root tests passed. The full test run used `VITEST_MAX_WORKERS=3 bun run test --concurrency=2` after unrelated timing failures under load.

## Platform checks and remaining gaps

- Web previews passed axe at 390 and 1280 pixels in light and dark. Tab and Enter sorted Owner ascending in the running Data Table demo. Full-page axe reported region violations on the docs pages and changelog, plus an empty table header and duplicate pagination landmarks on the Data Table page. The shared model changes leave this markup unchanged.
- The iPhone and iPad runner initially logged two launch errors on the default Metro port. A temporary copy pointed at the worktree port passed 250 screens with a 300 ms settle interval and zero warnings. On a read-only Android emulator, the installed Worklets version was incompatible, so a fresh debug build was used. Stage sorted with Lead first. Android and iPad displayed the January 12 kickoff at 9:30 AM.
- Native demos use different data from the web previews. Native timing, identical cross-platform fixture output, VoiceOver and TalkBack were not verified. There were no component layout or styling changes.

## Prototype evidence

An isolated prototype against `dafd36d2` produced these median times in milliseconds. Each pair shows baseline → prototype. Both versions returned identical results on every timed run.

| Operation                                      |   Node 22.24.0 |      Bun 1.4.4 |
| ---------------------------------------------- | -------------: | -------------: |
| Sort 10,000 rows by person, 1,000 owners       | 375.48 → 20.56 | 322.72 → 20.64 |
| Same sort, 10 owners                           |   10.17 → 8.70 |   11.03 → 9.01 |
| Sort 10,000 rows by two tags each, 500 choices | 359.24 → 40.74 | 479.76 → 36.90 |
| Format 1,000 timestamps                        |   27.43 → 2.05 |   19.38 → 1.20 |
| Format 1,000 dates without times               |    1.11 → 1.17 |    0.74 → 0.76 |

These figures cover `queryRows` and `formatPropertyDateValue` in isolation. Browser interaction latency and native rendering remain unmeasured. The local prototype passed 130 existing model tests and two comparison tests. Its files under `tmp/1844/` are ignored, so the permanent checks must run on a fresh checkout.

## Technical approach

**Data Table.** In [the model](../../apps/web/registry/fabricator/shared/lib/data-table-model.ts), introduce a comparator factory. On first comparison, index each option value by its first label and position. Today each label lookup scans the options and each status comparison rebuilds the order array. A single pass per sorted column replaces those repeated scans. Keep `compareCellValues` available for one-off calls and share its comparison rules with the indexed path.

Prepare one comparator per active sort in `queryRows`. In [useDataTable](../../apps/web/registry/fabricator/shared/hooks/use-data-table.ts), prepare it in `getTypeDefaults` alongside the existing column defaults. The hook already memoizes columns by column definitions and locale. Keep the index local to that comparator so new definitions get fresh labels and ranks, unused columns allocate no map, and server requests share no mutable state. Preserve caller overrides.

**Properties.** In [the property model](../../apps/web/registry/fabricator/shared/lib/property-model.ts), reuse `Intl.DateTimeFormat` inside `formatPropertyTime`. Normalize the hour cycle to default, `h12` or `h23` before lookup, bounding the cache at three formatters for the fixed locale and local time zone. Keep the numeric hour and two-digit minute settings. The standalone clock uses different padding and optional seconds, so keep its cache separate. Cache only formatters. Read each instant and relative day afresh. Check for stale local time after a system zone change before shipping a long-lived cache.

Both platforms already consume these shared files. No schema change, migration, new dependency or platform exception is expected. Either optimization can be reverted independently.

## Implementation

- [x] Add regression cases to [Data Table tests](../../apps/web/registry/fabricator/shared/lib/data-table-model.test.ts) and [Properties tests](../../apps/web/registry/fabricator/shared/lib/property-model.test.ts). Capture baseline outputs and demonstrate repeated option reads and formatter construction before changing either path.
- [x] Preserve the seeded model benchmark in the repo and add a focused `table-properties` fixture to the [component performance harness](../../apps/web/registry/fabricator/__tests__/perf/run.mjs) that exercises local table sorting and timestamp rendering. Record the baseline against the unmodified revision.
- [x] Implement the lazy option index and wire it into both local sorting and server queries. Verify custom sort functions and replacement column definitions.
- [x] Implement bounded formatter reuse. Verify hour-cycle isolation, range endpoints and local time behavior.
- [x] Rebuild the registry, verify both installed items, run the checks below and record before/after results with runtime versions. Review both linked guides for accuracy and record user-visible performance improvements in the unreleased changelog with both slugs under `updated`.

## Acceptance Criteria

| Outcome                       | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local and server sorts agree  | Sort the same rows through the hook and `queryRows` ascending, descending and with a secondary key. Compare ordered IDs with baseline for blank cells, ties, unknown IDs, duplicate options, arrays and empty data. Status follows option order. People and tags follow localized labels.                                                                                                                                                                                                       |
| No stale or unnecessary index | Count option reads across repeated comparisons. Expect one indexing pass per used column and zero for unsorted columns. Replace columns with reordered statuses and renamed owners, then change locale and sort again. Verify the new order and that a custom sort still wins.                                                                                                                                                                                                                  |
| Date output stays identical   | Compare exact strings with baseline for date-only, timed, mixed ranges, invalid inputs, midnight, DST boundaries and server rendering with no today value. Alternate 24-hour, 12-hour and default settings. Repeat in UTC and Europe/Lisbon. After a live zone change, compare with a fresh formatter and address any new stale output.                                                                                                                                                         |
| Formatter work stays bounded  | With a fresh module, count time formatter constructions separately from day formatters. Expect zero for date-only values, one for 1,000 timestamps in a single cycle and at most three across all settings in a stable zone.                                                                                                                                                                                                                                                                    |
| Gains reproduce               | Use seed 42 for rows, 17-minute intervals from 2026-01-01 UTC for timestamps and the 24-hour setting. Alternate baseline and candidate, discard two warm-ups and compare the median of 11 measured runs per version and runtime, including index creation. Assert equal results outside timing. Target at least 10× on the 1,000-owner and timestamp cases in both runtimes. Investigate any repeatable slowdown on small lists, tags or date-only controls. Gate CI on output and work counts. |
| Measurements reflect real use | Run the new fixture with `bun run perf table-properties --compare` before committing. Separate scripting and rendering from simulated loader delays. Verify matching rows and timestamps on web, iOS and Android. Report platform timings separately and limit speed claims to measured paths.                                                                                                                                                                                                  |

## Definition of Done

Complete every checklist item and verify every criterion. Run `bun run registry:build`, `bun run check` (lint, types and formatting) and `bun run test`. From `apps/web`, run `bun run native:parity`, `bun run react:build`, `bun run react:size` and `bun run react-native:build`. Check local Base UI installs of both items with `shadcn add --dry-run` and inspect generated native output. Follow the [component checks](../../COMPONENTS.md#done-when) for both previews, including matching captures, phone and desktop widths, both themes, keyboard and axe. Record unresolved checks here before marking the plan done.
