// How each native component differs from its web one, published on its docs
// page and in the compatibility table. "same" means the same use; the rest name
// what took a web input's or a DOM library's place.

export type NativeTier = "same" | "touch" | "engine" | "noop"

export const NATIVE_TIER_LABELS: Record<NativeTier, string> = {
  same: "Same",
  touch: "Touch input",
  engine: "New engine",
  noop: "Kept for imports",
}

const SAME: { tier: NativeTier; note?: string } = { tier: "same" }

const CHART = {
  tier: "engine",
  note: "Size the chart within a measured native view and include a text summary for screen readers. Browser SVG selectors and CSS do not apply.",
} satisfies { tier: NativeTier; note: string }

// The charts an app can draw on.
const CHART_WITH_LAYERS = {
  tier: "engine",
  note: `${CHART.note} A ChartLayer draws with the marks of react-native-svg, such as Circle, and text in renderTooltip goes in a Text.`,
} satisfies { tier: NativeTier; note: string }

export const NATIVE_DIFFERENCES: Record<
  string,
  { tier: NativeTier; note?: string }
> = {
  "data-table": {
    tier: "engine",
    note: "Use the same column helper and useDataTable hook. Give DataTableContent a bounded height. Tap a header for its sheet: sort, the filter its type offers, move, pin and hide. The sliders at the header's end set lines, stripes, row numbers, calculations, density, groups and visible columns. Tap a group's header to fold it, and a row's chevron to show the rows under it. Hold a row to start a selection, or to open its menu in a table without checkboxes; the button at the row's end opens the menu too. Pinned columns hold their edge while the others scroll. Text and number cells edit in place; dates, statuses, people and tags edit from a sheet. For rows of another height, use `renderRow`: `--data-table-row-height` does nothing here. Native has no drag handles, hover menus or column resizing.",
  },
  "date-picker": {
    tier: "touch",
    note: "Tap the field to open the calendar. With `editable`, type a date and optional time. With `hasTime`, turn the wheel under the calendar on a phone or beside it on a tablet, then tap Now, Clear or Done. Month and year fields use the grid alone.",
  },
  "file-diff": {
    tier: "same",
    note: 'Set `view="split"` to compare old and new lines in a container at least 720 points wide. Narrow layouts wrap unified lines.',
  },
  "event-calendar": {
    tier: "engine",
    note: "Hold an event to pick it up, then drag it to move it or drag an edge to resize it: it shows the times it will drop at and ticks at each step. An event's commands are in its details and in VoiceOver's actions, since a hold picks it up: there is no menu, `renderEventMenu` or list of shortcuts. Create opens the short form. Press an `EventDragSource`, then the time it goes to. The native scheduler renders `renderDraftNotice` in the quick-create form. The web engine options in `fullCalendar` and direct FullCalendar API access are web-only; `dayHeaders={false}` hides the day headers, as FullCalendar's option of that name does.",
  },
  "resource-timeline": {
    tier: "touch",
    note: "Hold an event to pick it up, or hold near its end to change its length. Tap free time to create, hold and drag to draw a longer event, and pinch to zoom. A label beside the event shows its new times and why a drop is refused. Commands are in the details and in VoiceOver's actions. The right-click menu, keyboard shortcuts, column resizing and right-to-left layout are web-only; VoiceOver's actions on an event cover moving, resizing and deleting it.",
  },
  properties: {
    tier: "touch",
    note: "Property editing and file actions use native controls. Import the public parts from `properties`. The web editor helper files are bundled differently.",
  },
  "filter-builder": {
    tier: "touch",
    note: "`FilterBuilderPopover` and `SortBuilderPopover` open a drawer, and every picker is a sheet. A condition's value goes under it when the builder is narrower than 512 points. Hold a sort to drag it.",
  },
  kanban: {
    tier: "touch",
    note: "Use the board exports from `kanban`. Native handles dragging with touch gestures and bundles the column, card and toolbar controls in the board. A collapsed column keeps its header across the top, a new card opens at the end of its column, and `bottomInset` is a number of points. Keyboard shortcuts are web only.",
  },
  citation: {
    tier: "touch",
    note: "Tap a citation to inspect it. The web hover card is specific to pointer input.",
  },
  "record-view": {
    tier: "touch",
    note: "On a phone every mode is a drawer, and Full page fills the screen; a tablet has the side panel and the sheet in the middle. The side panel starts at 384 points, and its edge drags, or takes VoiceOver's swipe up and down, and tapping it twice brings its first width back. A command's shortcut is for the web's keyboard. The web keeps its parts in files of their own; here every part comes from `record-view`.",
  },
  "message-actions": {
    tier: "touch",
    note: "Tap an action on the message. Native draws the action controls together in the message actions module.",
  },
  "tool-approval": {
    tier: "touch",
    note: "Use the approval controls on the tool request. The web scope menu is part of the native renderer.",
  },
  "tool-call": {
    tier: "touch",
    note: "Tap the disclosure to inspect arguments and results.",
  },
  thread: {
    tier: "engine",
    note: "The transcript is an inverted list that sticks to the bottom. An edit happens in the composer under an “Editing message” line. A component moving to the sheet, the dock or full screen mounts again there, so give a Video Player a `playbackId` to keep it playing; its `setPlaying` also takes how to pause it, for the dock's Close. The side panel always opens as a sheet.",
  },
  "agent-chat": {
    tier: "same",
    note: "Built on Thread, so Thread's notes apply. The app reaches the agent runtime over the network: the iOS Simulator at `http://127.0.0.1:4111`, the Android emulator after `adb reverse tcp:4111 tcp:4111`. A real phone can't, because the runtime listens on its computer's loopback only. Expo's global `fetch` streams; an app that keeps React Native's own passes `fetch` from `expo/fetch` to `useAgentChat`.",
  },
  trace: {
    tier: "same",
    note: "A live turn pulses instead of shimmering.",
  },
  reasoning: SAME,
  "chain-of-thought": {
    tier: "touch",
    note: "Tap a step to open it. Sources open in the browser.",
  },
  artifact: {
    tier: "same",
    note: "A live artifact pulses instead of shimmering.",
  },
  "chat-component": {
    tier: "touch",
    note: "A component's full screen view opens as a sheet, and links open in the browser.",
  },
  "mcp-app": {
    tier: "engine",
    note: "The server's page runs in a WebView with the same bridge, CSP and theme variables. It stays inline (no full screen), a link asks in a system alert before it opens, and there is no `sandbox` prop because the WebView is its own origin.",
  },
  "todo-list": {
    tier: "touch",
    note: "Use the disclosure to inspect the task list and its progress.",
  },
  "test-results": {
    tier: "touch",
    note: "Tap the disclosure to read individual results.",
  },
  "context-window": {
    tier: "touch",
    note: "Native renders the usage indicator with native views.",
  },
  "area-chart": CHART_WITH_LAYERS,
  "bar-chart": CHART_WITH_LAYERS,
  "bump-chart": CHART,
  "candlestick-chart": CHART_WITH_LAYERS,
  "composition-chart": CHART_WITH_LAYERS,
  "donut-chart": CHART,
  "funnel-chart": CHART,
  "heat-calendar": CHART,
  "instrument-dial": CHART,
  "line-chart": CHART_WITH_LAYERS,
  "particle-chart": CHART,
  "pie-chart": CHART,
  "radar-chart": CHART,
  "radial-chart": CHART,
  "sankey-chart": CHART,
  "signal-map": CHART,
  "status-bar": CHART,
  treemap: CHART,
  delta: SAME,
  "theme-toggle": {
    tier: "engine",
    note: "Button variants, sizes, labels and the sun and moon's quarter turn use native views. React Native can't snapshot the screen, so the reveal paints the next theme's background in the transition's shape from the button, switches the app's theme once it covers the screen, then fades away. `fade` fills the screen with that colour; `blur` blurs the screen under the sweep with a native blur view. Reduced motion and `none` switch at once.",
  },

  sweep: {
    tier: "engine",
    note: "Our own native module (`@fabricator-ui/sweep-native`) photographs the screen and plays the light, so the app needs a development build: in Expo Go the screen changes at once. `from` takes an edge, a ref to a view or a press event's `currentTarget`. When the change is a navigation, set that screen's own animation to `none`, or it slides under the light. On Android the screen changes at once while React Native's own `Modal` is open, because that is a window of its own; Fabricator's dialogs and sheets aren't.",
  },
  "emoji-picker": {
    tier: "touch",
    note: "A row holds as many emoji as fit a finger, unless you set `columns`. A touch picks at once, so there is no highlight, and the footer offers the six skin tones instead of naming one. Inside a Drawer or a Sheet the picker has no card of its own; anywhere, give it a height.",
  },
  "color-picker": {
    tier: "touch",
    note: "The color area follows touch and the sliders expose hue and opacity. HEX, RGB, HSL, OKLCH, swatches and popover triggers share the web model. There is no screen eyedropper or hover cursor.",
  },
  "file-tree": {
    tier: "touch",
    note: "Tap selects, a second tap opens, and a folder's chevron expands. Multiple selection toggles each row. A long press calls onNodeContextMenu; accessibility actions open or request deletion. Keyboard navigation and pointer modifier keys have no native equivalent.",
  },
  "file-upload": {
    tier: "touch",
    note: "Files are URI assets with name, type and size. The host supplies onPick or FileUploadPickerProvider, and a cancelled pick that resolves empty, null or undefined adds nothing. Validation, rejection reasons, `onUpload` progress, Retry, `onError`, controlled values, FileUploadArea, chips, previews and removal share the web rules and model. Announcements go through the platform's accessibility API. Browser drag/drop, hidden inputs and HTML forms have no native equivalent, so the area's empty title says Choose files without the drop.",
  },
  folder: {
    tier: "touch",
    note: "A press, or an iPad pointer resting on it, lifts the files out and tips the front open; `open` holds it, as hover and focus do on the website. `onPress` makes the tile a button. `color` takes a palette name, a role, hex, rgb(), hsl() or oklch(); the website also reads named CSS colours. Glass has no blur behind it, so its front is denser to frost the files. Text on the cover is the text colour rather than the folder colour's text token, and badges on it keep their own look instead of turning frosted pills. `size` sets the tile's width; its text follows the device's density.",
  },
  controls: {
    tier: "touch",
    note: "Drag a label sideways to change its number, and pull away from the row to take small steps. A changed value shows a reset button after its label. Colors, gradients, curves, objects and list items open in a sheet on a phone and a popover on a tablet. Hold a list item to reorder it. `ControlImage`, `ControlFile` and `ControlFill` take `onPick`, which opens a picker your app provides and returns `{ uri, name, size }`; `accept` is ignored. Give `Controls` a bounded height and put the rows in `ControlsBody` to scroll them.",
  },
  canvas: {
    tier: "engine",
    note: "Its own engine, with the website's controller, commands, kits and document. One finger pans and two pinch; a node drags once it's selected or small in the view, with guides, and its lines follow on the UI thread. The app hears about a drag when it starts and when it ends, not on each frame. A long press opens the menu a right click does; menus and pickers are sheets on phones and the command dialog on tablets. A phone has the tools behind one button and a tablet has them all, with marquee selection. While a tool draws, two fingers pan and zoom. Library rows are added with a press or dragged after a short hold. A running line keeps its dashes still. VoiceOver and TalkBack reach open, the menu, connect, delete and a nudge each way as actions. Hardware keys work on Android; React Native doesn't send them on iPad yet. Refusals and undo messages are toasts, so mount Toast's `Toaster` once in the app. `reactFlow` and `edgeTypes` are web only: a kit's own line kinds work on both.",
  },
  "canvas-inspector": {
    tier: "touch",
    note: "A panel beside the canvas on a tablet and a sheet over it on phones, as on the website. Fields are Controls' native rows: drag a label sideways to change its number. Image and file fields call the `onPick` your app gives.",
  },
  "canvas-automation": {
    tier: "engine",
    note: "The same steps, ports, layout and run events. The lines of the path a run is taking turn the running colour with still dashes.",
  },
  "canvas-diagram": {
    tier: "engine",
    note: "The same shapes, tables, mind maps and lanes. A second tap on a shape edits its words. Its dots for a line show while it's selected, large enough for a finger.",
  },
  "canvas-whiteboard": {
    tier: "touch",
    note: 'One finger draws and two pan and zoom; a stylus draws with its pressure while fingers pan. With `look: "sketch"` the handwriting comes from `@fabricator-ui/theme` and loads with `expo-font` when a hand-drawn board first opens, so the app needs no rebuild; until then words draw in the app\'s font. Pasting a picture needs the app to read it from the clipboard and call `api.pasteInput`.',
  },
  "canvas-wireframe": {
    tier: "engine",
    note: "The elements are Fabricator's React Native components in the native `Device`. Its code export writes the website's React (`@fab-js/react`) or `fab-*` HTML, not React Native. Tap an element to pick it, then drag it to move it.",
  },
  "canvas-export": {
    tier: "touch",
    note: "Files open the system's share sheet, or go to `onExport`. PNG is drawn by react-native-svg and left out on Android, whose share sheet takes only text from React Native. Import shows in the menu when the app passes `onPickFiles`.",
  },
  "canvas-agent": {
    tier: "touch",
    note: "The same two tools and the same bar. On a phone the list of changes is a sheet, opened from the bar's title.",
  },
  "canvas-live": {
    tier: "engine",
    note: "The same room, port and merge rules, so phones and browsers share a canvas. Others see a node dragged on a phone move when it's let go. A phone shows others its pointer while a finger moves or draws something, and a comment's thread is a sheet.",
  },
  device: {
    tier: "touch",
    note: "The device measures its width and sizes its hardware and chrome from the same model as the website, so the proportions match. `useDeviceInsets()` gives the status bar and home indicator insets in points, where the website has `--device-inset-top` and `--device-inset-bottom`. The status bar follows the app's theme: React Native can't scope `dark` to one view. Tabs open with a press and play the tabs' note; there are no arrow keys. Chrome's tabs have no concave feet, cameras have no glint, and phone content sizes from the width you measure, as there are no `cqw` units.",
  },
  "image-compare": {
    tier: "touch",
    note: 'A horizontal drag moves the line and a vertical one scrolls the page; a tap glides it there and a flick sends it to the edge, with a notch every step. One SVG draws both pictures with the same cover crop and clips the "before" one along the curve. Screen readers adjust it by `step` with swipes up and down. There\'s no hover or keyboard, and the labels have no backdrop blur.',
  },
  "image-generation": {
    tier: "touch",
    note: "The actions and the size over a finished image follow the stage rather than hover: actions always show on a finished image and the size only while it works. A tap on the image or Expand opens Attachment's preview, without the flight from the image. A grid opens an image on tap and switches with its thumbnails; there are no arrow keys, D or Esc, and \"All images\" goes back. A failed or stopped slot's Retry is its own button. The dot field is the simpler placeholder: drawn in SVG, a pulse travels out from the centre along diamond rings, with no drifting light, progress front or reaction to a finger, and the finished image fades in instead of opening out of the field. The partial image blurs with the image's own `blurRadius`. Copy puts the image on the clipboard through expo-clipboard; Download opens it, where the system offers to save it, unless `onDownload` handles it. Each stage and the grid's summary are announced once.",
  },
  rating: {
    tier: "touch",
    note: "A tap sets the score under the finger and a horizontal drag scrubs it with a notch each step; a vertical one scrolls. The star under the finger lifts while dragging, as the hovered star does on the website. Screen readers adjust it by `step` with swipes up and down. There's no hover preview or keyboard, and `name` is accepted without HTML form submission.",
  },
  "preview-rail": {
    tier: "touch",
    note: "A finger scrubs the rail: a press lights the tick under it and shows its card, a drag moves the light with a tick on each step, and lifting on the rail chooses the lit item. An `href` with a scheme opens through `Linking`; in-page anchors and paths have nowhere to go in an app, so navigate from `onValueChange`. Screen readers activate a tick with a double tap and hear its description as a hint. There's no hover or keyboard.",
  },
  "time-input": {
    tier: "touch",
    note: "Typing commits on blur or return; the clock opens snapping native wheels. The shared model preserves 12/24-hour time, seconds, minute steps, bounds and range duration. name is accepted without HTML form submission.",
  },
  "time-wheel": {
    tier: "touch",
    note: "Each column is a drum turned by a pan gesture on the UI thread, with the website's flick, coast and settle, so every drag, flick, tap and catch comes to rest on a whole row; a row brightens as it crosses the band's edge. Accessibility adjustment actions step it. Values and bounds use the same shared time model. Mouse wheels and DOM keyboard shortcuts have no native equivalent.",
  },

  accordion: SAME,
  alert: SAME,
  "alert-dialog": SAME,
  "app-nav": {
    tier: "touch",
    note: "Rows reorder on a long press, so a reorderable row's menu sits on its trailing button, and on the icon rail it has none. Keyboard reordering has no equivalent.",
  },
  "app-shell": {
    tier: "touch",
    note: "On tablets the sidebar's toggle stays in the header while the sidebar can collapse, the toggles have no tooltip, and the status bar is its row plus half the home indicator's space, with its ends the same distance inside the cards' edges. On phones panels open as sheets with centred tabs and a grab handle in place of a close button, and a panel's toggle draws a bottom panel. The bottom bar floats above the home indicator. The page scrolls under the header, which sits on a fade behind the status bar, instead of showing a hairline. The breadcrumb shows the way up, and the page's name only once its heading has scrolled away. `window`, `shortcut` and `shortcutScope` are accepted and do nothing, since React Native has no window controls or global key events. Panels don't drag to resize, and the layout is only saved if you pass `storage`. A swipe by the screen's edge opens a phone's sidebar; with `swipeOpen=\"page\"`, a swipe from anywhere on the page does. A bar of your own that floats over the page keeps clear of the bottom bar with `useAppShellBottomClearance()`.",
  },
  "aspect-ratio": SAME,
  attachment: SAME,
  "bot-face": {
    tier: "touch",
    note: "The same states, gestures, `energy`, `voiceLevel` and `useBotFaceState` session hook, drawn by the same engine on the UI thread. An idle face watches a touch on it rather than a window pointer, and a press squeezes it. It pauses while the app is in the background. Reduce Motion, motion-off, instant and `animated={false}` show the still version of the state. Keep visible status text and real approval controls beside the face.",
  },
  avatar: SAME,
  badge: SAME,
  breadcrumb: {
    tier: "same",
    note: "Links are pressables: use `onPress` or `render`.",
  },
  button: {
    tier: "same",
    note: "`onPress` replaces `onClick`. Small sizes keep a 44pt target through `hitSlop`.",
  },
  "button-group": SAME,
  calendar: {
    tier: "engine",
    note: "`react-day-picker` is DOM-only, so the grid is its own on `date-fns`, with the same props where they aren't DOM.",
  },
  card: SAME,
  carousel: {
    tier: "engine",
    note: "`embla` is DOM-only. Paging is native, with the same parts and `CarouselApi`. `loop` rewinds to the first slide instead of wrapping.",
  },
  "chat-input": {
    tier: "touch",
    note: "Pass a `voiceLevel` callback for microphone feedback. Browser `voiceStream` is web-only. The on-screen keyboard's return key sends, and adds a line with `submitOn=\"mod-enter\"`, where only the send slot sends; Shift+Enter and Cmd+Enter have no equivalent. While a `/` menu is open, the return key picks its first row, a tap picks any, and a close button stands in for Escape. A streaming reply shows the stop square, where the website spins and shows it on hover. Escape and ↑ work only where a hardware keyboard reports them, so `recall` and `attach` are on `useChatInput()` for buttons of your own. There's no drag and drop or pasted files: `onAttach` and `useChatInputAttachments` take picked files (`ChatInputFile`: Expo's picker assets fit), and images preview from their URI. Attachments' remove buttons always show. Mentions are tinted inside the text field, skills in the syntax keyword's violet. With `mentionChips`, a picked mention is its tinted name with no icon, since a text field holds only text, and Backspace takes it whole at once. A command's argument hint sits in a strip over the card rather than after the text. A tap opens a folder in the mention menu and a back button in its header leaves it, where the website uses Tab and Backspace; the group filter is a row of taps. There's no `voiceStream`: pass the level as `voiceLevel`. The voice glow is our own, three lobes in the colour roles along the card's bottom edge for each of voice-glow's palette names, rising with the level. `sticky` rides the keyboard for a composer pinned to the bottom of a screen, and needs `KeyboardProvider` from `react-native-keyboard-controller` at the app's root.",
  },
  checkbox: SAME,
  collapsible: SAME,
  combobox: {
    tier: "engine",
    note: "A filtered list in a dialog, in place of Base UI's combobox, with the same parts. Typing happens in the dialog rather than the trigger.",
  },
  "multi-select": {
    tier: "engine",
    note: "A filtered list in a dialog, like Combobox, that stays open between picks, with the same parts. Typing happens in the dialog. Chips rise in and glide on Reanimated; a removed chip fades and shrinks instead of the website's clip-path wipe.",
  },
  command: {
    tier: "engine",
    note: "`cmdk` is DOM-only. A filtered list, with the same parts. Results keep their written order instead of ranking by score, and no keyboard shortcut opens it. Shortcuts show from the `sm` breakpoint, since a phone has no keyboard.",
  },
  "context-menu": {
    tier: "touch",
    note: "A long press opens it, in place of a right click. Shortcuts show from the `sm` breakpoint, since a phone has no keyboard. Rows appear together; on the website they fall in one after another. A tap opens a submenu, so there is no pointer to aim at it; on the website the submenu stays open while the pointer crosses other rows on its way there.",
  },
  dialog: SAME,
  direction: {
    tier: "noop",
    note: "Fabricator UI is left-to-right only, so `DirectionProvider` passes its children through.",
  },
  drawer: {
    tier: "engine",
    note: "`vaul` is DOM-only. Gestures run on the UI thread, with swipe to dismiss and keyboard avoidance. Vertical drawers snap to the supplied `snapPoints`. Side drawers use swipe to dismiss only. On iOS a bottom drawer has the system sheet's corner, 38pt and continuous. The swipe handle is also a button that closes it.",
  },
  "dropdown-menu": {
    tier: "same",
    note: "`side` takes `top` and `bottom`; `left` and `right` fall back to `bottom`. Shortcuts show from the `sm` breakpoint, since a phone has no keyboard. Rows appear together; on the website they fall in one after another. A tap opens a submenu, so there is no pointer to aim at it; on the website the submenu stays open while the pointer crosses other rows on its way there.",
  },
  "code-editor": {
    tier: "engine",
    note: "The website's editor runs in a web view inside your app, from a file that ships with `@fabricator-ui/code-editor-native`, so it needs no network. The document, its undo and everything around the code stay in the app. Add `CodeEditorKeyboardBar` for the keys a phone's keyboard doesn't have; `CodeEditorKey` makes your own. `CodeEditorCommands` opens from `run(\"commands\")`, a key or a hardware keyboard. `extensions`, `highlighter`, `CodeEditorWidget` and the language server are web-only: they take code or elements that can't cross into the page. A mark's `className`, a custom code font and dragging a column selection are web-only too. The languages of `CodeEditorLanguage` open in a dialog, and `CodeEditorStatus` shows the indent and the line endings, when you ask for them, from 384pt of width. Without a height, the editor is as tall as its code, up to the window's height. It needs `KeyboardProvider` from `react-native-keyboard-controller` and a `PortalHost` at the app's root.",
  },
  editor: {
    tier: "engine",
    note: "The surface is our own native text view (`@fabricator-ui/editor-native`, one `UITextView` holding the whole document), driven by the same store and rules as the website. iOS only for now: on Android the content shows the document read-only until the Android view lands, and the app needs a development build, not Expo Go. There's no selection bar on touch, so `EditorBubbleMenu` renders nothing and the keyboard bar carries the marks. The toolbar scrolls sideways where the website folds the commands without room into a More menu. There is no slash menu: formatting comes from the toolbar, the keyboard bar, Markdown shortcuts and a hardware keyboard's shortcuts. The link editor is a dialog. Tables draw as the Markdown preview's grid in the text view and edit in a sheet on phones and tablets (a tap on the table opens it): a grid of cell fields, rows and columns added and removed at the focused cell, the focused column's alignment, Cancel and Done, where the website edits them in place. Code blocks wrap their lines instead of scrolling sideways (one text view can't scroll a paragraph on its own); their language and Copy are drawn in the block's strip, and a tap on the language opens a sheet to pick another. While the editor has focus, `EditorKeyboardBar` takes the bottom of the screen from the App Shell's bottom nav (through the `bottom-bar` slot): a floating capsule in the bottom nav's place, docked full width on top of the on-screen keyboard while that's up, with Done giving the bottom nav back. It needs `KeyboardProvider` from `react-native-keyboard-controller` at the app's root.",
  },
  empty: SAME,
  field: {
    tier: "touch",
    note: "Input and Textarea use the field’s error and help text as accessibility hints. Supply an explicit hint for custom controls.",
  },
  "hover-card": {
    tier: "touch",
    note: "A long press opens it; a tap still goes through to the trigger.",
  },
  input: {
    tier: "touch",
    note: '`onChangeText` is the usual way to read a text value, as with any `TextInput`. `type="number"` opens a decimal keyboard and steps with touch steppers, with the same clamping, locale parsing, formatting, fractional steps and bounds; typing commits on blur or return. With `data-native-number`, read the unformatted draft with `onChangeText` and commit it on blur. Browser keyboard shortcuts (arrows, PageUp and PageDown, the mouse wheel) have no native equivalent, a scrubbing start addon follows a finger instead of a locked pointer, and a stepped value changes in place: the website rolls its text, and a native text input can\'t move inside its frame.',
  },
  "input-group": SAME,
  "hold-button": {
    tier: "touch",
    note: "A press and hold fills it, with a haptic at the start, a success haptic at the end and a refusal one when let go early. There is no keyboard hold: a screen reader's long press action confirms at once, and the hint says to press and hold.",
  },
  "password-strength": {
    tier: "same",
    note: "`PasswordToggle` takes `onVisibleChange` from a press; pair it with the field's `secureTextEntry`.",
  },
  stepper: {
    tier: "same",
    note: "It measures its own width where the website asks its container: under 576pt a horizontal stepper keeps only the current step's words, and that step takes three parts of the row to the others' one. The widening snaps, where the website eases it; the bars' sweep, the marks' fills and the check's draw are animated. `StepperTrigger` is a Pressable with a pressed wash and a tap haptic; the website's hover and focus ring have no touch equivalent.",
  },
  "segmented-meter": {
    tier: "same",
    note: "Each part's colour is the resolved `--chart-series-N`, set on the view. A screen reader hears the bar as a progress bar with the total, and each legend row as one item.",
  },
  "morph-island": {
    tier: "same",
    note: "The springs step on the UI thread from the same model, and a touch anywhere on the island gives the squash the website's pointer press does. The states cross-fade without the website's blur. Screen readers reach only the state that shows; Android announces changes as a polite live region, iOS doesn't announce them.",
  },
  "bottom-nav": {
    tier: "touch",
    note: "A bar for a screen that draws its own; inside an App Shell use its bottom bar. Dragging across the tabs moves a highlight and letting go picks the tab under the finger. `BottomNavLink` takes `onPress` and leaves navigation to the app's router; there is no `href`. Clusters move with Reanimated layout springs, and Reduce Motion fades them. A badge's gap from its icon is a ring in the colour under it, where the website cuts the gap out of the icon. Minimized, the bar keeps the accessory's line, empty and letting presses through, where the website's closes it. `useBottomNavScroll` returns an `onScroll` for the list to pass on, where the website watches the scroller itself. `BottomNavSearch` rides above the keyboard, which needs `KeyboardProvider` from `react-native-keyboard-controller` at the app's root.",
  },
  "text-motion": {
    tier: "engine",
    note: "Each piece is its own animated view in a wrapping row, since nested text can't move piece by piece. `blur` starts a piece faint instead of blurred, `mask` slides each piece inside its own clip, and `shimmer` fades a foreground copy over the text. `trigger=\"view\"` checks the position on screen every 200ms. `textClassName` sets the pieces' type, as there is no text inheritance.",
  },
  blueprint: {
    tier: "engine",
    note: "It walks React Native's view tree in place of the DOM, with the same rules for controls, text and icons, and draws one SVG on the UI thread. Line counts come from the line height and the last line's length is estimated, so text lines are rougher than on the website. The content fades in without the website's blur. The drawing is cut at the screen's sides.",
  },
  "slide-to-confirm": {
    tier: "touch",
    note: "The thumb follows a horizontal pan on the UI thread, so a vertical drag stays the page's scroll. There is no Enter or Space: a screen reader's activate confirms. Crossing the confirm point plays a notch haptic.",
  },
  "input-otp": {
    tier: "engine",
    note: "`input-otp` is DOM-only. A hidden `TextInput` takes the code, with one-time-code autofill.",
  },
  item: SAME,
  kbd: {
    tier: "same",
    note: "Visual only. Useful on tablets with a hardware keyboard. It doesn't invert inside a tooltip.",
  },
  label: SAME,
  markdown: {
    tier: "same",
    note: "`components.a` receives `href`, `title` and `children` and renders inside a Text; the default opens the link with `Linking`. `components.img` receives `src`, `alt` and `title`; the default is React Native's `Image`. Tables scroll sideways with each cell on one line. Inline code takes the hover fill without the website's rounded, padded chip: React Native can't pad a run of text inside a paragraph.",
  },
  marker: SAME,
  message: {
    tier: "same",
    note: "Text reads at 14, 16 and 18pt at every density, Markdown's sizes, where the website grows past 16px with the base type. A mention is its tone's colour in medium weight with its icon inline, without the website's wash: React Native can't pad or round a run of text, and its background stops short of an inline icon. A folded message stops at its last line, with an ellipsis when that line runs on, instead of a fade.",
  },
  "message-response": {
    tier: "same",
    note: "Thinking pulses instead of shimmering, and a streaming reply shows the caret alone, as native Markdown does.",
  },
  "message-scroller": {
    tier: "engine",
    note: "An inverted list that sticks to the bottom.",
  },
  "model-picker": {
    tier: "touch",
    note: "The effort slider takes a tap or a drag along its rail, previewing each level it crosses and taking the one under the finger when it lifts; a screen reader steps it with increment and decrement in place of the arrow keys. Model rows are 44pt tall on phones. A provider's label scrolls with its models instead of staying pinned, and `ModelPicker` is a scroll view that stops at 512pt or 60% of the screen. `onPress` replaces `onClick`, and a selected row or tile reports itself selected in place of `aria-current`. The website's keyboard (arrows, type-ahead, Right into a view and Left, Backspace or Escape back) and its focus moves between views have no touch counterpart. A `ModelPickerFooter` sits under the scroll view instead of sticking inside it, and `modelPickerContentVariants` assumes its own inset, so give the Popover those classes rather than `p-1`. The effort's glow is the fill's colour with a shadow of it, and the trigger meter's bars ripple without the glow behind them.",
  },
  "navigation-menu": {
    tier: "touch",
    note: "A desktop pattern: each trigger opens its content in a popover, or a sheet on phones. A press lights a trigger; a drag scrolls the row.",
  },
  pagination: SAME,
  popover: {
    tier: "same",
    note: "`side` takes `top` and `bottom`; `left` and `right` fall back to `bottom`.",
  },
  progress: {
    tier: "same",
    note: "Indeterminate progress reports its state without the web sweep animation.",
  },
  questionnaire: {
    tier: "same",
    note: "Each choice's keycap shows its number on every screen size, as a label rather than a key to press. With `advanceOnSelect`, a tap on a single choice moves on. The website's keyboard (arrows, number keys, Enter, Escape), its ↵ hint on Next, the arrow over the mark and the slide between questions have no touch counterpart.",
  },
  "radio-group": SAME,
  resizable: {
    tier: "engine",
    note: "`react-resizable-panels` is DOM-only. A drag handle, with increment and decrement actions for screen readers. Panels don't collapse.",
  },
  "scroll-area": {
    tier: "same",
    note: "`Scroll` uses ScrollView momentum for `smooth` and fills the parent for `page`. The `scrollbar` prop controls system indicators. Both fade options paint a gradient with the local background, enclosing Card or page color. Use `fadeColor` for another solid surface. Native has no edge blur or separate `ScrollBar` track.",
  },
  select: {
    tier: "touch",
    note: "Opens as a sheet on phones and a popover on tablets. Rows appear together; on the website they fall in one after another.",
  },
  separator: SAME,
  sheet: {
    tier: "engine",
    note: "Gestures run on the UI thread, with swipe to dismiss and keyboard avoidance. It travels its full size, so the finger stays on it, where the website's moves 2.5rem and fades.",
  },
  sidebar: {
    tier: "touch",
    note: "On phones it reveals behind the page, following the finger, or slides over it from an edge swipe. With `swipeOpen=\"page\"`, that swipe may start anywhere on the page: what scrolls sideways under the finger keeps it. `SidebarRail` toggles on a tap instead of resizing. Row actions always show on phones; on tablets they wait for the current row or a trackpad's hover, and a long press reaches the rest. An action that opens a menu goes in `SidebarMenuActions`, even alone: a `DropdownMenu` draws a view of its own here, and the action would sit under its row. `persist`, `shortcut`, `peek` and `onWidthChange` are accepted and do nothing. A `SubSidebar` in the sidebar keeps the page's state and props, but not a context the page itself provides: put that provider above the App Shell.",
  },
  skeleton: {
    tier: "same",
    note: "The Blueprint loader falls back to native skeleton styling.",
  },
  slider: SAME,
  sonner: {
    tier: "engine",
    note: "Sonner is DOM-only. It shares one engine with `toast`, keeping its API. `position` is accepted and unused: toasts stay at the top. A dialog opened later covers them.",
  },
  spinner: {
    tier: "same",
    note: "Twenty-two original Fabricator animations: 2×2, 3×3 and 4×4 grids, triangles, circles, squares, hexagons, bouncing dots and a classic ring, inspired by [Dot Matrix by Shawn](https://dotmatrix.zzzzshawn.cloud/). Pick the project default with `--spinner <variant>` in the CLI. `variant` overrides it per instance, `speed` scales the cycle, and `animated={false}` pauses it. Native shares the geometry with web and animates on the UI thread; Reduce Motion and motion off leave a still indicator.",
  },
  "syntax-highlight": {
    tier: "same",
    note: "The same tokenizer and colours. Lines scroll sideways in their own `ScrollView`, and Copy writes through `expo-clipboard` and announces the copy to VoiceOver and TalkBack. The CLI embeds the code font in the app; without it, code draws in Menlo on iOS and `monospace` on Android. React Native text doesn't inherit from a view, so `SyntaxHighlightContent` takes `textClassName` for a caption-size block where the website sets the size on `className`.",
  },
  switch: {
    tier: "same",
    note: "Drawn by Fabricator UI, rather than the system's switch, so it matches the website.",
  },
  "tab-strip": {
    tier: "touch",
    note: 'On a phone the strip shows the active tab on a pill with a count of the tabs; a press opens a sheet of every tab as a card, with the new tab button, so `TabStripNew` and `TabStripOverflow` draw nothing there. With `compactAs="count"` the strip is only a button with the count, for a header that names the tab already. From a tablet up the strip scrolls sideways. Tabs reorder from their menu instead of by dragging.',
  },
  table: {
    tier: "same",
    note: "Views in a horizontal scroll: React Native has no table layout, so `rowSpan` isn't supported.",
  },
  tabs: {
    tier: "same",
    note: "Native lists do not automatically scroll the selected tab into view. Keep the labels short enough to fit, or put the list in a sideways scroller with `scrolls`: a swipe then scrolls it, and sliding across the tabs starts with a hold.",
  },
  textarea: SAME,
  toast: {
    tier: "engine",
    note: "Swipe to dismiss. It shares one engine with `sonner`, and a dialog opened later covers it.",
  },
  toggle: SAME,
  "toggle-group": SAME,
  toolbar: {
    tier: "touch",
    note: "Items are pressed rather than reached with the arrow keys: the website's one Tab stop with arrow keys between items has no touch equivalent, so VoiceOver and TalkBack move through each item in turn and read the toolbar's name. A toggle group lights its highlight under the finger and follows a drag along it; in a row that scrolls, that drag starts with a hold. `ToolbarLink` opens its `href` with the system's handler. `ToolbarInput` takes `onChangeText`, as `TextInput` does. A row wider than the screen scrolls sideways with its edges faded, as on the website; a vertical toolbar doesn't scroll.",
  },
  tooltip: {
    tier: "touch",
    note: "A long press shows it, and screen readers read it as the trigger's hint. One shows at a time, so it never travels from one trigger to the next as the website's does.",
  },
  "user-menu": {
    tier: "same",
    note: "Opens as a sheet on phones. UserMenuTheme's tabs are the native Tabs, and the app's theme changes at once: variant and start are accepted without a page reveal.",
  },
  "audio-player": {
    tier: "engine",
    note: "expo-audio plays the file in place of the browser's `<audio>`. The seek bar is dragged or tapped, and shows the time under the finger while dragged; it has no hover preview and doesn't show what has loaded. There's no volume slider: the device's buttons set the volume, and mute stays. The play glyphs fade and scale without the blur. There are no keyboard shortcuts.",
  },
  "video-player": {
    tier: "engine",
    note: "expo-video plays the video in place of the browser's `<video>`. A tap shows or hides the controls and a double tap plays or pauses. Captions are read from the same WebVTT files and drawn by the player. Settings open as a bottom sheet in the theme's colours, full screen is the system's player with its own controls, and there's no volume slider: the device's buttons set the volume. There are no keyboard shortcuts.",
  },
  "workspace-switcher": {
    tier: "same",
    note: "Opens as a sheet on phones. The search dialog has no key hints.",
  },
}
