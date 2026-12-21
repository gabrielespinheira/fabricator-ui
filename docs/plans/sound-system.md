# Fabricator UI sound system

Second pass implemented · 13 December 2026 · Web, desktop and React Native

## Implementation and listening notes

All 32 names remain available. Tabs use a fixed 78 ms wooden note, and a destructive button gets a neutral press. The app owns the result of a deletion, clipboard write, hold or slide. The [playground](../../apps/web/components/foundations/sound-demos.tsx) demonstrates local deletion with Undo and a clipboard write that can fail. The [guide](../../apps/web/content/docs/foundations/sounds.mdx) covers upgrading copied source and silencing a duplicate toast.

- The first mix made too many actions sound alike. The rapid exponential fade buried the resonance. Both players now use a linear attack, an optional decay to half amplitude and a final fade. Filtered noise starts at the same sample on each play. Listen for a dry keycap, a switch with a distinct snap after the initial movement, a drawer meeting its stop and a glass chime.
- I listened to all 32 native renders and captured all 32 catalogue previews through Chromium’s offline audio engine. The default went from 0.6 to 0.72. At 44.1 kHz the median change in native signal energy was about +2.3 dB versus the first pass, with the same playback gain. The two switch directions were within 1 dB in both engines. Peaks at full volume stayed below 0.13 in those renders, leaving headroom for six voices. Device speakers and perceived loudness still need listening tests.
- The minified web listener and engine together measured 7,902 bytes gzipped, up from 7,056 in the first pass using Bun with React external. No new runtime dependency. Native navigation items no longer copy the recipes when installed alone.
- Run `bun registry/fabricator/__tests__/sounds.browser.mjs` from `apps/web` against the local site to check the scheduled cues. The test records the oscillator frequencies and disconnects the speakers. The iPhone and iPad simulator sweeps check screen errors, not the sound or motor.
- Before release, listen on physical devices, including silent mode, haptics only, Bluetooth and a cold launch. Check delayed controlled updates in consuming apps. Web selection is read at the animation frame following input and native requests expire after 250 ms. For delayed server results, use explicit playback or a toast.

## Original proposal and baseline

**Start with one quiet, fixed sound for changing tabs.** Build the rest of the library around a soft, dry click with a rounded body and a short decay. Let weight and timing tell people what changed. Keep all 32 public names. The first pass needs no new sounds or dependencies.

For example, opening Settings plays one soft slide. Switching from Account to Privacy makes a short click. Switching back makes the same click. Tapping Account again is silent. Closing Settings plays a shorter, softer slide. There is no extra button noise underneath.

## Findings before the change

The [shared recipes](../../apps/web/registry/fabricator/shared/lib/sound-recipes.ts) already give us one place to tune both engines. The [web player](../../apps/web/registry/fabricator/shared/lib/sounds.ts) synthesizes live. The [native player](../../apps/web/registry/native/lib/sounds.ts) caches rendered WAVs. Keep both. The biggest differences come from how components choose and time their sounds.

| Finding                                                                                                                                                                                                                                                                                                       | Consequence                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| The [web listener](../../apps/web/registry/fabricator/shared/components/sound-effects.tsx) maps tab indexes to six pitches from 196 to 587 Hz. Native Tabs, Tab Strip, App Shell and Device also call `noteStep`. Web adds random pitch variation of up to ±0.6%.                                             | Reordering tabs changes their sound. The click path can replay an active tab and misses keyboard selection changes that emit no click.      |
| [Web carousel dots](../../apps/web/registry/fabricator/shared/ui/carousel.tsx) have `role="tab"`. [Native dots](../../apps/web/registry/native/ui/carousel.tsx) emit `tick`. Bottom Nav uses `tap` or `tick` on web and `tap` on native.                                                                      | The same view change sounds different depending on markup and platform.                                                                     |
| A destructive Button requests `thud` on activation. [Native calendar accessibility actions](../../apps/web/registry/native/ui/event-calendar-engine.tsx) emit it before calling `deleteEvent`. [Hold Button](../../apps/web/registry/native/ui/hold-button.tsx) emits `success` before invoking the callback. | People can hear completion even when the request later fails.                                                                               |
| Web uses an 80 ms global click filter, a 250 ms close suppression window and a one-second gesture window. Native can fire a haptic before a pending press loses to a surface.                                                                                                                                 | Test independent quick actions, incidental hover openings and doubled feedback. Timing alone cannot establish which action caused a change. |
| The [Sounds guide](../../apps/web/content/docs/foundations/sounds.mdx) promises a haptic for every cue. [Native mappings](../../apps/web/registry/native/lib/sounds-model.ts) intentionally omit several, including panel movement.                                                                           | Keep the quiet mappings and correct the guide.                                                                                              |

I rendered all 32 recipes at 44.1 kHz with the [native synth](../../apps/web/registry/native/lib/sound-synth.ts), pitch 1 and default volume 0.6. The switch-on cue carries about 8.7 dB more energy than switch-off, measured as 10 × log₁₀ of the ratio of summed squared samples. The 220 ms tab sound lasts nearly five times as long as `tap`. These measurements identify listening priorities. Perceived loudness and device playback still need review.

