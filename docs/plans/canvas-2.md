# Canvas 2: one canvas for automations, diagrams and wireframes

Status: done on 26 December 2026 (approved on 25 December 2026), with the gaps listed under [Not checked](#not-checked)

## Goal and scope

Canvas 1.0 draws and edits a graph of cards. This plan makes it the surface an app builds its own canvas product on: an automation builder, a diagram editor, a wireframe tool or a whiteboard, sharing one document, one set of commands and one look on the web, desktop, tablets and phones.

Three changes carry the rest:

- **A controller the app can hold.** Headers, inspectors and side lists outside `<Canvas>` read and edit the same graph.
- **Commands.** Menus, shortcuts, toolbars, search and agents run the same list, which an app can extend.
- **Kits.** One definition of a kind of node gives its look, library entry, inspector, checks, search name and export.

**In scope:** the defects below; the controller, commands, tools and kits; shapes, richer edges, routing and layout; automation, diagram, wireframe and whiteboard kits; an inspector; import and export; agent proposals; live collaboration; and the native engine work these need.

**Out of scope:** running workflows, storing documents or any backend, including one for collaboration; vector path editing, animation timelines and print layout; React Flow Pro features and examples, which our source never references.

[canvas.md](canvas.md) stays the record of 1.0. This plan takes over its _Later_ list and §4.14 and §4.15 of [chat-expansion.md](chat-expansion.md).

## Decisions

Settled on 25 December 2026. [The wireframe](./canvas-2.html) keeps a switch for the options that weren't picked.

| Decision                           | Picked                                                                                                                                                                                                                                                                 | Left out                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **1. What wireframes are made of** | Real Fabricator components in device frames, edited in the inspector and exported as JSX or `fab-*` HTML. A drawing becomes a starting page                                                                                                                            | Sketch shapes, which export to nothing; the app's own live screens joined by arrows, with no editing inside a frame |
| **2. Extras beyond the request**   | All three: agent editing, a whiteboard kit, and live collaboration (cursors, selections and comment pins through a sync port the app supplies)                                                                                                                         | None                                                                                                                |
| **3. Editing on a phone**          | Everything a person needs to finish a change: select, move, connect, add, edit text and properties, one tool at a time, panels as sheets. Marquee starts at tablet width; pens draw on a phone too, as decision 3 in [blocks-everywhere.md](blocks-everywhere.md) says | One node at a time as in 1.0; every desktop tool at 390 px                                                          |

## What is wrong today

Checked on 25 December 2026 at `99c50a6f1`. _Reproduced_ means a scratch test or a page in the browser showed it. _Read_ means the code says so, and its first task is a failing test.

| What someone hits                                                                                                                                                                                   | Where                                                                                                                                                                                  | Proof                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **Alignment never sticks.** A dragged node follows the guides and grid, then jumps to the raw pointer position on release: `120,80` became `126,78`, and a node lined up at `y: 0` landed at `y: 4` | The drop's change skips `getSnap` in [canvas-engine.tsx](../../apps/web/registry/fabricator/shared/ui/canvas-engine.tsx) (line 351)                                                    | Reproduced                        |
| Nodes step on a 20 px grid with `snapToGrid` off, and several nodes dragged together never snap                                                                                                     | Same file, lines 418 and 647                                                                                                                                                           | Reproduced; Read                  |
| **One status change renders every node**, 12 of 12, where a data change renders 1. The docs promise 1, and a live run is a stream of status changes                                                 | `namesKey` in [canvas.tsx](../../apps/web/registry/fabricator/shared/ui/canvas.tsx) (line 378)                                                                                         | Reproduced                        |
| Text of default and group nodes is near white on white in a light app on a dark computer                                                                                                            | React Flow 13's stylesheet follows the system unless an ancestor has `.light`; [FabricatorRoot](../../apps/web/registry/fabricator/shared/ui/fabricator-root.tsx) only toggles `.dark` | Reproduced                        |
| A default node with a problem shows a red ring and no reason. Only a screen reader hears it, while native prints it                                                                                 | The web default node has no `CanvasNodeFooter`: [canvas-node.tsx](../../apps/web/registry/fabricator/shared/ui/canvas-node.tsx) (line 463)                                             | Reproduced on web; Read on native |
| Passing `ref` to `Canvas` turns off keyboard open, connect and menu. Passing `onDrop` replaces library drops                                                                                        | `{...props}` after the root's own `ref` and handlers, `canvas.tsx` line 786                                                                                                            | Reproduced; Read                  |
| Dropping a node on a group leaves it outside, though the source says it goes in                                                                                                                     | No code sets `parentId` on drop, on either platform                                                                                                                                    | Reproduced on web                 |
| After an edge is moved to another node, drawing the first connection again adds nothing                                                                                                             | The moved edge keeps an id made from its old ends: `getEdgeId` in [canvas-model.ts](../../apps/web/registry/fabricator/shared/lib/canvas-model.ts) (line 441)                          | Reproduced in model               |
| The far end of an edge on a `max: 1` handle can't be moved                                                                                                                                          | The edge counts against itself in [canvas-validation.ts](../../apps/web/registry/fabricator/shared/lib/canvas-validation.ts) (line 152)                                                | Reproduced in model               |
| The controls cover the first step of the flowchart example                                                                                                                                          | `fitView` doesn't know about panels                                                                                                                                                    | Seen in the browser               |
| **Native:** edges from a handle inside a row end at the wrong height, which breaks schema tables and branches                                                                                       | `onLayout` gives the place in the row; [canvas-node.tsx](../../apps/web/registry/native/ui/canvas-node.tsx) (line 334) treats it as the place in the node                              | Read                              |
| **Native:** a drag renders every node on every frame                                                                                                                                                | State per frame and a new `position` object per node defeat `React.memo` in [canvas-engine.tsx](../../apps/web/registry/native/ui/canvas-engine.tsx) (lines 585, 1107)                 | Read                              |
| **Native:** one node selected at a time; no guides while dragging, reconnect, custom edges or hardware keys; `lines` and `cross` backgrounds draw dots                                              | Same file, line 660 and the background block                                                                                                                                           | Read                              |
| The docs say ELK or a server layout "fits the same way"                                                                                                                                             | The port returns a `Map`; [elkjs](https://github.com/kieler/elkjs) returns a promise                                                                                                   | Read                              |

The design has limits too. Our own flagship block shows them: [automation-01](../../apps/web/registry/fabricator/shared/blocks/automation-01/page.tsx) carries a `CanvasApiBridge` to reach its own canvas, passes the graph to its inspector by hand, wraps the layout engine to set a direction, computes padding for its panels, and adds steps with `setNodes`, so undo skips them.

- Menus and shortcuts are fixed lists with no way in. A Rename label exists with nothing behind it.
- Passing any child removes the default controls and minimap.
- Every step looks the same. A flowchart's decision is the same rounded card as its start, and there is no shape, text, image, frame or inline text editing.
- An edge has one label and an arrow at one end. It has no colour, dash, bend or crow's foot, and it runs through nodes.

## Expected behavior

[Open the interactive wireframe](./canvas-2.html) to try each kit, an agent's proposal and the phone layout with sample data.

### For the developer

The three steps follow [composable-components.md](composable-components.md): start, customize one part, compose the layout.

**Start.** Today's code keeps working, unchanged.

```tsx
<Canvas defaultNodes={nodes} defaultEdges={edges} label="Refund process" />
```

**Customize one part.** Add a kit, then a kind of node of your own.

```tsx
const approval = defineCanvasNode({
  type: "approval",
  label: "Approval",
  icon: <StampIcon />,
  data: { title: "Approval", approver: "" },
  ports: [
    { kind: "target", side: "left" },
    { kind: "source", side: "right" },
  ],
  fields: [
    { type: "text", name: "title", label: "Name" },
    { type: "select", name: "approver", label: "Approver", options: PEOPLE },
  ],
  validate: (data) => (data.approver ? true : "Choose an approver."),
  component: ApprovalNode,
})

const approvalsKit = defineCanvasKit({ name: "approvals", nodes: [approval] })

<Canvas defaultNodes={nodes} kits={[automationKit, approvalsKit]} />
```

That one definition gives the library entry, the menu item, the inspector rows, the issue in the issues list, the name in search and for screen readers, the check on paste and load, and the schema an agent sees.

**Compose the layout.** One controller, with parts anywhere on the page.

```tsx
const canvas = useCanvasController({ defaultNodes, defaultEdges, kits })

<AppShellHeader>
  <CanvasToolbar controller={canvas} items={["undo", "redo", "publish"]} />
</AppShellHeader>
<Canvas controller={canvas} />
<AppShellPanel>
  <CanvasInspector controller={canvas} />
</AppShellPanel>
```

### For the person editing

| To…               | Desktop and laptop                                                                                | Tablet                                              | Phone                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Choose a tool     | Toolbar or its key: V select, H hand, R shapes, T text, N note, L connector, F frame              | Toolbar; keys with a keyboard                       | One button that opens the tools; back to Select after one use                              |
| Add something     | Draw it, drag from the library, or press + on an edge. By keyboard, its tool's key and then Enter | The same, by touch or Pencil                        | + opens the library as a sheet; it lands in view                                           |
| Pick several      | Marquee, Shift and click, or Space on each by keyboard                                            | Marquee with the Select tool, or Select mode        | Select mode: tap to add. The count and Done sit at the top, the actions over the selection |
| Edit text         | Double click, Enter on a shape, or F2 on anything                                                 | Double tap                                          | Double tap; the field stays above the keyboard                                             |
| Change properties | Inspector beside the canvas                                                                       | Inspector beside the canvas, or a sheet in portrait | Inspector as a sheet at half height                                                        |
| Connect           | Drag from a handle or a shape's edge; or C and choose from a list                                 | The same by touch                                   | Drag from a handle, or Connect to… and choose from a list                                  |
| Line things up    | Guides that hold on release; Align and Distribute in the selection bar                            | The same                                            | Guides; Align in the selection bar                                                         |
| Work with others  | Their cursors, selections and comments show in place; the Comment tool pins a new one             | The same                                            | Selections and comments; cursors too, as they move                                         |
| Run any command   | ⌘K, right click, or its key                                                                       | Long press                                          | Long press                                                                                 |

Escape always steps back: it cancels a gesture, then returns to Select, then clears the selection. In a right-to-left app the panels and toolbars mirror and the graph keeps its coordinates, as today. Every edit is one undo step, whether it came from a drag, the inspector, a paste, a layout or an accepted proposal.

### What each kit is for

| Kit            | Someone can…                                                                                                                                                                                                                                                                         | Shown by                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| **Automation** | Build a flow from typed steps, branch it, drop a connection to pick from the steps that fit, insert a step on an edge, collapse a group into one step, and watch a run light up the path taken with each step's output                                                               | `automation-01` rebuilt on the controller; `canvas-agent-workflow` example |
| **Diagram**    | Draw flowcharts, entity diagrams with crow's feet, state machines, mind maps, org charts and system maps. With a topic selected, Tab adds a child and Enter a sibling, and the tree arranges itself. Escape lets go of it, and Tab leaves the canvas as usual. Lines go round shapes | `diagram-01` block; an example per diagram                                 |
| **Wireframe**  | Lay out screens in phone, tablet and browser frames from real components, change them in the inspector, link a button to another screen, switch to greyscale, play the flow, and copy the code                                                                                       | `wireframe-01` block                                                       |
| **Whiteboard** | Sketch with a pen and highlighter, erase, add notes and images, and mix them with any shape above. On a tablet a pen or Pencil draws while fingers pan                                                                                                                               | `whiteboard-01` block                                                      |

Kits combine: `kits={[diagramKit, wireframeKit]}` puts screens and flowchart shapes on one canvas.

Anything else is a kit of the app's own. The docs build one from public exports alone, a **seating plan**: round and long tables that hold seats, a Table tool, a Seats field, and a rule that two tables can't overlap. It has no edges and needs nothing added to the core. Floor plans, network maps, moodboards and story maps take the same route.

### States

- **Empty:** the kit's own prompt with its first three actions, replaceable with `CanvasEmpty`. Drawing with any tool dismisses it.
- **Loading and failed:** as today, with the words from the kit instead of "workflow". Parts outside the canvas are disabled while it loads.
- **View only and locked:** `mode="view"` takes the tools, library, undo and editing commands off the screen, turns the inspector's fields off and shows the app's reason, such as who can edit it. Selecting, copying, searching and exporting still work. One node can be locked too.
- **An unknown kind of node** (a kit is missing, or a newer file): a labelled placeholder holds its place and edges, and saving writes it back unchanged.
- **Refused:** a connection, paste, import line or agent step that breaks a rule says why and changes nothing. While someone draws a line, the reason shows at the pointer before the drop. Connect to… lists what fits first and gives the reason beside the rest.
- **Someone else is editing:** their cursor and name move over the canvas and their selection has a ring in their colour. What they delete closes for everyone, with a note when it was selected here. Offline, editing goes on and the changes join when the connection is back.
- **Layout running past 300 ms:** a quiet progress in the toolbar with Cancel. Editing goes on, and a result for an older graph is dropped.

## Technical approach

### How the parts fit

```mermaid
flowchart LR
  subgraph In["What goes in"]
    P["Toolbar, menus, library, inspector, search"]
    A["Agent tools, import"]
    K["Kits: automation, diagram, wireframe, whiteboard, or the app's own"]
  end
  subgraph Core["Shared core, no platform code"]
    C["Controller: graph, selection, tool, history"]
    R["Kit registry: kinds, tools, commands, rules"]
    G["Geometry: outlines, anchors, routes, guides, trees"]
  end
  subgraph Out["What comes out"]
    direction LR
    W["Web engine: React Flow 13"]
    N["Native engine: Reanimated, SVG"]
    E["Export: SVG, PNG, Mermaid, code"]
  end

  P -->|"run commands"| C
  A -->|"propose changes"| C
  K --> R
  R --> C
  C --> Out
  G --> Out
```

Everything in the core is plain TypeScript with colocated tests, so web, native, export and agents can't disagree. React Flow stays the web engine: it is MIT and owns pan, zoom, selection and handles well.

### Controller

`useCanvasController` is exported from `hooks/use-canvas` today, but it is undocumented, `<Canvas>` can't take one, and it keeps the graph in React state, so a page that called it would render on every drag frame. It becomes documented API on the library's [tracked-store.ts](../../apps/web/registry/fabricator/shared/lib/tracked-store.ts). Its fields and methods keep their names, and a component renders only when a field it read changes: a page that makes a controller and passes it down stays still during a drag.

- `<Canvas>` without a `controller` makes its own from today's props. With one, passing graph props as well is a development error that names the prop.
- Every part takes an optional `controller` and finds the nearest canvas without it.
- `useCanvasValue(controller, selector)` reads anything else, such as the number of issues.
- `selection` gains an optional `inner`: a node and the id of a part inside it, such as a button on a screen or a row of a table. While it is set, the inspector, Delete, Duplicate, copy and the arrow keys act on that part, and Escape returns to the node.
- Node descriptions for screen readers are read per node instead of built for the whole graph, which fixes the status defect at its cause.

### Commands

A command is data, shaped like the editor's in [editor-commands.ts](../../apps/web/registry/fabricator/shared/lib/editor-commands.ts): `id`, `label`, `icon`, `shortcut`, `keywords`, `surfaces`, `isActive`, `canRun`, `run`. Today's menu items and key map become the first ones, with the same labels and keys, then Rename, Align, Distribute, Bring forward, Send backward, Lock and Collapse.

- Surfaces: `node-menu`, `edge-menu`, `pane-menu`, `selection-bar`, `toolbar` and `search`. Native reads the same list for its long-press menu.
- `commands={(defaults) => …}` on the controller adds, reorders, replaces or removes. Two commands on one shortcut fail in development.
- `CanvasSelectionBar` floats over a selection with the commands that fit it, as an `inverted` Toolbar.
- ⌘K searches nodes and commands in one list.

### Tools

A tool names one of six gestures (`select`, `pan`, `place`, `rect`, `line`, `stroke`) and says what the result becomes. Each engine implements the six once, so a new tool needs no platform code, and native runs them on the UI thread.

```ts
const stamp = defineCanvasTool({
  id: "stamp",
  label: "Stamp",
  icon: <StampIcon />,
  shortcut: "k",
  gesture: "place",
  commit: ({ point }, { api }) => api.addNodes([createStamp(point)]),
})
```

`tool`, `defaultTool` and `onToolChange` follow the usual pattern. A tool returns to Select after one use; a double click keeps it. Enter places one at its usual size in free space, so nothing needs a pointer. A canvas shows a toolbar only when one of its kits has tools, so automations stay as they are. A tool's key works only while that tool is offered.

### Kits

`defineCanvasKit` holds `nodes`, `edges`, `tools`, `commands`, `rules`, `layouts` and `empty`. `resolveCanvasKits` merges a list, the later one winning, as `resolveKits` does for the editor. A kind of node can also say how it behaves as a shape:

- `anchors`: `handles` (today) or `outline`, where a line attaches anywhere on the shape's edge and slides as things move.
- `outline(size)`: one path used to draw, clip, hit test, attach and export.
- `text`: the field a double click edits in place.
- `container`: which kinds it accepts, and whether they sit freely or in a stack.
- `resize`, `getName`, `toSvg` and `migrate`.

A **rule** sees a change before it lands, whether a connection, a drop, a paste or an agent's proposal, and returns true or the reason it can't. `validateConnection` stays as the app's own rule for connections.

**Colours** of shapes, notes, ink and lines are the palette names a node's `color` takes today ([palette-model.ts](../../apps/web/registry/fabricator/shared/lib/palette-model.ts)), so a drawing follows the app's theme in light and dark. A hex value in an imported file is kept once it parses as a colour.

The type of `data` flows into `fields`, `validate` and `component`, so a renamed field is a type error. `nodeTypes`, `edgeTypes` and `library` keep working as an unnamed last kit, and every new word on screen joins `labels`.

### Document

`toJSON()` gains `version: 1`. `parseCanvasDocument(value, { kits })` returns `{ success: true, document, issues }` or `{ success: false, error }`, as `parseTheme` does, and reads files without a version as 1.0's. A problem in one element is an issue on that element and never loses the file.

### Edges and routes

New optional fields: `line` (dash, width, colour), `markers` at each end (arrow, triangle, diamond, circle, bar, and crow's foot one, many, zero or one, zero or many), `labels` at the start, middle and end, `waypoints` a person has dragged, and `state` (`idle`, `flowing`, `taken`, `skipped`). Today's `label` and `marker` read as the middle label and the end marker.

A new `orthogonal` type goes round nodes, in `lib/canvas-routing.ts`: an orthogonal visibility graph searched by length and bends, after [Wybrow, Marriott and Stuckey](https://www.doi.org/10.1007/978-3-642-11805-0_22). Lines between facing sides share the gap however short it is, and two edges between the same nodes take separate lanes. While something moves, only its own edges reroute; past the frame budget they fall back to `smoothstep` until the drop.

An edge always joins two nodes. Dropping a connector on empty canvas offers the shapes that fit there, and a loose arrow is a kind of node in the whiteboard kit. That keeps React Flow, layout and export free of half-connected edges.

### Layout, panels and fit

- **Layout** may return a promise. It receives an abort signal, direction, gaps, ports and nesting, and may return routes and container sizes. Results settle with the motion tokens as one undo step. `canvas-layout` adds `layoutTree` for mind maps and org charts beside dagre. A docs recipe connects ELK.
- **Auto layout:** a kit can arrange on every structural change, which mind maps and org charts need.
- **Fit:** each `CanvasPanel` reports its box, and `fitView`, `focusNode` and new nodes use the area left free. `padding` still overrides. A new item lands in the nearest space in view that covers nothing.
- **Opening on a phone:** a canvas narrower than 640 px opens at 60% or more, from the top left of its content or at the change under review. Fitted whole, the wireframe's 900 px diagram opens at 38% on a phone, with text about 5 px tall. Fit to view and `mode="static"` still show everything, `fitView={{ minZoom }}` sets another floor, and `nodeIds` still frames the nodes it names.
- **Default controls** stay unless replaced: `controls={false}` and `minimap={false}` turn them off. Passing children keeps today's behaviour, so nothing appears twice in existing apps.

### Inspector

`canvas-inspector` draws the selection's `fields` with `ControlsFields`, which already covers numbers, colours, sides, lists and Mixed values on both platforms. A scrub or a run of typing merges into one undo step. Several nodes of different kinds show the fields they share. It takes children for the empty state and for rows of the app's own.

### The kits

**Automation.** The automation block's nodes move into the kit as `CanvasStepNode`, `CanvasNodeBranches` and `CanvasNodeOutput`, the parts the chat plan describes. `applyRunEvents(graph, events)` turns run events into node statuses and edge states. `api.insertNode()` places a step on an edge or at the end of a dropped connection, wired up, as one undo step.

**Diagram.** Fourteen shapes from one pure module of outlines (rectangle, rounded, pill, ellipse, diamond, parallelogram, hexagon, cylinder, document, triangle, trapezoid, cloud, actor, bracket), plus `text`, `frame`, `lane`, `table` with a handle per row, `topic` for trees and `icon` for system maps. Text sizes the shape until someone resizes it. The kind is written as `data-outline`, because the theme owns `data-shape` on the root (contract 11).

**Wireframe.** A `screen` is one node: a `Device` holding a tree of elements in its data, laid out by flex rather than coordinates. React Flow and the native engine see one node per screen, so a board of twenty screens stays cheap.

- An element is `defineCanvasElement({ type, label, component, fields, accepts })`. The kit ships 24, from Stack, Heading and Button to List row, Tabs, Table and Bottom Nav, all with a native version. An app adds its own the same way.
- The content takes no focus or presses while editing; an overlay handles selecting, dropping and reordering. Click selects, a second click goes one level in, Escape one level out, and ⌥↑ and ⌥↓ reorder.
- `CanvasPrototype` plays the screens in a frame, following the links.
- Export writes JSX and `fab-*` HTML from the same tree, which map one to one ([wireframes.md](../../skills/fabricator/wireframes.md)).

**Whiteboard.** `ink`, `image` and `arrow` nodes with pen (P), highlighter (M) and eraser (E) tools. A stroke is simplified and smoothed on release and stored as points, with pressure when a stylus reports it. Our own smoothing is enough for even strokes, so no new dependency.

### Import and export

`canvas-export` is pure and works on both platforms.

| Format                                                          | In                                                                                                   | Out                                                                                                                          |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Our JSON                                                        | Yes                                                                                                  | Yes                                                                                                                          |
| [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/) (`.canvas`) | Text, file, link and group nodes, edges and colours. Its six numbered colours are palette names here | Yes. A kind it can't hold becomes text, and the result lists it                                                              |
| Mermaid                                                         | Flowcharts and entity diagrams, by our own parser. Other lines are listed with their number          | The same two, one kind to a file. The result lists what it left out                                                          |
| SVG                                                             | No                                                                                                   | Shapes, text, ink, images and edges exactly. A custom React node draws as a card with its name unless its kind gives `toSvg` |
| PNG                                                             | No                                                                                                   | From the SVG: a canvas element on the web, `Svg.toDataURL` on native                                                         |
| JSX and `fab-*` HTML                                            | No                                                                                                   | Screens from the wireframe kit                                                                                               |

Paste reads the same formats, plus an image, a link or plain text, and lands at the pointer.

- **A file or a paste can come from anyone.** Links and images pass the checks Properties and Chat Component already make, colours must parse, text in an SVG is escaped, and what is dropped is listed.
- **Images** go through `onUpload`, the handler [File Upload](../../apps/web/registry/fabricator/shared/ui/file-upload.tsx) already takes, with progress and Retry on the node. Without it an image stays in the document as a data URL, up to 1 MB, so saving and undo stay light.

### Agent proposals

`canvas-agent` gives an agent two tools, built from the kits: read the canvas as compact text, and propose a list of changes. They are plain descriptions with JSON schemas, so any SDK can use them and nothing new is installed.

A proposal is held beside the graph, checked by the same rules as a person's edits, and drawn in place: added parts as dashed ghosts, changed ones ringed, removed ones faded. `CanvasProposalBar` steps through and accepts or rejects one or all. On a phone it shows the change and its count, and opens a sheet with every change, the ones the agent left out and why, and Accept all. Accepting is one undo step. If the graph changed underneath, each part is checked again and the ones that no longer fit say why. `diffCanvas(before, after)` uses the same drawing to compare two versions.

### Live collaboration

`canvas-live` keeps several people on one canvas. The app supplies a port that carries small JSON messages, over a WebSocket, Convex, Liveblocks or a `BroadcastChannel`; nothing here is a backend.

```ts
type CanvasLivePort = {
  send: (message: CanvasLiveMessage) => void
  subscribe: (on: {
    message: (message: CanvasLiveMessage) => void
    status?: (status: "open" | "closed") => void
  }) => () => void
}

const live = useCanvasLive(canvas, {
  port,
  person: { id: "ana", name: "Ana Costa" },
})
```

**What wins.** Each field of a node, edge or comment is one register with a stamp (a logical clock, then the person's id), and the later stamp wins. `data` splits by its own keys, so two people changing different fields of one step both keep their change. Position is one register. Merging is commutative and idempotent, so messages may arrive late, twice or in any order, and joining or coming back online is the same merge of a whole state.

- **Deletes** are a register too. A deleted element stays deleted while others go on editing it, and only an explicit add, such as undoing the delete, brings it back. An edge whose end is gone is hidden, not lost, so it returns with its node.
- **Undo** reverts only what this person did, field by field, and only where the value is still theirs. A step with nothing left to revert is skipped. The same rule fixes 1.0, where undoing a move also put back the run status a node had before it.
- **A drag** sends positions at most every 50 ms and ends as one write. Selection, measuring and dragging flags are never sent.
- **People** (`name`, colour, cursor, selection) are presence: throttled, repeated every 5 s and dropped after 15 s of silence.
- **Comments** pin to a node, following it, or to a point. Each message is its own register, so two replies at once both stay. When a node goes, its pins stay where it was. View only can still comment.

`createCanvasRoom()` joins canvases on one page, for tests, demos and stories. A docs recipe shows the port for `BroadcastChannel`, a WebSocket and Convex.

### Native engine

- Dragging, guides, marquee, drawing and the edges of what moves run on the UI thread. The shared geometry functions are already worklets. React commits twice in a drag: once as it starts, to lift the node and its lines out of the rest, and once on release. The approved text said once; nothing commits in between, which is what keeps a drag smooth.
- Handles report their place in the node, whatever they sit inside.
- Nodes outside the view unmount, with edges kept. Several nodes can be selected, and fingers pan while a Pencil or mouse draws and selects.
- Hardware keys: React Native 0.88.2 declares `onKeyDown` on a View, and a search of its iOS sources found nothing that sends it. The first task tests an iPad. **Route taken:** it stays silent there, so keys work on Android and the iPad has a dated entry in `parity-exceptions.json`. An Expo module can close it later without changing the API.
- Stylus pressure comes from the installed Gesture Handler 3.5.1.

### Items, sizes and dependencies

Names are locked once they ship (contract 1), so these are part of what to approve. Both platforms export the same ones.

| Item                | Main exports                                                                                                                                                                                                                                                                                                                                                  | Change |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `canvas`            | Today's, plus `useCanvasController`, `useCanvasValue`, `useCanvasPortsMoved`, `defineCanvasNode`, `defineCanvasEdge`, `defineCanvasTool`, `defineCanvasKit`, `parseCanvasDocument`, `CanvasToolbar`, `CanvasSelectionBar`, `CanvasOverlay`, `CanvasEmpty`, `CanvasShape`, `CanvasShapeWords`, `CanvasNodeText`, `CanvasLayer`; on native `useCanvasNodeColor` | Grows  |
| `canvas-layout`     | dagre, plus `layoutTree` and `layoutFlow`                                                                                                                                                                                                                                                                                                                     | Grows  |
| `canvas-inspector`  | `CanvasInspector`, `CanvasInspectorFields`, `useCanvasInspector`                                                                                                                                                                                                                                                                                              | New    |
| `canvas-automation` | `automationKit`, `createAutomationKit`, `defineCanvasStep`, `CanvasStepNode`, `CanvasResourceNode`, `CanvasNodeBranches`, `CanvasNodeBranch`, `CanvasNodeOutput`, `applyRunEvents`, `commitRunEvents`, `formatRunDuration`                                                                                                                                    | New    |
| `canvas-diagram`    | `diagramKit`, `createDiagramKit`                                                                                                                                                                                                                                                                                                                              | New    |
| `canvas-wireframe`  | `wireframeKit`, `createWireframeKit`, `defineCanvasElement`, `CanvasPrototype`                                                                                                                                                                                                                                                                                | New    |
| `canvas-whiteboard` | `whiteboardKit`, `createWhiteboardKit`                                                                                                                                                                                                                                                                                                                        | New    |
| `canvas-export`     | `exportCanvas`, `importCanvas`, `exportKit`, `createExportKit`, `saveCanvasFile`                                                                                                                                                                                                                                                                              | New    |
| `canvas-agent`      | `createCanvasAgentTools`, `CanvasProposalBar`, `CanvasProposalList`, `useCanvasProposals`, `diffCanvas`                                                                                                                                                                                                                                                       | New    |
| `canvas-live`       | `useCanvasLive`, `useCanvasRoom`, `CanvasLive`, `CanvasPeople`, `CanvasComments`, `CanvasCommentList`, `createCanvasRoom`                                                                                                                                                                                                                                     | New    |

Each new item has its own docs page, listed under Canvas in the sidebar as Record View is under Kanban. An app pays for the kits it imports.

`./canvas` is 227.5 KB gzipped today with nothing loaded on demand. It may not grow. Search, the connect list and the palette move behind first use, with 200 KB as the target.

| Considered        | Licence and unpacked size, npm on 25 December 2026 | Decision                                                                             |
| ----------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------ |
| tldraw SDK        | Needs a licence key in production                  | No. [Everyone downstream would need a key too](https://tldraw.dev/community/license) |
| Excalidraw        | MIT                                                | No. A whole web app, with no React Native version                                    |
| elkjs             | EPL-2.0 or GPL-3.0, 8.2 MB                         | Not bundled. A recipe on the layout port                                             |
| libavoid-js       | LGPL-2.1, 1 MB                                     | Not bundled. Our own router, shared with native                                      |
| mermaid           | MIT, 16.7 MB                                       | Not bundled. Our own parser for the two diagrams we read                             |
| react-native-skia | MIT, 10 MB                                         | Not now. Revisit if SVG misses the native budget below                               |

No new runtime dependency.

### Compatibility

Every existing export, prop, slot and callback stays (contract 1). `onConnectToPane` and `onEdgeInsert` still win over the built-in picker when given. People will notice these, each in the changelog:

- Alignment holds on release, and nodes move freely when `snapToGrid` is off.
- A node dropped on a group goes inside. A marquee picks a group only when it's wholly inside.
- Fit leaves room for panels, and for the minimap when a node would lie under it. A phone opens at a size people can read.
- Cards keep their size, lines and Tidy up when zoomed out. Notes grow with their text and take a colour as paper.
- The canvas is one Tab stop, an empty one too. Space scrolls the page outside a canvas; 1.0 blocked it everywhere.
- The wheel and the trackpad move the view as far as the fingers go, twice 1.0's speed.
- The library leaves the screen outside edit mode and folds to a button on a phone. A paste lands at the pointer.
- On native, nodes have the website's sizes, a tap on a selected node keeps it selected, and on touch an unselected node that fills more than a quarter of the view is panned over.

Native lands with each item (contract 9). What a phone leaves out by design is documented, not an exception.

## Implementation

One list in dependency order. The first group can ship alone as a patch. Everything after it only adds, so each kit can ship as it lands.

- [x] **Defects, each starting from a failing test**
  - [x] Keep the snapped position on release, snap to the grid only with `snapToGrid`, and snap several nodes as one box.
  - [x] Render one node for one status change; add `canvas.perf.mjs` with 1,000 nodes.
  - [x] Follow the app's colour scheme inside the canvas on a computer set to the other one.
  - [x] Print a default node's problem under its title on the web, as native does, with no empty footer when there is none.
  - [x] Merge a consumer's `ref`, `onDrop` and `onDragOver` with the canvas's own.
  - [x] Give a moved edge's old connection a free id, and leave the moving edge out of its own limit.
  - [x] Put a node dropped on a group inside it, and take it out when dragged away, on both platforms.
  - [x] Native: measure nested handles against the node; draw `lines` and `cross` backgrounds.
  - [x] Correct the ELK and status claims in the docs until the layout port is async.
- [x] **Core**
  - [x] Store-backed, documented `useCanvasController`, `controller` on every part, `useCanvasValue`, `selection.inner`.
  - [x] Command model; move today's menus and keys onto it on both platforms with the same labels and shortcuts; `CanvasSelectionBar`; commands in ⌘K.
  - [x] Kit registry, `defineCanvasNode`, `defineCanvasEdge`, `defineCanvasKit`, rules, field checks feeding `CanvasIssues`.
  - [x] Versioned document, `parseCanvasDocument`, placeholder for unknown kinds.
  - [x] Panel-aware fit, a readable opening on phones, new items in free space.
  - [x] Public `CanvasOverlay` and `CanvasEmpty`, kit wording and the app's reason for view only.
  - [x] Rename, align, distribute, order, lock, collapse and `api.insertNode`.
- [x] **Native engine**
  - [x] Test hardware keys on an iPad and record the route taken.
  - [x] Move dragging, live guides and connected edges to the UI thread; unmount what is out of view. A resize still goes through JavaScript each frame.
  - [x] Select mode, marquee on tablets, reconnect, custom edges, trackpad and mouse input.
- [x] **Drawing**
  - [x] Tool model with the six gestures on both engines, and Enter to place; `CanvasToolbar`.
  - [x] Shape outlines, outline anchors, text editing in place, frames.
  - [x] Edge lines, markers, labels, waypoints and states; reasons at the pointer and in Connect to…; the orthogonal router.
  - [x] Async layout port, `layoutTree`, auto layout, settle motion.
- [x] **Parts and kits**
  - [x] `canvas-inspector` on `ControlsFields`, as a panel and a sheet.
  - [x] `canvas-automation`; rebuild `automation-01` on the controller and delete its bridge, padding and width code; port the block to React Native as a demo block, `demos/react-native/src/blocks/automation-01`, beside `diagram-01`, `whiteboard-01` and `wireframe-01`.
  - [x] `canvas-diagram`; examples for flowchart, entity, state machine, mind map, org chart and system map; `diagram-01`.
  - [x] `canvas-export` with fixtures for each format; link and image checks; `onUpload`; paste of images, links, text and diagrams.
  - [x] `canvas-wireframe` with 24 elements, `CanvasPrototype` and code export; `wireframe-01`.
  - [x] `canvas-whiteboard`; `whiteboard-01`.
  - [x] `canvas-agent`, `CanvasProposalBar`, `diffCanvas`; the `canvas-agent-workflow` example with a scripted agent.
  - [x] `canvas-live`: registers and merge, presence, undo limited to one's own work, cursors, selections and comment pins; an example with two canvases on one page.
- [x] **Docs and checks**
  - [x] A docs page per item; rewrite the advanced Canvas guides around start, customize and compose; React Native differences.
  - [x] A Build a kit guide with the seating plan as its example, on web and native.
  - [x] Update DESIGN.md (choosing a component, canvas tools and keys), COMPONENT-GROUPS.md, the skill's component list and wireframe guide, NOTICE.md if needed, the unreleased changelog, and the entries moved out of canvas.md and chat-expansion.md.
  - [x] Run the checks in the Definition of Done and record what was seen on each platform here.

## Acceptance Criteria

| Observable outcome                                                  | Verification                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alignment holds                                                     | Browser test: drag a node to 4 px off a neighbour's top. It shows a guide and its saved `y` equals the neighbour's after release. With `snapToGrid` off and nothing near, it stays where it was dropped                                                                                              |
| A run updates one step at a time                                    | Perf test: 1,000 nodes, change one status. One node renders                                                                                                                                                                                                                                          |
| Parts outside the canvas stay quiet                                 | Perf test: pan and drag for 30 frames with an inspector and a toolbar outside. Neither renders until the drop                                                                                                                                                                                        |
| Text is readable when the app and the computer use different themes | Browser test with the system scheme emulated both ways; axe contrast on default, group and note nodes, and on a shape and a note in each palette colour                                                                                                                                              |
| A node says what is wrong with it                                   | Browser test: a default node with `invalid` shows the message under its title, in both themes with axe contrast clean. Clearing it leaves the node at its old height                                                                                                                                 |
| A consumer's `ref` and `onDrop` add to the canvas's                 | Pass both, press Enter on a node, drop a library item. The node opens, the item lands, and both consumer handlers ran                                                                                                                                                                                |
| Existing apps keep working                                          | Every 1.0 docs example compiles and passes its tests unmodified; `native:parity --strict` passes; saved 1.0 JSON loads with no issues                                                                                                                                                                |
| The automation block needs no workarounds                           | `CanvasApiBridge`, the padding constants and the width observer are gone. Adding a step on an edge, then Undo, restores the exact graph. Before and after screenshots at 390 and 1280 px match                                                                                                       |
| One definition is enough for a new kind                             | Test: the approval kind appears in the library, the menu, search and the inspector, reports its issue, and rejects a paste with bad data, with no other code                                                                                                                                         |
| An app can make a kit we didn't plan for                            | The seating plan in the docs imports public exports only and changes no canvas file. On web and native: add a table with its tool, set its seats, drag it over another and read why it goes back, export it to SVG                                                                                   |
| Commands agree everywhere                                           | Test: every command with a shortcut appears once in search with that shortcut. Removing one removes it from the menu, the keys, the bar and native. Two on one shortcut throw in development                                                                                                         |
| Everything works by keyboard                                        | By hand and axe, with no pointer: choose a tool, place a shape with Enter, name it, connect it with C, select two with Space, align them and open the inspector. Focus returns to the canvas each time, and after Escape in a mind map Tab leaves it. Test: every key a menu shows runs that command |
| A fit never hides a node behind a panel                             | Browser test: library, controls and inspector open at 1280 and 390 px. After fit, no node's box overlaps a panel's                                                                                                                                                                                   |
| A phone opens at a readable size                                    | Browser test at 390 px and an iPhone: the diagram example opens at 60% or more from its top left, Fit to view then shows every node, and a static canvas shows them all from the start. `fitView={{ minZoom: 0.1 }}` opens it as 1.0 did                                                             |
| Lines avoid shapes                                                  | Unit tests on fixtures, including a boxed-in end, overlapping nodes and a self-loop. Bench: rerouting one dragged node's edges among 1,000 nodes takes 8 ms or less at p95                                                                                                                           |
| A refusal explains itself                                           | Draw a line to a step that would make a loop. The reason shows at the pointer before the drop, and the graph is unchanged after it. In Connect to… that step is off with the same reason. The same rule refuses it in a paste and in an agent's proposal                                             |
| A slow or failed layout is safe                                     | Test: resolve a layout after an edit, reject one, and cancel one. The graph is unchanged, the reason shows, and a later layout works                                                                                                                                                                 |
| Several items edit as one                                           | Select shapes of two kinds. Different values show Mixed; scrubbing width changes all; one Undo restores them                                                                                                                                                                                         |
| Nothing is lost on load                                             | Test: load a file with an unknown kind, a broken node and an edge to nowhere. The rest shows, issues name the three, and saving keeps the unknown node byte for byte                                                                                                                                 |
| Entity rows connect on native                                       | iPhone simulator and Android emulator: each line of the schema example meets its own row, before and after a drag                                                                                                                                                                                    |
| Native drags stay on the UI thread                                  | Drag one of 200 nodes. A render counter shows one commit as it starts, none while it moves and one on release, and the connected edges follow                                                                                                                                                        |
| Phone editing is complete                                           | On an iPhone, and in the web canvas at 390 px with touch: add a step from the sheet, connect it, rename it, select three nodes, align them and undo. Repeat in iPad portrait and landscape, with a keyboard and Pencil where the device allows                                                       |
| A wireframe becomes a page                                          | Build a two-screen flow, export both forms. The JSX typechecks and matches the canvas at 390 px; the HTML opens with no errors in `fabricator.diagnostics`; Play follows the link. Delete with a button selected removes the button and keeps the screen                                             |
| Exports are faithful and honest                                     | Fixtures round trip through our JSON and JSON Canvas. SVG and PNG match a screenshot of the diagram examples. An unsupported Mermaid line is reported with its number and the rest imports                                                                                                           |
| A stranger's file is safe                                           | Fixtures: a `javascript:` link, an `http` image, an SVG label holding a script tag and a 5 MB image. None runs or loads, each is listed, and the rest imports                                                                                                                                        |
| An agent can't change the graph unseen                              | Scripted agent: propose an add, a change, a delete and an invalid edge. The graph is unchanged until Accept, the invalid one returns its reason, Reject leaves no trace, and one Undo reverts an accept. At 390 px the bar shows the whole title and its count, and the sheet accepts all            |
| People end up with the same canvas                                  | Test: three controllers in one room take 2,000 random edits, deletes and undos while messages are delayed, doubled and reordered. All three documents end equal. Browser: two canvases on a page; a drag in one moves the node in the other                                                          |
| Undo never touches someone else's work                              | Test: one person renames a node, another moves it, the first undoes. The name goes back and the move stays. Undoing a move of a node someone deleted does nothing, and the step before it is undone instead                                                                                          |
| A comment stays with its subject                                    | Browser and iPhone: pin a comment to a node, reply from the second canvas, move the node, then delete it. The pin follows, then stays where the node was, with both replies                                                                                                                          |
| Desktop windows behave                                              | Electron and Tauri: trackpad pinch and pan, right click, paste an image, and drop a file, in the real window                                                                                                                                                                                         |
| The core stays small                                                | `react:size`: `./canvas` at or under 227.5 KB gzipped, kits in their own budgets, and nothing from a kit in the core's bundle                                                                                                                                                                        |

## Definition of Done

Every implementation item is complete, every criterion above is verified with its evidence recorded in this file, and these pass:

- `bun run check` and `bun run test`
- `bun run registry:build`, with the committed indexes updated and no gitignored output staged
- in `apps/web`: `bun run native:parity --strict`, `native:differences`, `react:build` then `react:size`, `react-native:build`, and `html:build` then `html:check` and `html:smoke`
- `bun run demo check`, and `bun scripts/rebrand.ts --check`
- UI seen in light and dark, at phone, tablet and desktop widths, by keyboard alone, with axe clean on each new docs page and block
- iPhone, iPad and Android, Electron and Tauri, each listed with what was checked and what wasn't

## Evidence

Recorded on 26 December 2026 on the final code. _Browser_ is a scripted Chrome session with real pointer, key and touch input; _unit_ is a test in the repo. Where the result differs from the criterion, the row says so.

| Outcome                                                             | What was seen                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Alignment holds                                                     | Browser: a guide 4 px off, and the saved top equals the neighbour's after release. With nothing near, a node stays where it was dropped                                                                                                                |
| A run updates one step at a time                                    | `perf canvas`, 1,000 nodes: one status change renders one node, starting and ending                                                                                                                                                                    |
| Parts outside the canvas stay quiet                                 | `perf canvas`: 0 outside renders over 30 frames of pan and 30 of drag                                                                                                                                                                                  |
| Text is readable when the app and the computer use different themes | Browser: axe clean on all four pairs of app and system theme. Coloured table titles failed at 3.7:1 in light and are now above 4.5:1 for every palette colour (unit, `canvas-shades.test.ts`)                                                          |
| A node says what is wrong with it                                   | Browser: the message is under the title, and clearing it restores the height                                                                                                                                                                           |
| A consumer's `ref` and `onDrop` add to the canvas's                 | Browser: Enter opens the node, the drop lands, both handlers ran                                                                                                                                                                                       |
| Existing apps keep working                                          | The eleven web examples and the native one from `99c50a6f1` typecheck unmodified. The web ones draw at 1280 and 390 px, in light, dark, LTR and RTL, with no console or axe problem. A 1.0 file loads with no issues (unit, `canvas-document.test.ts`) |
| The automation block needs no workarounds                           | The bridge, padding constants and width observer are gone. At 1280 px before and after match. At 390 px they differ on purpose: larger controls without zoom steps, and the issues list no longer sits under Run                                       |
| One definition is enough for a new kind                             | Unit: `canvas-extending.test.ts`, `canvas-kit-model.test.ts`                                                                                                                                                                                           |
| An app can make a kit we didn't plan for                            | Browser: the seating plan adds a table by key, sets its seats and is sent back over another. Its native version was run on a simulator                                                                                                                 |
| Commands agree everywhere                                           | Unit: `canvas-command-model.test.ts`, including 1.0's key map                                                                                                                                                                                          |
| Everything works by keyboard                                        | Browser, no pointer: place, name, connect with C, select two, align, open the inspector, return. Tab leaves the canvas                                                                                                                                 |
| A fit never hides a node behind a panel                             | Browser at 1280 and 390 px                                                                                                                                                                                                                             |
| A phone opens at a readable size                                    | Browser at 390 px, all four parts. The four blocks were seen on an iPhone                                                                                                                                                                              |
| Lines avoid shapes                                                  | Unit fixtures. `perf canvas`: rerouting takes 2.2 ms at p95, against 8                                                                                                                                                                                 |
| A refusal explains itself                                           | Browser: the reason is at the pointer before the drop, nothing changes after it, and Connect to… has the step off with the same reason. The agent kits refuse the same line                                                                            |
| A slow or failed layout is safe                                     | Unit: `canvas-controller.test.ts` and `canvas-layout.test.ts`                                                                                                                                                                                          |
| Several items edit as one                                           | Browser: two are coloured and undone as one step. Unit for Mixed: `canvas-inspector-model.test.ts`                                                                                                                                                     |
| Nothing is lost on load                                             | Unit: `canvas-document.test.ts`                                                                                                                                                                                                                        |
| Entity rows connect on native                                       | Seen on iPhone and Android, before and after a drag                                                                                                                                                                                                    |
| Native drags stay on the UI thread                                  | One commit as it starts, one on release, none between                                                                                                                                                                                                  |
| Phone editing is complete                                           | Browser at 390 px with touch, iPhone and Android phone. See the gaps for the iPad's keyboard and Pencil                                                                                                                                                |
| A wireframe becomes a page                                          | Browser: every element is written as JSX and as HTML with no diagnostics, Play follows the link, Delete removes the element and keeps the screen                                                                                                       |
| Exports are faithful and honest                                     | Unit round trips, and Browser: the Mermaid line that couldn't be read is named and the rest comes in                                                                                                                                                   |
| A stranger's file is safe                                           | Browser: no script address becomes a link or a picture. Unit: `canvas-export-model.test.ts`                                                                                                                                                            |
| An agent can't change the graph unseen                              | Unit: `canvas-agent-model.test.ts`. Browser: the proposal bar on the automation, diagram and wireframe kits                                                                                                                                            |
| People end up with the same canvas                                  | Unit: `canvas-live-model.test.ts` and its random run. Browser: a drag in one canvas moves the node in the other. On a phone the others see it when it's let go                                                                                         |
| Undo never touches someone else's work                              | Unit and Browser: undo leaves the other's move                                                                                                                                                                                                         |
| A comment stays with its subject                                    | Browser and iPhone: pinned, answered from the second canvas, moved, deleted, and the pin stays with its thread. This run found the reply sheet pushing the whole graph out of view on a phone, now fixed (unit, `canvas-touch-model.test.ts`)          |
| Desktop windows behave                                              | Partly. See the platforms below                                                                                                                                                                                                                        |
| The core stays small                                                | `react:size`: `./canvas` is about 225 KB gzipped, against 227.5                                                                                                                                                                                        |

### Platforms

- **iPhone:** the four blocks and nine component pages in light; select, drag, comment, reply, delete.
- **iPad:** three blocks in dark, and the minimap, which cropped its nodes and is fixed.
- **Android phone and tablet width:** blocks, all kit pages, drag with rerouting, undo, inspector sheet, export menu, prototype, test run; on the tablet also pen, eraser and minimap.
- **Electron window:** the four blocks, drag, ⌘Z, ⌘D and pasted Mermaid.
- **Tauri window:** `diagram-01` draws in the built app. Input was tested in the same engine outside it: click, drag, ⌘Z, ⌘D, ⌘C, ⌘V and pasted Mermaid. Tauri keeps every drop for itself until `dragDropEnabled` is off, which the demo now sets and the Canvas page documents.
- **Safari's engine:** React Flow's minimap reported a hydration mismatch there. The canvas now draws the map's nodes itself.

### Different from the plan

- Hardware keys work on Android. An iPad's reach only text fields, a dated exception in `parity-exceptions.json`.
- A picture can't be shared as PNG from the Android demo; SVG and the text formats can.
- Native JSX export prints web React.
- The HTML kit's stylesheet budget went from 165.8 to 176.3 KB, 8.9 of them for the four canvas blocks.

### Not checked

- Trackpad pinch, right click and dropping a file from the Finder, by hand, in the Electron and Tauri windows.
- An Apple Pencil and a hardware keyboard on a real iPad.
- Safari itself, and any real phone or tablet.
- Edit > Copy from a Safari or Tauri menu. The canvas copies on ⌘C and from its own menu, and doesn't answer the page's `copy` event.
