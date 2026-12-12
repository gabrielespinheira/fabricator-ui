# UI SDK base, composable primitives and the agent layer

**Recommendation for the next release, 2026-12-11.** Keep Base UI as the default and UI SDK as a permanent, opt-in React copy-in base labelled Beta. Teams can evaluate the branch locally. Hold the public install recommendation and keep runtime agents off by default. Nine SDK blocks fail to bundle alone, and a bridge can return more application data than a user sees in a picker.

**Build next.** Fix isolated installs first. Use a five-control settings form to prove a safe, reversible draft. Then ship sortable saved views as the first production feature built from composable primitives. Its manual controls must work even when no agent is loaded. A working reorder, saved across devices and reversible after reload, is a better reason to adopt this base than a longer action list.

## Production readiness audit

Reviewed the full history of Relay card 1695, `release/v0.12.0` at `563de55b`, the beta introduced in `17e1c785`, generated registry files, installed source and the separate `feat/primitives` work in progress. This section and the delivery gates replace the old phase statuses. The original design and build log below remain historical.

**Where the work lives.** The release checkout contains the beta. The five Primitives guides, sidebar changes, skills updates, `docs/plans/composable-primitives.md`, interactive field guide and its tests are present as separate changes in the primitives worktree. Its ignored wrapper prototype is experimental. It does not ship through the CLI. Reconcile this plan with that branch when integrating the guides. Port the tested cases into tracked fixtures before relying on them in CI. The earlier Chrome and native typecheck results on the card are evidence for the prototype only.

| Original phase | Already implemented or measured | Remaining work |
| --- | --- | --- |
| 0. Spike | Popup probes and the matched JavaScript import measurements below. | Render the same 20 controls in production, measure CSS and deferred chunks, apply the stop rule per webview. |
| 1. Retire old bases | Removed Radix, React Aria and the legacy site tree. Guards, migration guide and 410 responses exist. Native keeps its engine style ID. | Exercise a real older project. Explicit re-init currently stops to protect local edits. New projects requesting a removed base also need the migration link. |
| 2. Shared docs | Canonical routes, redirects, platform and base selection, lazy previews. Claude Code recorded 1,270 old URLs and initial page growth within 25% on Button, Data Table and Kanban. | Manual source, dependencies, Markdown, unsupported selections, failure recovery and layout stability when switching. |
| 3. Native parity | Strict CI check and a ledger with 242 entries, 35 of kind component. | Compare published names both ways. Distinguish the 19 part-file exceptions from product gaps. Native Data Table, 14 Fabricator blocks and device validation remain. |
| 4. Hard fork | Two owned trees, shared source, one style map. Sync and upstream parity machinery retired. | Restore local placeholder coverage with intentional hooks listed. Confirm the port reference in NOTICE where applicable. |
| 5. SDK base | 128 UI items per base, 19 Fabricator blocks on both, 27 inherited blocks on Base UI only. Tested dialects, Combobox anchoring, Toast stack, in-place popup CSS, two-base watcher, picker and CLI checks exist. | Block dependencies, resolved-version diagnostics, ten SDK exceptions and one missing shared demo. This checkout produced 773 of 774 example TSX files. |
| 6. Agents | Installable bridge, WebMCP, destructive marks, shared surface port, Rating, demo and repository skill. | Read scope, truthful results, history, Textarea, app persistence, compound commands, assistant transport, package docs and regression tests. |
| 7. Graduation | Base UI remains the stable default and powers React and HTML packages. Expo uses the native tree. | Upstream stability, measured costs, closed SDK exceptions and platform qualification. Changing the default is a separate decision. |

### What the audit reproduced

**Check status.** The full registry build and strict native parity passed with 142/163 component files clean and 32/46 blocks covered. All 73 focused tests passed across the SDK dialects, Rating, Multi Select, docs routes and CLI checks. The shared checkout changed during verification. Root checks remained red on formatting. The latest full test run had nine web failures across popup typography, native colors, changelog parsing and one BotFace timeout. The BotFace file passed alone. Recheck the integrated branch before release. Fresh CLI installs, actual browser WebMCP support, a persisted backend, device and webview behavior, full accessibility coverage and paid benchmarks remain unverified.