## Sound direction and catalogue

Use `tap` as the reference. Start with a low-pass filtered triangle or sine, a 1–3 ms softened attack and a very short, quiet contact sound. Keep enough midrange to hear it on a phone. Make a primary press feel firmer by extending the body slightly. Give surfaces a little filtered air. Reserve clearly separated tones for outcomes that need attention.

The middle column gives current recipe lengths in milliseconds, in name order. The last column gives prototype targets for listening tests. A duration includes delayed layers.

| Cue                       | Now (ms) | Proposed use and sound                                                                                                                         |
| ------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `tap`, `press`            | 45, 80   | Keep the button pair. Aim for 35–50 and 50–70 ms. Same pitch at every button size.                                                             |
| `tick`                    | 22       | Keep a 15–25 ms muted contact for link and menu activation. Soften the glassy top.                                                             |
| `note`                    | 220      | Replace the bell with one 35–50 ms selection click. Start from `tap`, slightly lighter with a soft tonal center. Fixed pitch, no random layer. |
| `pick`                    | 114      | Trim the ringing tail to 35–55 ms for radio, option, command and date selection.                                                               |
| `check`, `uncheck`        | 90, 30   | Use a 35–55 ms catch and a shorter 25–40 ms release. Fuse the two check clicks into one gesture.                                               |
| `toggle-on`, `toggle-off` | 150, 88  | Replace the liquid drop with a rounded 50–75 ms switch action. Match perceived weight, with a shorter release.                                 |
| `latch`, `unlatch`        | 54, 50   | Keep a tactile 35–55 ms pair for pressed state. Reduce the second impact.                                                                      |
| `page`, `whisk`           | 60, 150  | Use a 40–60 ms flick for paging and 65–100 ms of air for carousel steps. Same sound going either way.                                          |
| `pop`, `dismiss`          | 40, 45   | Keep menus and popovers at 35–55 ms. Reduce the bubble sweep and soften dismissal.                                                             |
| `expand`, `collapse`      | 90, 75   | Short 50–80 ms lift and return for inline disclosure.                                                                                          |
| `open`, `close`           | 340, 205 | Modal, search and command palette get one soft swell of 100–150 ms and a quieter 70–110 ms return. Remove the delayed chord.                   |
| `alert`                   | 400      | A firmer 110–160 ms version of open for a confirmation. Avoid implying failure.                                                                |
| `slide-in`, `slide-out`   | 200, 170 | Keep the air movement for drawers and sheets. Start with the panel, settle in 110–160 ms, exit in 80–120 ms.                                   |
| `thud`                    | 140      | A damped 75–110 ms landing for a completed removal. Add a little midrange so the low body translates to phones.                                |
| `copy`                    | 125      | One 45–70 ms light double contact after clipboard success.                                                                                     |
| `notify`, `success`       | 410, 420 | Neutral 80–120 ms arrival and a 120–180 ms upward resolution. Drop the long chord.                                                             |
| `warning`, `error`        | 250, 320 | A held 120–170 ms pulse versus a descending 150–210 ms pair. Separate by rhythm and contour at equal playback volume.                          |
| `notch`                   | 16       | Keep 12–20 ms at meaningful slider steps. Start with a maximum of ten per second. Value is the only automatic pitch modulation to audition.    |
| `grab`, `drop`            | 40, 90   | Keep the catch at 30–45 ms and shorten the landing to 50–75 ms. Only after a real drag starts and commits.                                     |
| `deny`                    | 205      | Shorten to 45–70 ms. Reserve for an explicit rejected action with a visible reason. Ordinary disabled controls stay silent.                    |

## When to play

**One cue per meaningful change.** A user action can start work, and a later result can deserve its own feedback. Each change has one owner. A button, its popup and its toast must never all announce the same change.

| Flow                                                                   | Expected sequence                                                                                                                                                                                                                |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Select tabs A → B → C → A, then press A again                          | Three identical `note` cues. Silence on the last press. Also test reordered, overflow, vertical and RTL lists.                                                                                                                   |
| Arrow keys, Home/End, Enter/Space, touch slide or assistive activation | Sound only when the selected value changes. Focus alone, crossing rows, canceled gestures, initial selection, restored state and rejected controlled updates stay quiet. Coalesce held-key repeats to the final selection.       |
| Open a menu, choose an option, open a dialog from another item         | `pop` on open. A choice plays `pick` once without `dismiss`. An item opening a dialog yields just `open` for that transition.                                                                                                    |
| Open a drawer, start a swipe, cancel it, then close                    | `slide-in`, silence on the canceled swipe, then `slide-out`. Escape, backdrop and close button share the same exit. No sound on animation cleanup.                                                                               |
| Delete through a confirmation                                          | Opening plays `alert`. Cancel plays `close`. Confirm and loading stay quiet. Successful removal plays `thud` once, including when the last row disappears. Suppress duplicate close and success cues.                            |
| Delete fails, times out or is undone                                   | Keep or restore the row and show the error with one `error`. Ignore stale responses after retry. A successful undo gets one `success`. A bulk operation gets one result, with `warning` and visible details for partial success. |
| Copy, save or submit                                                   | The app owns the async outcome. Play `copy` or `success` on resolution, `error` on visible failure. Unchanged toast updates, progress, background refreshes and empty initial views stay silent.                                 |