**Distribution.** The [public SDK Button](https://fabricator.sharphaw.com/r/fabricator/ui-sdk-nova/button.json) returned a 404 page. [Base UI Button](https://fabricator.sharphaw.com/r/fabricator/base-nova/button.json) returned JSON. The [published CLI](https://registry.npmjs.org/fabricator-ui/latest) was 0.11.0. Use the branch CLI and its local registry together until the public smoke test passes. The [registry pin](../../apps/web/registry/bases/ui-sdk/ui-sdk-version.ts) and installed React adapter and core are `0.1.0-beta.24`. The [npm React tag](https://registry.npmjs.org/@ui-sdk%2freact/latest) was beta.25.

**Isolated builds.** Followed namespaced dependencies from each emitted item plus the base index, checked static imports for both icon variants, then materialized one fresh directory per Fabricator Icons block. Bundled the first declared entry with esbuild 0.28.2, resolving local aliases only inside that directory and leaving packages external. UI SDK passed **10/19** and Base UI **43/46**. Adding just the missing item and its dependencies to each failing directory fixed all 12. This isolates a registry defect. It does not exercise CLI transforms, package installation, type checking or hydration.

| Missing item | Affected blocks |
| --- | --- |
| Toast on UI SDK | `assistant-01`, `billing-01`, `board-01`, `finance-01`, `mail-01`, `members-01`, `messenger-01`, `onboarding-01`, `settings-01` |
| Collapsible on Base UI | `sidebar-02` |
| Field on Base UI | `signup-01`, `signup-05` |

The scan also flagged inherited Base UI examples such as `alert-example` importing Button and `message-example` using site-local modules. Classify them separately against what init supplies and what the CLI offers. Keep the intentional icon placeholder transform out of missing-file counts.

**Agent behavior.** Mounted generated wrappers with production React in headless Chrome. Used the installed bridge and history, synthetic data and a stand-in for the browser's `document.modelContext` registration boundary. Called the real [registered handlers](../../apps/web/registry/bases/ui-sdk/lib/agent-webmcp.ts). No outside model or real user data was involved.

| Probe | Observed on beta.24 | Consequence |
| --- | --- | --- |
| Input, Switch and object-valued Multi Select | All changed, recorded agent source and reverted. A password was redacted and a hidden region absent. | Reuse built-in actions. Test the task against the mounted form. |
| Rename then destructive press | Rename stayed applied. The second step failed and the delete callback ran zero times. | Report partial success. Retrying the whole batch can repeat writes. |
| Editable Rating, initially 2 | `rate(4)` succeeded. History omitted it. Undo reported zero failures and left 4 visible. | Assert final values, even after an apparently clean undo. |
| Controlled Rating whose owner keeps 2 | The callback committed 4 and the step returned success with 2 visible. An unguarded next Switch action ran. Inserting `expect(4)` stopped it. A disabled Rating still advertised `rate` and refused execution. | Check the accepted state before saving. Keep unavailable actions out of the offered task. |
| Labelled Textarea | Visible to the user, absent from the snapshot. | A list of labelled entries cannot establish task coverage. |
| Selected team carrying an extra synthetic field | The choices listed IDs and labels. The selected value included the complete record in snapshot, query, unrelated refused action results, selection results and history. Passing only `{ value, label }` removed the marker from all five while selection still worked. All three tools unregistered on cleanup. | Limit data before mounting. Filtering only snapshot or checking only writes leaves other paths open. |
| Replacing a mounted form | Changed First to a synthetic draft, unmounted it and rendered Second in the same document. First remained readable with `offPage: true` and no actions. Its old value appeared in query and the result of editing Second. A fresh `createAgent()` still saw First. | A new bridge does not isolate a new workspace. Test transitions with two identities, including the same field labels. |

The [Combobox dialect](../../apps/web/registry/bases/ui-sdk/lib/combobox-dialect.ts) deliberately preserves item identity for React callers. Keep that contract. The app should map a permitted ID back to its record outside the agent-facing control. The [SDK permissions guide](https://ui-sdk.dev/docs/agents/connect-an-agent/permissions) distinguishes action approval from read visibility. Verify real browser WebMCP support separately.

### Measured cost of choosing the SDK

Each row is a separately minified browser ESM import bundle in gzip bytes, level 9. Used esbuild 0.28.2, automatic JSX, the emitted Fabricator Icons dependency closures, and external React, React DOM and Fabricator Icons. Each item exports its full namespace. Extra entries export only the named functions below. CSS, rendering, app code and actual route splitting are excluded.

| Entry | Base UI | UI SDK |
| --- | ---: | ---: |
| Fabricator Tabs | 30,051 | 40,112 |
| Tabs with existing `SortableProvider` and `useSortableItem` | 69,304 | 79,337 |
| Tabs with core `createReorder` alone | n/a | 45,714 |
| Twenty items | 178,694 | 172,742 |
| Twenty plus `getAgent` | n/a | 194,670 |
| Twenty plus `getAgent` and `createHistory` | n/a | 195,827 |

The fixed set is Accordion, Alert Dialog, Avatar, Button, Checkbox, Combobox, Dialog, Dropdown Menu, Field, Input, Multi Select, Popover, Radio Group, Rating, Select, Slider, Switch, Tabs, Textarea and Tooltip. No opposite-base primitive package appeared in either bundle graph. Tabs alone costs 10,061 bytes more on SDK, while the combined set costs 5,952 fewer. Defer the bridge until requested (+21,928 bytes here). The SDK reorder function adds 5,602 bytes versus 39,225 for the existing sortable exports. The SDK still needs bindings and interaction code. Measure the complete feature before selecting an engine.

## Implementation plan for real applications

Deliver in the following reviewable changes. Start each behavior with a failing test. Use colocated Vitest for models and dialects, the existing browser harness for mounted interactions, and the CLI fixtures for actual consumers. Keep vendor imports inside the corresponding base or platform adapter. Require the registry build, generated-output check, root checks, tests and strict native parity in [CI](../../.github/workflows/ci.yml). Today's CI lacks installed UI SDK browser coverage.

### 1. Make a clean install the first release gate

1. Reuse the traversal in [package registry files](../../apps/web/scripts/package-registry-files.ts). Resolve relative and aliased imports, re-exports, literal dynamic imports and package dependencies against init plus the item. Run against both icon variants after generation. Fail with the root item, importer and missing path. Reproduce the 12 failures, move shared Toast requirements out of the Base UI-only lists in [block declarations](../../apps/web/registry/fabricator/blocks.ts), fix the inherited blocks in the Base UI tree and rebuild. Verify **19/19 and 46/46** in isolation. Keep the scan for UI, libraries and installable examples too.
2. Extend [the CLI harness](../../packages/tests/src/e2e.ts) with fresh Vite adding only `assistant-01` and fresh Next adding only `settings-01`. The current grouped Vite install masks dependency omissions. Run the existing Base UI control. Typecheck, build, hydrate, open a popup and trigger a Toast. Test a repeat install, apply, update, locally edited files and a removed-base project. Check no partial writes on refusal. Run these focused cases in CI against the branch registry.
3. [Preflight](../../packages/cli/src/utils/ui-sdk-requirements.ts) only recognizes some declarations and skips React DOM. [Doctor](../../packages/cli/src/commands/doctor.ts) compares version strings when both exist. Resolve the workspace's actual React and React DOM (19+), applicable React types (19.2.10+) and exact SDK pair. Compare canonical core paths from app and adapter. Test shorthand ranges, workspace links, missing packages, valid hoisting, duplicate cores, wrong pins and missing CSS. Verify both the first layer declaration and core import survive updates. Name the repair in each diagnostic.

### 2. Make installation and docs agree

[Button Manual](../../apps/web/content/docs/components/button.mdx) hardcodes Base UI and [ComponentSource](../../apps/web/components/component-source.tsx) reads the site default. Resolve platform, base, icon choice and item once. Drive preview, dependency command, source, copy controls and Markdown from that registry selection. Keep the canonical URL. Reuse shared demos. Replace the [builder's](../../apps/web/scripts/build-registry.mts) substring test with import detection so Typography Inline Code's sample text survives. Clear rejected promises and recreate failed lazy boundaries in [BasePreview](../../apps/web/components/base-preview.tsx).

**Exit.** Copy Button and Multi Select from each variant into clean consumers and build. Check all supported demos, a native-only link, old redirects, unavailable variants, rapid switches, history navigation and offline retry. Reserve the frame, offer a registry link on failure, and prevent stale responses. Recheck light/dark, keyboard, phone/desktop, axe, switch layout shifts and the original 25% initial page budget. Correct the guide and unreleased notes where they promise every callback receives source or can cancel.

### 3. Qualify a reversible settings draft

**3a. Establish the data boundary before enabling tools.** Put the five controls in a dedicated settings draft beside the installed block. The current [settings hook](../../apps/web/registry/fabricator/shared/blocks/settings-01/hooks/use-workspace-settings.ts) saves choices immediately and [saveSetting](../../apps/web/registry/fabricator/shared/blocks/settings-01/lib/settings-api.ts) simulates delay and refusal. Preserve that example. Do not run suggested edits against autosave. The pilot separates edit, review, discard and Save.

- Mount only safe option data, hide unrelated regions and mark secrets. Give each control a label, stable app identity and allowed operations. Use a fresh snapshot ref when labels repeat. Never authorize by display label. Bind a task to the current workspace, session and revision. Destroy history, unregister tools and discard pending approvals on scope change.
- Use one deny-by-default app policy for direct calls and WebMCP. Show the resolved operation, target and consequence for approval. Deny expiry, navigation, cancellation and permission loss. Validate arguments and permissions again at the server. Keep raw values out of logs. Test synthetic markers in reads, change events, history, errors and every transport response, including refused calls. Leave WebMCP disabled where the entire registered surface cannot be safely exposed.
- Test missing WebMCP, mount twice, unregister, remount and switch workspaces. Confirm no stale refs work. A production assistant gets bounded results through the app transport. Never expose a global bridge as a production integration.

**Workspace isolation test.** On beta.24, the installed core's `dist/page/observe/registry.js` retains up to 50 off-page entries at module scope. Start in workspace A, edit a labelled field, switch to B, then read, query, edit and provoke a refusal. Assert that no A label, value, row text or ref crosses the B transport. Repeat with logout, back navigation and a late tool response from A. Reject old calls by scope before resolving refs. Build outputs from permitted active controls, including nested changes and errors. Omit remembered fields. For raw WebMCP handlers, use a dedicated document with only the approved task and a fresh document on identity changes, or leave registration off. Do not mutate private SDK maps. Verify the isolation strategy against the installed pin.

**3b. Repair the controls.** Use [AgentSurface](../../apps/web/registry/bases/ui-sdk/lib/agent-surface.tsx) as the port. It currently calls arbitrary handlers and syncs React state. For [Rating](../../apps/web/registry/fabricator/shared/ui/rating.tsx), route `rate` and the matching `setValue` through one validated, cancellable `createChange` path. The earlier card probe found a recorded value needs the setter for restoration, consistent with [SDK history](https://ui-sdk.dev/docs/agents/connect-an-agent/history-and-undo). Preserve the public callback signature, controlled ownership, half steps, form value, pointer and keyboard commit behavior. Reject non-finite, disabled and read-only writes. Test same-value and rejected changes, exactly one accepted commit, and no double emission during sync. Keep Base UI and Expo APIs aligned.

Move [Textarea](../../apps/web/registry/fabricator/shared/ui/textarea.tsx) behind a base-specific binding because shared source takes precedence. Use `@ui-sdk/react/textarea` on SDK. Preserve native textarea props including the existing submit event contract, refs, Field name, errors, reset, controlled and uncontrolled input, IME and form serialization. Verify the SDK snapshot and accessible names against an explicit inventory of name, notes, notifications, teams and rating.

**3c. Prove the write.** Edit the draft using built-in setters and `rate`. Check the resulting value with an SDK `expect` step before a dependent action, or reread after React settles for object or async changes. A failed expectation stops Save. Show a review of actual changes. Scope `createHistory` to this form. Test `undoSource("agent")` with overlapping human edits and compare every final value. Report skips. Avoid blind `stageChanges().revert()` after another edit because it replays captured values. Clear draft history on acknowledged save.

**Exit.** In Vite and Next, the same manual and assisted edits yield one authorized payload. Edit, cancel, denied approval and Undo send zero writes. Simulate slow response, duplicate Save, validation error, conflict, offline, timeout after commit and reload. Keep recoverable drafts, focus the first error, reconcile unknown outcomes by mutation ID before retry and return the authoritative revision. Assert rendered state, callbacks, history, tool response and server writes separately. Repeat with the bridge disabled.

### 4. Ship sortable saved views as the first production pilot

**User task.** Reading Mine in the support inbox, move Snoozed ahead of Mine while Overview stays fixed. Keep the conversation, scroll position and selected panel. On a second device, reload and see the same order. Undo restores the previous order once the server accepts it. The reorder belongs to this user in this workspace.

#### 4a. Define the command before the gesture

Use the existing [web sortable adapter](../../apps/web/registry/fabricator/shared/lib/sortable.tsx) and [native adapter](../../apps/web/registry/native/lib/sortable.tsx). Keep the existing provider and hook API. Translate a same-group drop at the feature boundary. Capture the ordered IDs at pickup, verify the source index and range, remove the source, then use the item at the destination index in the remaining list as the anchor. Only an explicit drop at the end yields null. The command proposed for this pilot is small.

```ts
type MoveView = {
  id: string
  beforeId: string | null
}

type SaveViewOrder = MoveView & {
  workspaceId: string
  expectedRevision: number
  mutationId: string
}
```

Derive the user from the authenticated session. Validate the request, membership, allowed IDs, anchor, fixed boundaries and revision in one server transaction. Deduplicate by user, workspace and mutation ID, reject reuse with a different payload and return canonical order plus revision. Start with one pending reorder per list. Allow navigation while pending. Keep the active ID in the web URL or native navigation state. Keep transient drag order separate from pending and last acknowledged order.

| Scenario to test first | Expected behavior |
| --- | --- |
| Overview, Mine, Snoozed, Following | Move Snoozed before Mine. All input methods emit the same two IDs once. Keep Mine selected. Restore focus and announce Snoozed at position 2 of 4 once. |
| No change, duplicate ID, locked view, before Overview, unknown anchor or cross-group drop | Reject locally with zero mutations. Independently reject invalid requests on the server. Disabling pickup of Overview alone still permits dropping in front of it. |
| Escape, pointer cancellation, app background, lost capture, unmount or target removed during drag | Discard preview, release measurements and announce cancellation when appropriate. No write. If the selected view disappeared, choose the nearest surviving accessible view. |
| Slow save, offline, refusal or lost acknowledgment | Show pending and keep reading available. Restore only the affected order on definitive failure. Reconcile uncertain outcomes by mutation ID before retry. Never blindly replay. |
| Concurrent edit, stale revision, deleted destination or changed permission | Refresh authorized data. Explain the conflict and offer a fresh move only when still valid. A stale completion cannot overwrite a newer order. |
| Undo after persistence | Capture the old successor ID. Submit a new inverse move against the acknowledged revision with a new mutation ID. If superseded, reconcile before offering another undo. Keep component history out of persisted reordering. |
| Cold, empty, refreshed or denied list | Reserve space, offer Create view if allowed, keep cached rows during refresh and remove inaccessible rows on denial. Preserve drafts and focus on recoverable errors. |

#### 4b. Make the feature easy to compose

Start with the smaller wrapper experiment from the card. Declare motion, ordering and menu actions once around the collection. Each ordinary child supplies a stable value. Keep the existing Tabs, TabsList, TabsTrigger and TabsContent structure and controlled selection. A feature should not have to wire per-row listeners, handles or portals. Treat `Motion`, `DnD`, `Tab` and the actions form of `ContextMenu` as prototype spellings. Do not shadow the shipped Context Menu export or introduce a second drag library API.

- The semantic control owns roles, labels, focus, selection, panel relationships and disabled state. The behavior registers mounted hosts by stable ID, composes refs and handlers, respects prevented events and cleans up on reorder and unmount. Derive order from feature data. The prototype's direct-child indexing and panel type checks break down with fragments, conditionals and custom rows. Test those paths and nested scopes. Retain the explicit hook binding for custom hosts.
- A tap selects, a label hold or context key opens actions on that item, and dragging the grip reorders. Include a visible menu button and Move earlier/later for single-pointer and keyboard users. Preserve plain arrow navigation, RTL, focus return and one announcement. Test renaming an inactive view, IME composition, duplicate names, delete confirmation, create and delete of the active view. Keep typing and text selection independent of dragging. Reuse existing motion tokens and honor reduced or disabled motion.
- On [native Tabs](../../apps/web/registry/native/ui/tabs.tsx), direct children receive index context and swipe already selects. Test that wrappers preserve indices. Arbitrate swipe, scroll, long press and grip gestures. The sortable pan currently calls finish on finalize without checking success. Commit only a successful drop and remove stale layout entries on unmount. Test VoiceOver, TalkBack, accessibility moves, keyboard resize and interruption on iOS and Android. Typecheck a strict Expo consumer with indexed access checks including native motion helpers.
- Build the identical SDK feature twice, once on the current adapter and once with [core createReorder](https://ui-sdk.dev/docs/core/behaviors/create-reorder). Bind the slot to mounted hosts, use a separate draft key, route accepted order through the same command, and test the preview and auto-scroll behavior. Compare 4 and 40 views, overflow, vertical orientation, fixed boundaries, touch, keyboard, announcements, focus, JS/CSS gzip and device traces. Choose the smaller passing implementation. If either semantics or cancellation regresses, retain the current adapter. Plain Tabs must import no sorting code. Resolve the [dnd-kit ranges](../../apps/web/registry/fabricator/registry.ts) that contradict their exact-pin comment.

**Exit.** Run the same feature and cases on both web bases and Expo. Run regression tests for Tab Strip and App Nav. Add an opt-in SDK `moveView` only after manual persistence passes. Expose permitted IDs and labels and reuse the same command, authorization, conflict and undo paths. Wait for acknowledgment, read the resulting revision and reload from a second client.

**Promotion rule.** Ship a recipe first. Prove a second use with a vertical form builder that keeps the edit caret and consent last. Prove a third with App Nav moves within one group. Promote only the common behavior after these pass. Use the attachment queue to test progress, cancellation, stale completions and static motion separately. Evaluate `createInlineEdit` against the rename flow, and reserve `createTransfer` for true cross-group Kanban moves. Keep SDK imports out of shared components and native code.

### 5. Qualify accessibility, scale, bundles and webviews

- Run the SDK's 15 supported `checkPattern` patterns against representative rendered Fabricator components on both bases in a browser test. The testing entry ships inside the installed core package. Start with Combobox, menus, Tabs and Dialog. Fix the unnamed Combobox icon trigger reported on both bases and retest its accessible name inside Field. Use inert test actions because pattern checks can activate items. Cover labels, focus return, RTL arrows, modal nesting, keyboard-only input, reduced motion and axe. Exercise sound/hover selectors against actual rendered slots. The current generated resolver returns no appear sound for SDK `menu-content` while the Base UI menu slot resolves to `pop`. [Slot dialect](../../apps/web/registry/bases/ui-sdk/slot-dialect.ts) · [Sound mapping](../../apps/web/registry/fabricator/shared/components/sound-effects.tsx)
- Turn the ten SDK exceptions into failing parity cases with an owner and exit condition. Start with Combobox/Multi Select windowing. Compare the existing Base UI implementation with a spike using the pinned SDK's `createVirtualizer` and list focus behavior. Test 1,000+ items, keyboard travel to an unmounted row, grouped options, filtering, screen-reader position, selected chips and offscreen query. Ship only when these work together. Then tackle chip identity and type inference, focus and offset callbacks, Tooltip cursor tracking, direction, Portal props, collision padding and inherited tokens. [Exception ledger](../../apps/web/registry/bases/ui-sdk/parity-exceptions.json)
- Render the measured 20-item set above with fixed data and a frozen lockfile. Build Base UI, UI SDK, and UI SDK with the bridge loaded on demand, with the same compiler, icons, CSS and minifier. Record initial JS/CSS gzip, extra bridge chunk gzip, and whether the Base UI consumer pulls any SDK bytes. Capture mounted row count, open/filter latency and hydration errors on the same machine. Store the fixture and measurements beside the existing performance bench with commit, versions and reproduction command. Get Gabs's acceptance of the measured cost before graduation. Vendor per-component sizes do not establish this budget.
- Apply the spike's stop rule per target. The Tauri mobile template allows iOS 16.4 and setup currently accepts UI SDK for web renderers. Test the minimum target and a supported runtime in Electron, Tauri WKWebView, WebView2 and Android WebView, including popup in a draggable title bar, nested dialog/select, focus restoration, Escape, touch and scroll. Record OS, engine and results. Align the setup picker, CLI and guide with the capability matrix before advertising support. Where the required top layer is unavailable, offer Base UI for that target. [Setup normalization](../../packages/setup/src/setup.ts) · [iOS template floor](../../packages/cli/templates/mobile-tauri/src-tauri/tauri.conf.json) · [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/showPopover)
- Evaluate beta.25 as its own change after the repo's 48-hour age rule permits it. The release touches Select focus, wrapped Combobox markup, Field naming, nested dialogs, agent source in menu actions, optional-part bundle size and a breaking toolbar keyboard interaction. Run the baseline before and after the bump, and change the registry pin, app deps and lock together. Restore the last tested pair if consumer tests regress. The release's Trigger Menu virtualization changes are for a different primitive from Combobox. [Beta.25 release](https://github.com/vercel-labs/ui/releases/tag/%40ui-sdk%2Freact%400.1.0-beta.25)

### 6. Connect the assistant and ship the developer workflow

The current `assistant-01` plays timed reply scripts. A labelled snapshot of the preview demonstrates discoverability. To demonstrate application control, wire a UI SDK settings panel to this block through an optional server transport. Declare the SDK's `agentTools` schemas on the server, validate and dispatch only supported calls in the browser, and return a bounded result correlated to its tool-call ID. Keep provider credentials and mutation authorization on the server. Keep the Base UI demo and default copy-in path usable without credentials. [Existing sample transport](../../apps/web/registry/fabricator/shared/blocks/assistant-01/hooks/use-assistant-chats.ts) · [Server/browser division](https://ui-sdk.dev/docs/agents/connect-an-agent/run-on-your-server)

**Accept when** a scripted model fixture can inspect the form, edit, explain a refusal and undo its draft edits. A duplicate streamed call, cancelled turn, expired session, unknown tool, disconnected browser or navigation to a different workspace yields a bounded result and cannot replay a write. Announce loading, approval, retry and completion in the chat. Require the same saved-views result through the authorized move command. Release the real provider example after this deterministic path passes.

Generate version-matched Markdown from the existing docs pipeline into the React and React Native package tarballs. Verify both tarball contents and example imports. Teach the existing Fabricator skill to read those docs and the copy-in project's actual base, then consult the installed UI SDK docs for custom primitives. Add skill evaluations for the settings workflow, native selection and a command that needs approval. Benchmark the same settings task with Base UI/browser tools, UI SDK/browser tools and UI SDK/bridge. Record correct end state, model/version, tool calls, time, tokens, cost and median across repeated runs. Run paid comparisons only with Gabs's approval. [SDK benchmark methodology](https://ui-sdk.dev/docs/agents)

### 7. Extend agent coverage after the pilots

Use the existing model, hook or component handler for every action. Prefer a built-in SDK primitive when it preserves Fabricator's API and interactions. For example, compare the pinned SDK Command's item discovery and action callbacks with a small adapter around the existing cmdk implementation. Exercise groups, shortcuts, filtering, keyboard focus and the installed bundle before choosing. For Kanban and Event Calendar, keep their domain models and expose their existing commands. Validate external arguments at the action boundary. Describe available items by stable IDs and safe labels. Extend the port only when a consumer needs item discovery, pending/error or a reversible change. Keep SDK imports in the UI SDK adapter. The Base UI adapter renders the same component API.

| Order | Work and existing boundary | Acceptance case |
| --- | --- | --- |
| 1 | Multi Select already delegates to SDK Combobox. Verify object-valued, grouped and controlled options, duplicate labels and disabled items before adding any custom action. | Search with `query`, select by stable value, clear, cancel and undo. Correctly identify two selects on one page. |
| 2 | Data Table uses `use-data-table`. Expose sort, filter, page and permitted row selection through the existing state callbacks. List only records and columns the app makes available. | On a server-paged dataset, select a visible row, filter to an empty result and navigate after a refresh. Stale IDs fail without selecting another row. |
| 3 | Kanban uses `use-kanban` to validate moves and manage pending saves. Expose `moveCard` through that path and `addCard` only where the app allows creation. | A valid move changes the board once. A blocked move explains why. A failed save rolls back without undoing a later human move. |
| 4 | Event Calendar's `use-event-calendar` already owns navigation, creation, updates and recurrence scope. Route `goTo`, `createEvent` and `moveEvent` through it. | Reject invalid dates and missing IDs. Cover timezone changes, all-day moves, recurrence scope, cancellation and conflicts. |
| 5 | Stepper currently only displays `value`. Add optional navigation through the same public callback on web and native. Expose `goTo` only where the app accepts navigation. | A checkout cannot skip required validation. A display-only Stepper offers no write action. |
| 6 | Chat Input has a raw textarea and already owns submit readiness, mentions and attachments. Command uses `cmdk`. Expose composer edit/submit and palette `run` through their current handlers. | Empty, disabled, busy and repeated submits do not send. A command runs only if available, with confirmation attached to the underlying consequential operation, including when invoked from the palette. |

For collections, test a target past the 100-entry snapshot limit and page through more than 50 options using scoped `query({ within, from })`. Keep record payloads out of snapshots. For async operations, a returned promise can produce a pending step. Surface the subsequent success or error in state and verify it after remount or refetch. A batch that stops partway must report which earlier steps applied so the caller can resume safely. The pin's reference ships in `node_modules/@ui-sdk/react/docs/agents.md`. [Upstream agent contract](https://ui-sdk.dev/docs/agents/connect-an-agent/your-components)

### Parallel native work and release decisions

Change native parity to compare **published items in both directions**, preserving separate checks for parts, props and slots. Retire the 19 part-file exceptions once equivalent coverage exists. Close Density, Direction and Sonner web halves, move Typography to Foundations with a redirect, and publish Time Wheel on web. Record the decision on native-only Text and Fabricator Root. Write the dedicated native Data Table plan before implementing it and its cells. Port the 14 Fabricator blocks in the original order in phase 3. Keep Expo independent of the web SDK. Native API changes accompanying a shared feature land with that feature or carry a dated exception.

| Decision | Required evidence |
| --- | --- |
| Internal evaluation | Use the branch CLI and local registry. Use synthetic data and keep external tools off while the permission and projection tests are open. |
| Public web beta | Steps 1–3 and applicable step 5 checks pass on clean Vite and Next consumers. Retest the public guide's exact commands from an empty project against the released CLI and deployed registry, including Button, both pilot blocks and the exact pin. Update the guide, owning docs and unreleased notes with known limits. |
| Publish the saved-views recipe | Step 4 works on both bases and Expo, including the single-tap alternative, true cancellation, persisted undo and two-client conflicts. Keep a generic wrapper API private until all three uses agree. |
| Recommend the runtime assistant | One real app passes both pilots against its persistence boundary and step 6 passes with deterministic transport. Each step 7 action ships only with its own permission, failure and outcome tests. |
| Qualify a webview or retire Beta | Pass step 5 on each advertised minimum runtime. Retiring Beta also requires a stable upstream with a breaking-change policy, an empty SDK ledger and accepted production costs. Decide the default separately. |

**Rollout and rollback.** Begin with one opt-in workspace. Track completion after reload, duplicate writes, stale or refused actions, undo mismatches, latency and errors without input values. A leaked marker, unauthorized or duplicate mutation, false save, or lost human edit blocks rollout. Disable assistant dispatch, unregister WebMCP, clear scoped history and keep manual controls working. For a sorting regression disable drag and retain menu moves. For pin regressions restore the last tested package pair, matching registry and copied sources together. Use the existing update conflict flow for local edits. Do not silently switch a consumer's base.

## Original design and implementation record

The following design was agreed on 2026-12-10 using `vercel-labs/ui` at `1237923`, `shadcn-ui/ui` at `c666d3c`, npm and ui-sdk.dev. Counts and present-tense descriptions in the original design refer to that starting point. The build log records what the previous session verified.

## Decisions

Made by Gabs on 2026-12-10.

1. **Remove Radix and React Aria.** One breaking release, no deprecation release and no frozen copy of their registry. Projects on them break; that is accepted while we are on 0.x.
2. **Hard fork.** Fabricator UI is its own library. We stop syncing upstream, stop checking parity with it, and keep compatibility only where it costs nothing.
3. **UI SDK is a permanent base, labelled Beta.** `/create` shows it with a Beta tag from its first release.
4. **`registry/new-york-v4` goes** with the two bases. The site files that still render with it move to our own components.
5. **Upstream's 27 blocks stay, on Base UI only.**
6. **One docs page per component, at the component's name.** `/docs/components/data-table`, with no base or platform in the path. Options inside the page choose the code shown: React or React Native, and on React, Base UI or UI SDK. Old URLs redirect.
7. **Cross-platform.** Every component works on React and React Native under one name and one API. A component on one platform is a dated gap to close.

Base UI stays the stable default. UI SDK's agent bridge only sees components built on its primitives, so a `ui-sdk` base is the only route to it. UI SDK has no React Native adapter, so the base choice exists on React alone; React Native has one implementation.

## What stays from upstream

Each of these is load-bearing or free, so none is compatibility kept for its own sake.

- **The `shadcn` CLI as the engine of ours,** with its registry item schema and `components.json`. Replacing it is a rewrite that buys nothing. A project can still add items from other registries in that format; nobody maintains that on purpose.
- **Valid style ids** in `components.json` (contract 2), because the engine rejects others.
- **Token names** (contract 4), `shadcn/tailwind.css` variants, and the `cn-*` placeholder and style-map pipeline, which is how our one source gets its look.
- **MIT attribution** for every file that came from upstream (contract 8).

## What UI SDK is

| Topic        | Fact                                                                                                                                                                                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Maker        | Vercel Labs, `vercel-labs/ui`, Apache-2.0, 8.9k stars                                                                                                                                                                                                             |
| Age          | Repo created 2026-10-26, first npm release 2026-11-12, `0.1.0-beta.25` on 2026-12-10. The site says "UI SDK is in beta, so some APIs may still change."                                                                                                           |
| Shape        | `@ui-sdk/core` holds framework-free behaviours with no dependencies. Adapters render them: React, Vue, Svelte, Solid, Web Components, Angular. There is no React Native adapter.                                                                                  |
| React needs  | `react` and `react-dom` 19 or newer, `@types/react` 19.2.10 or newer. One import per component (`@ui-sdk/react/dialog`), no root import. Modules carry `"use client"` and render ARIA state on the server.                                                        |
| Catalog      | 55 React components and about 40 behaviours (`createRovingFocus`, `createTypeahead`, `createSelection`, `createReorder`, `createVirtualizer`, `createPopup`, …). `definePrimitive` composes behaviours into a component; `createParts` renders it in a framework. |
| Composition  | `render` prop like Base UI, never `asChild`. No `nativeButton`, no `TooltipProvider`, no `DirectionProvider` (direction comes from `dir` on the page).                                                                                                            |
| Popups       | Rendered in place and lifted with the browser's top layer (`popover` attribute, `<dialog>`). No Portal or Positioner parts. Parent child selectors (`*:`, `space-y-*`, `divide-y`) also hit open popups; `z-index` and `overflow-hidden` no longer apply to them. |
| Styling      | Unstyled. The part owns `data-slot` and keeps it over one you pass. Boolean state is an empty attribute (`data-selected=""`). `data-starting-style` and `data-ending-style` for motion. Runtime styles sit in `@layer ui-sdk`.                                    |
| Client cost  | From its `size-budget.json`: gzip, minified, core included, React external, each entry measured alone so the shared core counts in every row. Button 10.1 kB, Tabs 18.3, Toast 23.4, Dialog 30.0, Popover 31.9, Menu 41.4, Select 47.6, Combobox 50.7.            |
| Against Base | **Unverified.** No like-for-like bundle number exists yet; the [spike](#0-spike) measures one page on both bases.                                                                                                                                                 |

### What it does for agents

- **Agent bridge.** `createAgent()` from `@ui-sdk/react/agent` (12.1 kB gzip) gives `snapshot()`, `act({ steps })`, `query()` and `subscribe()`. A snapshot lists each component with its label, state and callable actions; `act` calls the component's own API, so change callbacks run and receive `source: "agent"`.
- **Permissions.** An `allow` callback approves or refuses each step. A control marked `data-agent-confirm` fails with "Needs a person" unless `allow` answers for them. Password, card and one-time-code values read `[redacted]`; `data-agent-secret` and `data-agent-hidden` cover the rest.
- **Reach.** `registerTools(agent, { allow })` exposes the bridge through WebMCP (`document.modelContext`). `agentTools` declares the same tools on a server for an in-app assistant. History and undo can roll back an agent's changes.
- **Custom components.** A primitive joins the bridge through an `agent: { actions: [...] }` key in `definePrimitive`. A component that is plain React is invisible to it.
- **For coding agents.** Markdown docs for the installed version ship in the package (`node_modules/@ui-sdk/react/docs/llms.txt`), with a skill (`@ui-sdk/core/skills/ui-sdk/SKILL.md`) and a test kit (`@ui-sdk/core/testing`) whose `checkPattern(root, "tabs")` checks roles, names, states and keys for 15 ARIA patterns on any rendered DOM.
- **Their benchmark** (vendor numbers, one settings screen, Sonnet through Claude Code, median of three): bridge 2 tool calls, 21.8k tokens, 13 s; Base UI with browser tools 17 calls, 291.1k tokens, 56 s. The same UI SDK screen driven with browser tools cost about as much as the others, so the gain is the bridge.

## How upstream wired it

Reference for our own port. We copy from it once and do not follow it.

- PR #12942, merged 2026-12-03, +40,655 lines across 224 files, on `0.1.0-beta.23`. `shadcn` 4.24.0 shipped the same day with `--base ui-sdk`. We pin 4.23.0.
- A fourth tree, `registry/bases/ui-sdk/`, with 63 `ui` files: all of Base UI's except `direction` and `sonner`. 13 are byte-identical to Base UI and 20 import nothing from UI SDK. The rest are a mechanical rewrite: part names change (`DialogPrimitive.Popup` becomes `DialogPrimitive.DialogContent`), portals go, `z-50` goes, `data-slot` attributes go because the primitive writes them.
- `cmdk`, `embla-carousel-react`, `input-otp`, `sonner` and `next-themes` are imported by Base UI's `ui` files and by none of the UI SDK ones.
- The same `cn-*` placeholders and style maps serve both. `style-nova.css` needed 5 `-ui-sdk` placeholder variants among 446 placeholder rules.
- The base item adds `@ui-sdk/react`, `@ui-sdk/core` and `css: { "@layer ui-sdk": {} }`. The CLI hoists that bodiless layer above every import.
- It is thin on purpose: 6 examples and 2 blocks against 68 and 30 for Base UI, and no docs pages. 13 fix PRs followed in four days.

## Starting point on 2026-12-10

| Per base                                    | `base` | `radix` | `aria` |
| ------------------------------------------- | ------ | ------- | ------ |
| Tracked files                               | 1,359  | 1,348   | 1,332  |
| Upstream-derived tree, lines                | 58,286 | 59,311  | 56,452 |
| Fabricator overrides, lines (55 `ui` files) | 30,067 | 29,703  | 30,588 |
| Docs examples, lines                        | 52,464 | 50,868  | 50,335 |
| Docs pages, lines                           | 25,725 | 25,549  | 25,494 |

- **Radix and React Aria:** 2,680 of 14,136 tracked files and about 328,000 lines, plus two thirds of the base loops in about 25 test files and two e2e scenarios.
- **`registry/new-york-v4`:** 500 files, 44,656 lines. It is upstream's legacy Radix style and part of it is live: the docs' MDX components (`mdx-components.tsx`, `callout`, `code-tabs`, `code-block-command`, `code-collapsible-wrapper`, `copy-button`), `mobile-nav` and `docs-copy-page` render with it. The rest of its users are dead: nine site components nothing imports, `components/cards/`, `block-display`, the upstream `block-viewer`, and the four `/examples/*` pages no page links to.
- **Upstream machinery:** synced once, on 2026-10-05, and never since. It holds 8 upstream style maps (13,937 lines, used only by the parity test), a CI step that calls ui.shadcn.com on every run, and two layers per base: upstream's copy in `registry/bases/<base>/` and ours in `registry/fabricator/<base>/`. 35 of our 55 per-base `ui` files replace an upstream file that then exists only as a merge base.
- **Shared tree:** 565 files, 164,390 lines, zero direct primitive imports. 288 files reach a base only through `@/registry/bases/__base__/…`, so a second base costs one per-base tree and nothing in shared.
- **Packages and native:** `@fabricator-ui/react` and `@fabricator-ui/html` build from Base UI alone. The native tree (291 files) has no web primitive.
- **Docs URLs:** the base is a path segment (`/docs/components/base/data-table`), and React Native is a second set of 132 generated pages under `/docs/components/native/`, beside 128 for Base UI. That segment is in 559 MDX links across 135 files, about 31 site source files, every registry item's `meta.links.docs`, `public/llms.txt` and the React Native demo. The bare URL already redirects to the Base UI page, as a temporary redirect, so reversing it is safe.
- **Platforms:** 166 web `ui` files against 144 native ones. The real gap is three components: Data Table (with its cells) is web only, Text and Fabricator Root are React Native only. The other web-only files are 19 parts of a component the native tree ships inside its parent (Kanban, Properties, Record View, Canvas, Tool Approval, Message Actions, Citation, Image Generation) and three upstream files we don't publish (`chart`, `menubar`, `native-select`). 14 of our 19 blocks have no React Native port. `registry/native/parity-exceptions.json` holds 242 entries: 121 placeholders, 65 slots, 35 components, 11 props, 5 looks, 3 demos, 2 exports.

## The contract after this plan

Land each edit in `AGENTS.md` with the phase that makes it true. Until then the current contract binds.

1. **One API** (replaces Superset). A component has the same name, exports, props and variants on every base. A gap is a dated entry in `registry/bases/ui-sdk/parity-exceptions.json`. Renaming or removing a public export is a breaking change with a changelog entry. `data-slot` is ours on Base UI and the primitive's on UI SDK where it owns it.
2. **Valid style ids.** Unchanged in purpose: `(base|ui-sdk)-<upstream style>`, because the CLI engine needs it.
3. **Namespaced dependencies.** Unchanged.
4. **Token contract.** Unchanged.
5. **Base parity.** A change in `base` lands in `ui-sdk` in the same change, or adds a dated exception. Same mechanism as contract 9.
6. **Generated output, Bun, attribution.** Contracts 6, 7 and 8 unchanged.
7. **Cross-platform** (replaces Platform parity, contract 9). Every component ships on React and React Native under one name and one API, and a new one lands on both in the same change. A web change to an API, variant or look still lands in the native tree in the same change or adds a dated exception. An exception of kind `component` is refused for anything outside the list in [phase 3](#3-every-component-on-react-and-react-native), and that list only shrinks. The web reference for native stays `base`.
8. **Docs follow components** (new). One page per published component, at `/docs/components/<item name>`. A test compares the two sets.

Vocabulary loses Upstream, Superset and upstream Parity. Base becomes `base` (Base UI, stable default) and `ui-sdk` (UI SDK, beta). Style becomes the one Fabricator look. The opening line of `AGENTS.md` stops promising full compatibility and says installs go through the shadcn CLI and registry format.

## 0. Spike

Runs beside phase 1, in `tmp/`, thrown away after. Results go in this file.

1. `shadcn@4.24.1 init --base ui-sdk`, then Button, Dialog, Dropdown Menu, Select and Tooltip with our source and style map.
2. Fluid hover, submenu aim, sounds keyed on `data-slot`, density and motion all work.
3. Top-layer popups work inside App Shell, Electron and Tauri (WKWebView, WebView2, Android WebView), including window drag regions. The Popover API needs Safari 17, Chrome 114, Firefox 125.
4. One fixed page of 20 components, production build, on both bases: JS and CSS gzip recorded here.
5. `agent.snapshot()` on a settings block returns every control with a label.

**Stop rule.** A webview without the top layer makes `ui-sdk` web-only for that target until it has one.

## 1. Remove Radix, React Aria and `new-york-v4`

One breaking release.

1. **Delete the base trees:** `registry/bases/{radix,aria}`, `registry/fabricator/{radix,aria}`, `examples/{radix,aria}`, `content/docs/components/{radix,aria}`.
2. **Move the live site files off `new-york-v4`** onto `base-fabricator` components: `mdx-components.tsx`, `callout`, `code-tabs`, `code-block-command`, `code-collapsible-wrapper`, `copy-button`, `mobile-nav`, `docs-copy-page`, `lib/format-code.ts`, `examples/base/chart-demo.tsx`, `registry/calendar.test.ts`. Screenshot the docs page, a code block and the mobile nav before and after.
3. **Delete the dead ones:** `main-nav`, `docs-sidebar`, `docs-toc`, `docs-breadcrumb`, `nav-header`, `nav-user`, `mode-switcher`, `site-config`, `components/cards/`, `block-display`, the upstream `components/block-viewer.tsx`, `open-in-v0-button`, `theme-selector`, `theme-customizer`, `examples-nav` and `app/(app)/examples/`. Then delete `registry/new-york-v4` and its build step.
4. **Trim the lists:** `BASES` (registry and `packages/cli/src/utils/urls.ts`), `BASE_VALUES` in `packages/setup`, the style regex and the legacy-style mapping in `packages/cli/src/utils/config.ts`, the three "Invalid base" messages, `next.config.mjs` patterns, `registry-watch-model.ts`, `build-fabricator.sh`, `site-style.ts`, `demos/react/explorer-config.ts`, the `describe.each` and browser-test loops, the `vite-radix` and `vite-aria` e2e scenarios.
5. **Fix a default:** `components/component-preview-tabs.tsx:33` falls back to `"radix"` when a style has no base. Make it `"base"`.
6. **Say why it broke.** The CLI reads `components.json` first: a `radix-*`, `aria-*`, `new-york*` or `default` style exits 1 before any write, names the base, the version that removed it and the migration page. The removed registry URLs return 410 with the same message, for older CLIs.
7. **Migration page,** written so an agent can follow it: set the style to `base-<style>`, re-add the installed components, replace `asChild` with `render`, replace Sonner with `toast`.
8. **Docs URLs** change once, in [phase 2](#2-one-docs-page-per-component), which ships in the same release.
9. **Dependencies:** drop `radix-ui`, `react-aria-components` (`component-preview-tabs.tsx` imports its `I18nProvider`) and `vaul`. `shared/lib/fluid-hover.tsx` imports `useComposedRefs` from `@radix-ui/react-compose-refs`; move it to our own `useMergedRef`.
10. **Docs:** `COMPONENTS.md` Bases section, `AGENTS.md`, `README.md`, `docs/REGISTRY.md`, `docs/WEBSITE.md`, `docs/PLATFORMS.md`, the docs introduction, and a Breaking section in `unreleased.mdx`.

## 2. One docs page per component

Ships with phase 1, so every old URL moves once.

### The page

- **URL:** `/docs/components/<name>` and `/docs/components/<name>.md`. Nothing sits between `components` and the name: no base, no platform.
- **The pages follow the components.** One page per published component, named after its registry item, and nothing else under `/docs/components/`. A component's parts (Kanban's card, the Properties editor) are documented on its page. The platforms and bases a page offers are read from the registries at build (`base`, `ui-sdk`, native) and never written in frontmatter, so a page cannot claim what the component lacks.
- **One document.** What is the same is written once: the description, the install command (`npx fabricator-ui@latest add button` on every variant), the import, composition, most of the API. Only what differs has a variant.
- **Two options in the page header.** Platform: React, React Native. Base: Base UI, UI SDK with a Beta tag. Base shows on React only, since React Native has one implementation. That gives three code variants: React on Base UI, React on UI SDK, React Native.
- **URL state.** `?platform=react-native` and `?base=ui-sdk` through nuqs; React and Base UI when absent. A link can open any variant, the sidebar and in-docs links carry the choice, and the path never changes. The canonical link is always the bare URL.

| Block                | React, Base UI        | React, UI SDK                              | React Native             |
| -------------------- | --------------------- | ------------------------------------------ | ------------------------ |
| Preview              | Live                  | Live, from the `ui-sdk` build              | Device capture           |
| Example code         | `examples/base`       | The same file, by the one-API contract     | The native demo          |
| Install command      | Written once          | Written once                               | Written once             |
| Manual: dependencies | `@base-ui/react`      | `@ui-sdk/react`, `@ui-sdk/core`            | The native item's own    |
| Manual: source       | `registry/bases/base` | `registry/bases/ui-sdk`                    | `registry/native`        |
| Notes                | None                  | The component's `parity-exceptions` on top | Its platform differences |
| `.md`                | The body              | A differences section                      | A React Native section   |

- **Static, no flash.** The page stays `force-static`. Prose, usage and example code for every variant are in the HTML. An inline script sets the platform and base on the root before paint, the way the theme is set, and CSS shows the matching blocks.
- **Loaded when chosen.** Two things are too heavy to ship hidden: the UI SDK previews (a second build of every example) and the component source of the two non-default variants (thousands of highlighted nodes each on a large component). Each loads on first use into a frame that already has its final size, so nothing shifts. A failed load shows the error with a retry in that frame; for source it also links the registry JSON.
- **A gap on a page.** A component missing on a platform or base keeps the option visible and disabled, labelled "Not on React Native yet" or "Not on UI SDK yet". A link that asks for the missing variant opens the default and says so. A page with one platform opens on it.
- **Before `ui-sdk` exists.** This phase ships before phase 5, so Base has one value and is not rendered. It appears per component as its `ui-sdk` file lands.
- **Sidebar and search.** One entry and one search result per component, whatever the options say. `getCurrentBase` goes; nothing reads a base from the path.
- **Without JavaScript** the page shows React on Base UI. Every variant is still in the `.md`.

### Work

1. **Content.** Move `content/docs/components/base/*.mdx` to `content/docs/components/*.mdx`. Drop the `base:` frontmatter. Wrap what differs in platform blocks.
2. **Generator.** `native:docs` writes whole pages today: 132 pages, 27,149 lines, from the native source, the demos and `registry/native/differences.ts`. It writes the React Native blocks of each page instead, as generated partials the page includes. It still fails when a page describes a prop the component lacks, and now also when the install command or import differs from the page's, since those are shown once.
3. **Code blocks per variant.** `ComponentPreview`, `ComponentSource` and the dependency line take their variant from the page options and lose the `styleName="base-nova"` prop every page passes today. React Native pages have no Manual tab yet; they get one, with source from `/r/fabricator/native/<name>.json`, which the registry already serves.
4. **Name collisions.** `sonner` and `direction` are published on both platforms, but the web has no page for them: one URL redirects to Toast, the other to `/docs`. Their pages open on React Native with React disabled until [phase 3](#3-every-component-on-react-and-react-native) writes the React side. The old prefixed web aliases keep their destinations until then.
5. **Redirects,** all 308 and one hop, in `next.config.mjs`:
   - `/docs/components/(base|radix|aria)/:name` to `/docs/components/:name`, and the same for `.md`.
   - `/docs/components/native/:name` to `/docs/components/:name?platform=react-native`, and its `.md` to `/docs/components/:name.md`.
   - The existing aliases (`form`, `search`, `menubar`, `date-input`, `month-input`, `native-select`, `chart`) rewritten so their prefixed and bare sources go straight to the final page.
   - The current rule that sends the bare URL to `/docs/components/base/:name` is deleted in the same change, or the two loop.
6. **Everything that writes a docs URL:** the MDX links, `lib/docs-explorer.ts`, `lib/page-tree.ts`, `lib/docs.ts`, the command menu, the gallery and blocks pages, `llms-full.txt`, `public/llms.txt`, `app/sitemap.ts`, `registry/fabricator/registry.ts` (the `meta.links.docs` of every item), `scripts/build-native-docs.mts`, `scripts/native-explorer-index.ts`, `demos/react-native/src/components/component-model.ts`, `skills/fabricator/setup/cli.md`, `skills/showcase/SKILL.md` and the root `vite.config.ts`.
7. **`.md` and `llms.txt`:** one Markdown file per component, listed once. The shared parts come first, then a React Native section, then the UI SDK differences. Its first line names the variants it covers.
8. **Changelog badges:** a `new` or `updated` slug now names one page.
9. **Guards.** One test fails on `/docs/components/(base|radix|aria|native|ui-sdk)/` anywhere in tracked source outside the redirect table. One requests every URL in the last release's sitemap and `llms.txt` and expects one 308 to a 200. One compares the set of pages with the set of published components on both platforms and fails on a page without a component or a component without a page.
10. **Weight.** Record HTML size and DOM node count for Button, Data Table and Kanban before the merge and after, with a target of 25% over the old Base UI page. The two on-demand loads exist for this; a page that still misses the target loads its React Native example code on demand too.
11. **Docs:** `docs/WEBSITE.md` (Docs), `COMPONENTS.md` (the docs page rule), `docs/PLATFORMS.md`, `docs/COMPONENT-GROUPS.md`.
12. **Screenshots** of the Button and Data Table pages before and after, on every variant, light and dark, phone and desktop widths.

## 3. Every component on React and React Native

Starts when phase 2 ships and runs beside phases 4 to 6; nothing there waits for it. Counted on 2026-12-10.

| Gap                   | Today                                                                                                     | Pick                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Data Table            | Web only, with its typed cells. The native example shows Table.                                           | Build it for React Native: a grid on a virtual list, a horizontal header scroller, sheets for the filters. Its own plan file. |
| Text, Fabricator Root | React Native only, no web file. They stand in for text nodes and the document, which the web already has. | Stay React Native only, the two names on a native-only list the test holds. See [Open](#open).                                |
| Typography            | A web page with no component behind it.                                                                   | Moves to Foundations with a 308. It is a guide.                                                                               |
| Time Wheel            | Its own item and page on React Native. On the web it is a file inside the Time Input item, with no page.  | Publish it as its own item on the web, one page.                                                                              |
| Density               | A component on both. The web documents it under Foundations only.                                         | One component page with both platforms. Foundations keeps the concept and links to it.                                        |
| Direction             | Published on both. React Native has a page; the web URL redirects to `/docs`.                             | One page with both. On `ui-sdk` it renders its children, since direction comes from `dir`.                                    |
| Sonner                | Published on both. React Native has a page; the web URL redirects to Toast.                               | One page with both, linked from Toast.                                                                                        |
| 14 blocks             | Web only: three auth screens and eleven app blocks.                                                       | Port in the order below.                                                                                                      |

1. **Compare components, not files.** `scripts/check-native-parity.mts` looks for `registry/native/ui/<name>.tsx` for every web `ui` file, so 19 part files each carry a `component` exception that says "checked as kanban". Compare registry items instead, in both directions. Those 19 entries go, `component` then means a real gap, and a native component with no web one is caught too.
2. **Close the list.** After step 1 the `component` exceptions are Data Table, its cells and the 14 blocks, and the native-only list is Text and Fabricator Root. A test holds both lists and fails when a name is added. New components and blocks land on both platforms in the same change.
3. **Data Table on React Native,** with its cells. The largest build in this plan, so it gets `docs/plans/native-data-table.md` before any code.
4. **Docs gaps:** Time Wheel, Density, Direction, Sonner and Typography as picked above, each with its redirect.
5. **Blocks,** in three groups. First the auth screens (`sign-in-01`, `sign-up-01`, `forgot-password-01`), whose steps and rules are pure modules already. Then the five whose components all have native versions: `assistant-01`, `messenger-01`, `calendar-app-01`, `board-01`, `automation-01`. Three of their exceptions still name Chat Input, Model Picker or Time Input as missing; all three have native files now. Last the App Shell blocks that need a phone composition designed first: `mail-01`, `finance-01`, `settings-01`, `members-01`, `billing-01`, `onboarding-01`.
6. **The smaller kinds.** The 207 placeholder, slot, prop, look, demo and export exceptions stay dated entries. Review them once here and delete the ones whose reason no longer holds.
7. **Docs:** `docs/PLATFORMS.md`, `COMPONENTS.md`, the contract in `AGENTS.md`, and `skills/fabricator` where it says which components a platform has.

## 4. Hard fork

No user-visible change.

1. **Delete the sync:** `scripts/sync-upstream.ts`, `upstream.lock.json`, the Upstream sync section of `docs/MAINTAINING.md`. Deleting the `upstream/shadcn` branch needs Gabs's go-ahead at that point.
2. **Delete parity:** `scripts/test-parity.ts`, `scripts/parity-exceptions.json`, the "Upstream parity" CI step, the `.upstream-registry` output, the 8 `registry/styles/style-<upstream>.css` maps, the upstream entries in `registry/styles.tsx`, the upstream style combinations in `build-registry.mts`, the `/r/:style` upstream rewrites in `next.config.mjs`, and the `_legacy-*.ts` files once their importers are moved (`_legacy-colors.ts`, 2,126 lines, already has none).
3. **Unpin what parity pinned:** `prettier` 3.6.2 and `mdast-util-to-markdown` 2.1.2 exist to match upstream's output. They move with our own toolchain after this.
4. **One tree per base.** The 35 overrides in `registry/fabricator/base/ui` replace upstream's copies in `registry/bases/base/ui`, and the 20 Fabricator-only per-base files move beside them. Delete the overlay step, `fabricatorOverrides`, and the `apps/web/tsconfig.json` aliases that pointed typecheck at overrides. `registry/fabricator/shared/` stays the base-agnostic tree; `registry/fabricator/` keeps foundations, tokens and looks.
5. **Audit the leftovers** in `registry/bases/base/`: `examples/` (67 files, 28,744 lines), `components/`, `internal/`. Delete what nothing renders or publishes. The 27 upstream blocks stay.
6. **Rewrite the contract** as [above](#the-contract-after-this-plan), with `COMPONENTS.md` (source layout, the override steps, upstream reading), `CONTRIBUTING.md`, `docs/STYLES.md` and `docs/REGISTRY.md`.
7. **Keep `rebrand --check`** as the brand lint; nothing new arrives for it to rewrite.

## 5. `ui-sdk` base (beta)

### One dialect

The `ui-sdk` components are written from our Base UI ones and keep their API, so examples, docs, blocks and skill rules are written once.

- Passthrough exports: `DialogPortal` and its siblings render their children, `TooltipProvider` renders its children.
- Accepted and dropped: `nativeButton`.
- Mapped: `Checkbox indeterminate` to `checked="indeterminate"`, a number `Slider` value to a one-item array, a `{ value: null }` Select item to the root `placeholder`, `toast.add({ title })` to `toast(title, …)`.
- Everything else is a dated entry in `parity-exceptions.json`. Calendar starts there: UI SDK's takes ISO strings and has no `selected` or `onSelect`.

### Work

1. **Copy once.** Take upstream's `registry/bases/ui-sdk/ui` at a recorded SHA as the reference for the primitive mapping, and record the SHA in `NOTICE.md`. It is a copy, with no branch and no later sync.
2. **Write the tree:** `registry/bases/ui-sdk/ui/`, the same files as `base` after phase 4 (about 80), in dependency order starting with Button, Input, Field, Popover, Dialog and the menus. Calendar, Date Picker, Event Calendar and Time Input come last.
3. **Seams:** `lib/` and `ui/property-controls.tsx` for `ui-sdk`, then typecheck the whole shared tree against it.
4. **Style maps:** audit the 584 `data-slot` selectors in `registry/styles/fabricator/` for slots UI SDK renames (menus, Sheet, Toggle Group, Radio Group, Input OTP) and for boolean variants that only match `="true"`. Add `-ui-sdk` placeholder variants where a rule must differ. No forked maps. The coverage lint runs for `ui-sdk`.
5. **Popups in place:** wrappers that hold a trigger (Field, Input Group, Button Group, Toolbar, Item) exclude open popups from child selectors with `:not(:where([popover]))`. Remove stacking code and `z-*` on this base. A build lint flags a bare `*:` on those wrappers.
6. **Toast:** the stack (`use-toast-stack.ts`, `lib/toast-stack-model`) covers Base UI's toasts and Sonner's; add UI SDK's `toast()` and `OverlayHost`.
7. **Examples and docs:** no `examples/ui-sdk`, no second set of pages and no base in any URL. The build compiles `examples/base` against the `ui-sdk` tree. The Base option that [phase 2](#2-one-docs-page-per-component) defined turns on for a component when its `ui-sdk` file lands: previews from the `ui-sdk` build, dependencies and source from the `ui-sdk` tree, and the component's entries from `parity-exceptions.json` on top. Docs also get one guide, Installation > UI SDK (beta): the differences, the layer line, the agent bridge.
8. **Blocks:** our 19 blocks compile for both bases. Upstream's 27 are skipped for `ui-sdk`, and `/blocks` labels them Base UI only.
9. **CLI and setup:** bump the pinned `shadcn` to 4.24.x as its own change with the e2e matrix ([CLI.md](../CLI.md)). Then `ui-sdk` in `BASE_VALUES` with a beta flag, `init -b ui-sdk`, the style regex, `/init` writing `@layer ui-sdk;` as the first line, the `/r/fabricator/ui-sdk-:style/:name` routes, and the Beta tag in `/create` and on the page's Base option. Two helpers read the base as the text before the first hyphen, which turns `ui-sdk-nova` into `ui`: `getBaseFromStyle` in `packages/cli/src/utils/config.ts` and `getStyleFromStyleName` in `apps/web/lib/format-code.ts`. Match against the known bases instead.
10. **Pinning:** registry dependencies name one exact beta for both `@ui-sdk/react` and `@ui-sdk/core`. Each bump is its own change with typecheck and the browser tests, and reads upstream's `bases/ui-sdk` history for fixes worth porting by hand.
11. **Base UI only for now:** `--distribution package`, `@fabricator-ui/html`. The native tree is unaffected.

## 6. Agent layer

### A. Agents that use the app (`ui-sdk` only)

1. **`agent-bridge` item.** A client-only `lib/agent.ts` that calls `createAgent({ allow })` once. The default `allow` never approves a step that carries `confirm`.
2. **Marks in the components.** Destructive buttons and Alert Dialog actions carry `data-agent-confirm`. Blocks that show API keys or tokens wrap them in `data-agent-secret`.
3. **A port for our own components.** `lib/agent-surface` exists in both base trees and shared code imports it through `__base__`. On `base` it does nothing; on `ui-sdk` it is the one adapter that touches `definePrimitive` and its `agent` key. Shared code never imports `@ui-sdk/*`.
4. **First surfaces:** Data Table (sort, filter, select rows, page), Kanban (`moveCard`, `addCard`), Event Calendar (`createEvent`, `moveEvent`, `goTo`), Multi Select, Stepper (`goTo`), Rating, the chat composer (`setValue`, `submit`), the command palette (`run`). Every action goes through the component's existing change callback. Large collections answer through `items` and `query`, since a snapshot stops at 100 entries.
5. **`agent-webmcp` item.** `registerTools(agent, { allow: (step) => !step.confirm })` behind a `document.modelContext` check.
6. **`assistant-01` on the bridge.** Our chat UI with `agentTools` declared on the server and run in the browser: the assistant fills the form on screen, and Undo rolls its changes back.
7. **Our own number.** Rerun their benchmark on one Fabricator settings block, `base` with browser tools against `ui-sdk` with the bridge, and publish only what we measure.

### B. Agents that build with Fabricator UI (both bases)

1. **One dialect in the skill.** `rules/base-vs-radix.md` becomes `rules/bases.md`: one spelling everywhere and a short list of `ui-sdk` differences (layer line first, popups in place, bracket form for boolean attributes, exceptions). Update `evals/evals.json`.
2. **Docs that match the install.** `@fabricator-ui/react` and `@fabricator-ui/react-native` ship `docs/llms.txt` and `docs/components/<name>.md`, generated from the MDX the `.md` routes already serve. The skill reads them before the website.
3. **Custom components.** When a project on `ui-sdk` needs a component we don't ship, the skill routes to UI SDK's own skill in `node_modules` and does not copy it.
4. **Pattern checks.** `@ui-sdk/core/testing` as a dev dependency of `apps/web` (no client cost): `checkPattern` runs over our components on both bases for its 15 patterns.
5. **Later, undecided:** dev-only `data-review-loc="file:line"` in scaffolds, so a snapshot entry points at source. UI SDK reads the attribute; **unverified** whether a build plugin that writes it exists.

## 7. Leaving beta

`ui-sdk` stays a base either way. The Beta tag comes off when all of these hold:

- UI SDK ships a stable release with a stated breaking-change policy.
- `registry/bases/ui-sdk/parity-exceptions.json` is empty.
- The fixed-page bundle numbers are recorded and Gabs accepts them.
- Electron and both Tauri targets pass the popup checks.

Which base is the default, and whether Base UI stays beside it, is decided then. Until then Base UI is the default and both packages build from it.

## Build log

Built on `release/v0.12.0` from 2026-12-10. The implementation was subsequently committed in `17e1c785`.

### Phase 1: done

- Trees, examples, docs, `new-york-v4` and the dead site files are deleted; `radix-ui`, `react-aria-components`, `vaul` and `@radix-ui/react-compose-refs` are uninstalled.
- The CLI stops in a removed-base project before any write (`exitIfRemovedBase`); the registry answers removed-base URLs and `/init?base=radix|aria` with a 410 carrying the same message (`lib/removed-bases.ts`).
- Deviation: `init` in a removed-base project stops like every other command; it does not list the files and ask. One rule for every command was simpler to state and test.
- React Native projects keep writing the engine style `radix-nova`, the one shadcn id the native setup accepts.

### Phase 2: done

- Pages are flat in `content/docs/components/`; `native:docs` writes the React Native halves to `content/native-docs/` and six React Native only stubs (Density, Direction, Fabricator Root, Sonner, Text, Time Wheel).
- Deviation: each half keeps its own Installation, Usage and Examples instead of one shared document with variant blocks. Folding 132 generated pages into hand-written prose was the largest risk here; two halves kept the generator's guarantee intact. The generator fails when a web page lacks the install command the native half uses.
- Deviation: the import-equality check was skipped; the install command is checked.
- Deviation: the React Native example code loads on demand as well as the Manual source, collapsed in its frame. Before that, Button was +30% DOM nodes and Kanban +197%.
- Weight against the old Base UI page (dev server, HTML bytes / DOM nodes / CLS): Button 2,676,684 → 2,810,243 (+5%) / 1,921 → 2,121 (+10%) / 0. Data Table 11,080,600 → 11,089,809 (+0.1%) / 6,743 → 6,774 (+0.5%) / 0. Kanban 2,348,112 → 2,509,362 (+7%) / 2,028 → 2,312 (+14%) / 0.
- Guards: `lib/docs-url-guard.test.ts`, `lib/component-docs-redirects.test.ts` (every old pattern against Next's own matcher), `lib/component-page-set.test.ts` (pages against published items on both platforms, with named gaps). Every URL v0.11.0 served (1,270: its `llms.txt` links, every page and every `.md`) answered 200 directly or after one 308 on the dev server.
- The inline platform script renders only in the server HTML (`DocsVariantsScript`); React warns about a client-rendered script and never runs it, so after a client navigation `DocsPlatformOptions` sets the platform.
- Left for later phases: Radix and React Aria selectors in style maps and three-base comments in blocks (phase 4 audit); the page-set gaps Density, Direction, Sonner and Typography (phase 3).

### Phase 4: done

- The sync and the parity check are gone: `sync-upstream.ts`, `upstream.lock.json`, `test-parity.ts`, `parity-exceptions.json`, the CI step, `.upstream-registry`, the 8 upstream style maps and their compiled folders, the RTL build and the `upstream/shadcn` branch (local and origin; its tip was already on `main`). `NOTICE.md` records the last synced commit.
- One tree per base: the 55 overrides and Fabricator per-base files moved into `registry/bases/base/`, the 15 docs-demo overrides into `examples/base/`, and `fabricatorOverrides` folded into the base declarations. The overlay is now `registry/fabricator/shared/` only. The 27 overlay aliases left `tsconfig.json`; five upstream copies that a shared file replaces were deleted and got aliases, so typecheck reads what ships.
- Proof: after each step a full build compared to a snapshot taken before the phase. `styles/base-fabricator` and `examples/__styles__` are identical; `public/r` is equal as JSON except `index.json`, which now lists the Fabricator dependencies the per-item files already had.
- Deleted with approval: 68 upstream-only demos (RTL, Hijri calendar, Chart, Native Select), `_legacy-colors.ts`, `_legacy-themes.ts`, `_legacy-base-colors.ts`, `lib/themes.ts`, the upstream sink page, and 46 style-map rules for placeholders no source uses (34 of them React Aria's).
- Kept: `registry/bases/base/examples/` (62 published `*-example` items, rendered at `/view`), `components/example.tsx`, the `/r/:style` redirects for old projects, `STYLES` as the valid `components.json` ids (contract 2), and `prettier` and `mdast-util-to-markdown` at their pins until a toolchain bump.
- Deviation: the build's placeholder coverage check compared against nova's map and left with it. 66 placeholders in source have no rule, most of them hooks and install markers, so a strict check needs an allow list; recorded in `docs/REGISTRY.md` instead.
- Deviation: upstream-derived sources that predate the motion roles (4) or index without a check (2) are closed lists in `motion-usage.test.ts` and `strict-consumer.test.ts`; each fails when a listed file is fixed and not removed. Moving them onto roles changes how they animate.
- Left for phase 5: React Aria and Radix attribute variants inside live rules (`data-pressed`, `data-selected`, `data-entering`, `--radix-*`), audited with UI SDK's attributes; six dead rules whose names prefix live ones (`cn-separator`, `cn-progress`, `cn-drawer-content`, …).
- Docs: the contract (One API replaces Superset; contract 10, Docs follow components), the vocabulary, `COMPONENTS.md`, `REGISTRY.md`, `STYLES.md`, `CONTRIBUTING.md`, `README.md`, `DESIGN.md`, `PLATFORMS.md`, `CLI.md`, the CLI README and `registry/README.md`. The skill still names Radix and React Aria until phase 6.

### Phase 5: done, with gaps named below

- `registry/bases/ui-sdk/` holds the same 163 `ui` files as `base`, pinned to `0.1.0-beta.24` (beta.25 is held back by the release-age guard until 2026-12-12; its bump is its own change). `examples/base` compiles against it: 771 of 772 demos, the one left out imports Base UI itself. Typecheck of the compiled tree and the demos: 0 errors.
- The dialect is pure modules with tests: `lib/popup-dialect.ts` (focus, anchor, offsets), `lib/combobox-dialect.ts` and `lib/combobox-root.tsx` (items, labels, values, groups), `slot-dialect.ts` (slot and state selectors, in source and in item `css`). Mapped in the wrappers: `onValueCommitted`, `disablePointerDismissal`, a null Radio Group value, `toast.promise`'s return, Button's `onClick` details.
- Deviation: `data-active` becomes the bracket form `data-[selected]:`, not `data-selected:`. `shadcn/tailwind.css` defines `data-selected:` as `="true"` (React Aria's), and UI SDK sets the attribute bare, so the short form never matched; selected Tabs lost their colour.
- Popups in place inherit the trigger's type; `top-layer-css.ts` gives `[data-slot][popover]` and `dialog[data-slot]` the body's, in the base layer. `/init` merges it into its own `@layer base`.
- Docs: the Base option renders previews from the UI SDK build, loaded on demand through a client map, with framed demos at `/view/ui-sdk-fabricator/<name>`. Deviation: the Code and Manual tabs show the Base UI source on both; the demo source is the same API, the component source is not.
- CLI and setup: `ui-sdk` in `BASE_VALUES` with a beta flag, the Beta tag in `/create`, `/init` writes the layer first (`vite-ui-sdk` e2e passes), `add` stops on Base UI only items, `--distribution package` refuses `--base`.
- Checked in the site: 36 component pages on UI SDK with no console errors and no fallbacks; Tabs, Dropdown Menu and App Shell match Base UI in light and dark; axe clean on the touched pages except Combobox, whose unnamed trigger buttons fail on Base UI too.
- Wrapper rule: done in the dialect, not by hand and not by a lint. `slot-dialect.ts` rewrites child selectors (`*:`, `&>*`, `>[data-slot]`) to skip `[popover]` and `dialog`, so a Button Group or Input Group no longer restyles a popup opened inside it. `--radius` resets in popups through `--ui-sdk-root-radius`. Audited by opening the first popup of every Combobox, Button Group, Input Group, Field, Select and Dropdown Menu preview on both bases and comparing box and styles: all match.
- Combobox anchors to its trigger when its input sits inside the popup, as on Base UI (`ComboboxAnchorsContext`); before, UI SDK anchored to the input in the popup and the popup grew to 595px.
- `doctor` on a UI SDK project checks the layer line, one version of `@ui-sdk/react` and `@ui-sdk/core`, and `@types/react` 19.2.10 or later.
- Recorded in `registry/bases/ui-sdk/parity-exceptions.json`: 10 entries, among them the 8px collision padding (Base UI 5px) and CSS variables other than type, colour and `--radius` reaching in-place popups.
- `/blocks` needs no label: the gallery lists Fabricator blocks only, and they all build on both bases.
- The site's `bun run dev` watches both docs bases, so UI SDK previews follow their source.
- `init -b ui-sdk` stops before any write on React 18 or `@types/react` below 19.2.10, naming the versions to install.
- Toast: `useToastStack` lays out UI SDK's toasts too, so every Toast preview has the same boxes on both bases. The stack's offset is `--toast-stack-offset` now, since UI SDK writes `--toast-offset`. The action and close render UI SDK's own buttons with Button's classes, which keeps their `toast-action` and `toast-close` slots. The docs page mounts UI SDK's Toaster while UI SDK is picked. `OverlayHost` isn't needed: the Toaster renders the region itself.
- Not done: Electron and Tauri webviews.

### Phase 6: partly done

- `agent-bridge` (`lib/agent.ts`, `getAgent()`) and `agent-webmcp` (`registerAgentTools()`), UI SDK only. No `allow`: a confirm-marked step fails with "Needs a person". Decision: no options on the item; an app that approves steps edits its copy.
- Marks: destructive Buttons and menu items, and Alert Dialog actions, set a bare `data-agent-confirm` on UI SDK (it reads "This needs a person."); an app's sentence wins. No Fabricator block shows API keys, so nothing needed `data-agent-secret`; password fields are secret in UI SDK without a mark.
- `lib/agent-surface` in both base trees; `AgentSurface` binds a cached primitive to a shared component's root on UI SDK and renders the root unchanged on Base UI. Rating is the first surface (`rate`).
- Checked: on `/view/ui-sdk-fabricator/assistant-01` (dev puts the bridge on `window.agent`) the snapshot has 42 entries, every control labelled; "Delete chat" fails with "Needs a person", "Rename" goes through. The UI SDK guide has a form that shows a snapshot, a rename, a rating and a refused delete; axe clean.
- Skill: `rules/base-vs-radix.md` is now `rules/bases.md`, one Base UI spelling with an "On UI SDK" section (layer line, popups in place, slot names, bracket form, React 19, Base UI only items, agent items and marks). Components the library doesn't ship route to UI SDK's own skill and docs in `node_modules`. No Radix or React Aria left in the skill; evals #2, #6, #7, #9, #30, #32 rewritten, #38 and #39 added for UI SDK.
- Not done: surfaces for Data Table, Kanban, Event Calendar, the chat composer and the command palette; Stepper needs an `onValueChange` (web and native) before `goTo`; assistant-01 driving its own UI through `agentTools`; our benchmark (it runs paid model calls, so it waits for Gabs); shipping `docs/` in the packages; `checkPattern` runs (no DOM test environment in `apps/web`, so they need a browser runner).

## Scenarios

| Situation                                                                             | Behaviour                                                                                                                                         |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add`, `update` or `apply` in a `radix-*`, `aria-*`, `new-york*` or `default` project | The CLI exits 1 before any write: the base was removed in vX.Y, with the migration link. An older CLI gets a 410 from the registry with the same. |
| `init` in such a project                                                              | Same stop. `init --base base` lists the files it would overwrite and asks; `-y` alone never overwrites another base's file.                       |
| `init -b radix` or `-b aria`                                                          | Fails with the valid bases and the migration link.                                                                                                |
| An old `/docs/components/(base\|radix\|aria)/<name>` URL, or its `.md`                | One 308 to `/docs/components/<name>`.                                                                                                             |
| An old `/docs/components/native/<name>` URL                                           | One 308 to `/docs/components/<name>?platform=react-native`.                                                                                       |
| `?platform=react-native` on a component that is not on React Native yet               | The page opens on React, says so, and shows the React Native option disabled.                                                                     |
| `?base=ui-sdk` on a component that is not on UI SDK yet                               | The page opens on Base UI, says so, and shows the UI SDK option disabled.                                                                         |
| `?base=ui-sdk` with `?platform=react-native`                                          | React Native wins and Base is not shown. Switching back to React restores UI SDK.                                                                 |
| A page whose component is on one platform (Text, Fabricator Root)                     | It opens on that platform whatever the URL says.                                                                                                  |
| An unknown `?platform=` or `?base=` value                                             | Falls back to React and Base UI.                                                                                                                  |
| Switching to UI SDK, or opening Manual on a non-default variant                       | The preview or source loads into a frame of its final size, with a skeleton. Nothing on the page moves.                                           |
| That load fails or the reader is offline                                              | The frame shows the error and a retry. Source also links the registry JSON. The rest of the page keeps working.                                   |
| The reader switches again while a load is in flight                                   | The newest choice wins; a late answer for an older choice is dropped.                                                                             |
| A crawler or a shared link with options in it                                         | The canonical link is the bare URL, so variants never index as separate pages.                                                                    |
| JavaScript is off                                                                     | React on Base UI, fully readable. Every variant is in the `.md`.                                                                                  |
| A change adds a component on one platform only                                        | The closed `component` list fails the parity test, naming the component.                                                                          |
| A page without a component, or a component without a page                             | The page-set test fails with both names.                                                                                                          |
| A docs link inside an installed or cached registry item                               | It is an old URL, so the redirect answers it.                                                                                                     |
| `add login-01` (an upstream block) in a `ui-sdk` project                              | Exits 1: the block is Base UI only.                                                                                                               |
| A bare name (`add button`) with no `@fabricator` prefix                               | Fabricator CLI resolves it to `@fabricator/button`. `--upstream` preserves bare names. Contract 3 applies inside `registryDependencies`.                                                                                               |
| `init -b ui-sdk` on React 18 or old `@types/react`                                    | Preflight fails with the required versions.                                                                                                       |
| `init -b ui-sdk --distribution package`                                               | Refused: the package is Base UI.                                                                                                                  |
| A CLI older than the `ui-sdk` release in a `ui-sdk` project                           | Its style check rejects the id; the message says to upgrade the CLI.                                                                              |
| `@layer ui-sdk;` missing or below an import                                           | UI SDK's runtime styles beat utilities. `doctor` checks the first line; `apply` and the look writer keep it.                                      |
| `@ui-sdk/react` and `@ui-sdk/core` at different versions                              | Two cores, and the bridge sees no components. The registry pins both; `doctor` checks one resolved version.                                       |
| A UI SDK beta breaks an API                                                           | Projects stay on our pin. The bump is a tested change; `update` moves them only to a pin we published.                                            |
| A popup inside a wrapper with child selectors or a clickable card                     | The slot dialect keeps child selectors off popups; the skill says to keep popups outside clickable cards and links.                               |
| The bridge is asked for a destructive action                                          | The step fails with "Needs a person" unless the app's `allow` approves it.                                                                        |
| The bridge on the server                                                              | The item is a client module and creates the bridge in the browser only.                                                                           |
| An action that saves asynchronously                                                   | The step returns `pending`; the surface exposes `pending` and `error` so the next snapshot shows the outcome.                                     |
| WebMCP missing in the browser                                                         | Nothing is registered and nothing is logged.                                                                                                      |
| A webview without the Popover API                                                     | Setup does not offer `ui-sdk` for that target.                                                                                                    |
| Vercel Labs stops UI SDK                                                              | Base UI is still the default; `ui-sdk` is removed like any base, in one breaking release.                                                         |

## Risks

- **Existing Radix and React Aria installs break.** Accepted. The CLI message, the 410 and the migration page are the whole mitigation.
- **Upstream's fixes stop arriving.** For `ui-sdk` this matters most: upstream finds the integration bugs first (13 fixes in four days). Step 10 of phase 5 reads its history at every pin bump.
- **Beta churn.** At beta.25 after 28 days on npm, with a change marked breaking in that release. Exact pins and one bump per change contain it; the cost is recurring work.
- **The CLI engine is still theirs.** A future `shadcn` release can reshape what we rely on. The exact pin and the e2e matrix are the guard.
- **Slot names.** Sounds, fluid hover and 39 DOM queries read `data-slot`. A missed rename fails silently, so the audit needs a test that renders each component and asserts the slots the maps select.
- **The docs merge is the largest content change here.** 132 generated React Native pages fold into the hand-written ones, and the generator has to keep its guarantee that a page describes only what the component has.
- **Page weight.** Three variants on one page can triple its code. The two on-demand loads and the 25% target in phase 2 are the guard.
- **Native Data Table is a product build inside a tooling plan.** It gets its own plan file and does not gate the other phases.
- **The cross-platform rule slows web-first work.** A new component now needs its native version in the same change. That is the point of the rule; the cost is real.
- **Two trees remain.** One dialect keeps examples and docs single, but about 80 per-base files exist twice.
- **Bridge safety.** An app that ships the bridge with a permissive `allow` lets an agent press anything. Our default refuses confirm-marked steps and the docs say so first.

## Open

1. **One base or two in the end.** Decided when `ui-sdk` leaves beta; nothing in this plan depends on it.
2. **The `upstream/shadcn` branch.** Deleted in phase 4 only on Gabs's go-ahead.
3. **Text and Fabricator Root on the web.** Pick: keep them React Native only, as two permanent exceptions. They replace text nodes and the document, and a web copy would be an empty wrapper. Alternative: ship thin web versions so every name exists on both platforms.

## Original acceptance checklist

The boxes below preserve the original acceptance criteria. Use the dated audit and release decisions above for current status.

- [ ] The spike's numbers are in this file and the stop rule was applied.
- [ ] No tracked file imports `radix-ui`, `react-aria-components`, `vaul` or `registry/new-york-v4`, and the docs page, a code block and the mobile nav match their before screenshots in light and dark.
- [ ] Every component page answers at `/docs/components/<name>`, no tracked source outside the redirect table names a base or platform in a docs path, and every URL from the last release's sitemap and `llms.txt` reaches a 200 in one 308.
- [ ] The set of pages equals the set of published components, and each page shows the code for every variant its component has (React on Base UI, React on UI SDK, React Native) through its two options, on the one path.
- [ ] The merged Button, Data Table and Kanban pages have their HTML size and DOM node count recorded against the 25% target, with no layout shift when an option changes.
- [ ] The parity check compares components in both directions, no `component` exception is left, the native-only list is Text and Fabricator Root, and the test that holds both lists is in CI.
- [ ] `sync:upstream` and `test:parity` are gone from `package.json` and CI, and `registry/fabricator/base/` no longer exists.
- [ ] `examples/base` compiles against `ui-sdk`, and every gap is a dated entry in `parity-exceptions.json`.
- [ ] `shadcn add --dry-run` succeeds against the local registry for `base` and `ui-sdk`; the `vite-ui-sdk` e2e scenario passes; every scenario row above has a test or an e2e step.
- [ ] `ui-sdk-fabricator` was checked in the running site: light and dark, keyboard only, phone and desktop widths, axe clean, and in Electron and Tauri.
- [ ] `agent.snapshot()` on `assistant-01` lists every control with a label, and a confirm-marked step fails without `allow`.
- [ ] `AGENTS.md`, `COMPONENTS.md`, `CONTRIBUTING.md`, `README.md`, `docs/REGISTRY.md`, `docs/STYLES.md`, `docs/CLI.md`, `docs/MAINTAINING.md`, `docs/WEBSITE.md`, `docs/PLATFORMS.md`, `docs/COMPONENT-GROUPS.md` and the skill state the new rules; `unreleased.mdx` has the breaking removal and the beta.