## Implementation order

1. **Prove the tab fix first.** Write failing behavior tests alongside [web sound tests](../../apps/web/registry/fabricator/__tests__/sounds.test.ts) and native feedback tests. On web, correlate activation with the selected item changing inside that list. Observe `aria-selected` and active navigation state, including keyboard paths. On native, compare the accepted value with the previous one after press or slide. Suppress intermediate [fluid tracking ticks](../../apps/web/registry/native/lib/fluid-hover.tsx) for these controls. Cover Tabs, Tab Strip, Device, App Shell, in-place Bottom Nav and carousel dots. Real route links keep `tick`. Keep `NOTE_STEPS`, `noteStep` and manual pitch options for existing callers. Remove automatic index pitch and web detuning for `note`.
2. **Resolve competing events before playback.** Extract a small pure decision function shared through the sounds registry item. Keep DOM and native adapters separate. Within an interaction, apply mute and scope first, then explicit overrides, result, surface opening, committed selection, surface closing and finally plain press. Apply the winning event to audio and independently enabled native haptics. Group by originating control or surface, including portals. Retain the 35 ms repeat guard as a backstop. Test label forwarding, rapid independent clicks, nested overlays, hover after a click, pointer cancellation and multiple providers.
3. **Give outcomes an owner.** A destructive variant alone gets a neutral press. For app-owned deletion, silence the confirm button with `data-sound="none"` and emit feedback from the actual mutation result. Use one result path, either a toast that owns the cue or manual playback with the corresponding toast silenced. Verify scoped suppression reaches portalled content on web and add equivalent per-toast suppression on native if missing. Fix premature feedback in Event Calendar and Hold Button. Audit Slide to Confirm and show both synchronous and asynchronous examples. When the component cannot observe completion, leave the result cue to the app. No backend changes are required.
4. **Tune in small batches.** Compare `tap`, `press`, `note`, `open`, `slide-in` and `thud` first. Once they work together, tune the remaining pairs and status cues against them. Remove automatic size and direction pitch variation. Preserve on-by-default behavior, volume, explicit preview, overrides and mute. Avoid loading audio while muted. Recheck preferences before delayed playback. Failed audio initialization, file writes or playback must leave the interaction usable and silent.
5. **Publish the rules with the components.** Update recipe descriptions, the Sounds guide, [playground](../../apps/web/components/foundations/sound-demos.tsx), feature tiles, homepage pads and demo buttons. Isolate preview controls from automatic clicks. Only a deliberate, labelled preview may bypass mute. Update `COMPONENTS.md`, `docs/PLATFORMS.md` and the unreleased changelog with affected component badges. Document the changed destructive default for copy-in consumers. Keep existing install paths and check the native item manifests for redundant recipe copies without breaking standalone installs.

## Acceptance

The baseline is 55 passing tests in five suites. Re-run them from `apps/web` before and after each batch.

```sh
bun run test registry/fabricator/__tests__/sounds.test.ts \
  registry/native/lib/sound-synth.test.ts registry/native/lib/sounds-model.test.ts \
  registry/native/lib/feedback.test.ts registry/native/lib/toast-model.test.ts
```

- [ ] Run the same interaction sequences on web, desktop and native. Assert cue name, count, pitch, haptic and silence. Test mute during a pending frame, hidden/background apps, device silent mode, haptics alone, volume zero and unavailable audio. All actions retain visual and accessible feedback.
- [ ] Render all recipes again on native and with Web Audio offline. Compare duration, peak, energy and onset against the baseline. Require finite samples and no clipping at maximum volume, including a six-voice stress mix. Check cold and warm starts on hardware. Record any audible lag, dropped first taps or stale cached sounds.
- [ ] Use a temporary, level-matched A/B in the existing playground. Compare current and proposed sounds in random order on headphones, phone and laptop speakers. Repeat 20 tab changes, a minute of settings edits, then drawer and delete flows. Ask listeners which action completed, which sounds distracted and whether they would leave sound enabled. Retune any mistaken success/error pair, repeated pitch change or cue people want to mute. Record the chosen mix and device results before shipping.
- [ ] Write failing tests before each behavior change. Run `bun run registry:build`, `bun run native:docs`, `bun run native:parity --strict`, `bun run check`, `bun run test`, `bun run demo react-native:check` and `bun run demo check` for demo edits. Verify fresh installs with and without sounds, compare client bundle size, and rebuild generated outputs only through scripts.
- [ ] Check changed previews at matching phone and desktop widths with before/after screenshots, light and dark, keyboard, axe, VoiceOver and TalkBack. Test native audio and haptics on real devices in addition to simulators.
