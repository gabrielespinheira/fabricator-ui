// What scenarios.browser.mjs drives: each scene is one small use of Composite.
// Everything a scene reports goes to `record`, in the order it happened.
import * as React from "react"
import { createPortal, flushSync } from "react-dom"

import {
  Button,
  CompositeProvider,
  ContextMenu,
  Drag,
  Drop,
  Fade,
  Float,
  Group,
  Icon,
  Image,
  Input,
  Menu,
  type MenuAction,
  Motion,
  Resize,
  Scroll,
  Sort,
  Surface,
  Swipe,
  Text,
} from "@/registry/bases/__base__/lib/composite"
import {
  Dialog as LibraryDialog,
  DialogContent,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from "@/registry/bases/__base__/ui/drawer"

type Entry = readonly [name: string, ...values: unknown[]]
declare global {
  interface Window {
    __log: Entry[]
    /** Changes a scene from outside, as a server or a timer would. */
    __act: Record<string, (value?: unknown) => void>
  }
}

function record(...entry: Entry) {
  window.__log.push(entry)
}
const on =
  (name: string) =>
  (...values: unknown[]) =>
    record(name, ...values)

/** Exposes a function to the script while the scene is mounted. */
function useAct(name: string, act: (value?: unknown) => void) {
  React.useEffect(() => {
    // On the page by the time the script looks, however slow the machine.
    window.__act[name] = (value) => flushSync(() => act(value))
  })
}

const PIXEL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='teal'/%3E%3C/svg%3E"

function Glyph(props: React.ComponentPropsWithoutRef<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M4 12h16M12 4v16" />
    </svg>
  )
}

/** A box with fixed corners to drag inside, away from the window's edges. */
function Stage({
  width = 400,
  height = 300,
  style,
  ...props
}: React.ComponentProps<"div"> & { width?: number; height?: number }) {
  return (
    <div
      id="stage"
      style={{
        position: "relative",
        margin: 60,
        width,
        height,
        outline: "1px dashed gray",
        ...style,
      }}
      {...props}
    />
  )
}

const LONG = "A title that is far too long for the narrow card that shows it"
const WORD =
  "https://example.com/an/address/that/never/takes/a/break/on/its/way"

const longActions = [
  { label: LONG, shortcut: "⌘D", onPress: on("press") },
  { label: LONG + LONG, actions: [{ label: WORD, onPress: on("press") }] },
]

const note = (
  <Surface level={3} style={{ width: 100, height: 60 }}>
    <Text>Note</Text>
  </Surface>
)

// --- Group, Button and Surface ----------------------------------------------

function Tabs({ activation }: { activation?: "automatic" }) {
  return (
    <>
      <button id="before">Before</button>
      <Group
        selection="tabs"
        activation={activation}
        defaultValue="two"
        onValueChange={on("tab")}
      >
        <Surface
          role="tablist"
          aria-label="Views"
          direction="row"
          level={1}
          padding={1}
        >
          <Button itemId="one">One</Button>
          <Button itemId="two">Two</Button>
          <Button itemId="three" disabled>
            Three
          </Button>
          <Button itemId="four">Four</Button>
        </Surface>
        {["one", "two", "four"].map((id) => (
          <Surface key={id} panelFor={id}>
            <Text>Panel {id}</Text>
          </Surface>
        ))}
      </Group>
      <button id="after">After</button>
    </>
  )
}

function ClosingTabs({ controlled }: { controlled?: boolean }) {
  const [tabs, setTabs] = React.useState(["one", "two", "three"])
  const [value, setValue] = React.useState("two")
  useAct("close", (id) => setTabs(tabs.filter((tab) => tab !== id)))
  const selection = controlled
    ? {
        value,
        onValueChange(id: string) {
          record("tab", id)
          setValue(id)
        },
      }
    : { defaultValue: "two", onValueChange: on("tab") }
  return (
    <Group selection="tabs" {...selection}>
      <Surface role="tablist" aria-label="Files" direction="row">
        {tabs.map((id) => (
          <Button key={id} itemId={id}>
            {id}
          </Button>
        ))}
      </Surface>
      {tabs.map((id) => (
        <Surface key={id} panelFor={id}>
          Panel {id}
        </Surface>
      ))}
    </Group>
  )
}

function Toggles() {
  return (
    <>
      <button id="before">Before</button>
      <Group
        selection="multiple"
        defaultValue={["b"]}
        min={1}
        max={2}
        onValueChange={on("pick")}
      >
        <Surface role="group" aria-label="Format" direction="row">
          <Button itemId="a">A</Button>
          <Button itemId="b">B</Button>
          <Button itemId="c">C</Button>
        </Surface>
      </Group>
      <Group
        selection="single"
        defaultValue="x"
        allowEmpty
        onValueChange={on("size")}
      >
        <Surface role="group" aria-label="Size" direction="row">
          <Surface itemId="x" onPress={on("press")} padding={2}>
            X
          </Surface>
          <Surface itemId="y" onPress={on("press")} padding={2}>
            Y
          </Surface>
          <Surface itemId="z" onPress={on("press")} padding={2} disabled>
            Z
          </Surface>
        </Surface>
      </Group>
    </>
  )
}

/** What an app puts on any element, on the one each Trait draws. */
function Attributes() {
  const [isRefused, setRefused] = React.useState(false)
  useAct("refuse", () => setRefused(true))
  const own = (name: string) => ({
    ref: (node: HTMLElement | null) => node?.setAttribute("data-ref", name),
    title: name,
    style: { outlineOffset: 7 },
    // As a component that passes its own props on does.
    role: undefined,
    tabIndex: undefined,
    onPointerDown(event: React.PointerEvent) {
      record("down", name)
      if (isRefused) event.preventDefault()
    },
    onKeyDown(event: React.KeyboardEvent) {
      record("key", name)
      if (isRefused) event.preventDefault()
    },
  })
  const anchor = React.useRef<HTMLDivElement>(null)
  return (
    <Surface gap={2} className="relative">
      <Drag {...own("drag")} label="Note" onValueChange={on("moved")}>
        {note}
      </Drag>
      <Drag {...own("transfer")} id="card" label="Card">
        {note}
      </Drag>
      <Drop {...own("drop")} aria-label="Lane" onDrop={on("dropped")}>
        <Surface style={{ width: 200, height: 40 }}>Lane</Surface>
      </Drop>
      <Drop {...own("files")} onFiles={on("files")}>
        Files
      </Drop>
      <Sort
        {...own("sort")}
        aria-label="Order"
        items={["a", "b"]}
        trigger="item"
        onMove={on("sorted")}
      >
        {(id) => <Surface style={{ height: 30 }}>{id}</Surface>}
      </Sort>
      <Swipe {...own("swipe")} label="Row" onSwipe={on("swiped")}>
        <Surface style={{ height: 30 }}>Swipe</Surface>
      </Swipe>
      <Resize
        {...own("resize")}
        min={100}
        max={200}
        onValueChange={on("resized")}
      >
        <Surface style={{ height: 40 }}>Panel</Surface>
      </Resize>
      <Motion {...own("motion")} enter="fade" delay={1}>
        <div ref={anchor}>Motion</div>
      </Motion>
      <Surface className="relative h-20">
        <Fade {...own("fade")} strength={0.1} onPress={on("faded")} />
        <Float {...own("docked")} placement="top">
          <Surface level={3}>Docked</Surface>
        </Float>
      </Surface>
      <Float {...own("window")} relativeTo="viewport" placement="right">
        <Surface level={3}>Window</Surface>
      </Float>
      <Float {...own("anchored")} relativeTo={anchor} placement="right">
        <Surface level={3}>Anchored</Surface>
      </Float>
    </Surface>
  )
}

/** The same attributes on every field, and on a photo that never comes. */
function FieldAttributes() {
  const own = (name: string) => ({
    label: name,
    title: name,
    "data-testid": name,
    className: "mt-1",
    style: { outlineOffset: 7 },
    onBlur: () => record("left", name),
  })
  return (
    <Surface gap={2} padding={2}>
      <button id="before">Before</button>
      <Input {...own("text")} />
      <Input {...own("notes")} type="textarea" resizable={false} />
      <Input {...own("count")} type="number" />
      <Input {...own("secret")} type="password" />
      <Input {...own("phone")} type="tel" mask="### ###" />
      <Input {...own("plan")} type="select" options={["a", "b"]} />
      <Input {...own("size")} type="radio" options={["s", "m"]} />
      <Input {...own("terms")} type="checkbox" />
      <Input {...own("updates")} type="switch" hideLabel />
      <Image
        alt="Gone"
        fallback="G"
        width={40}
        height={40}
        loading="lazy"
        title="photo"
        data-testid="photo"
        onClick={() => record("pressed", "photo")}
      />
    </Surface>
  )
}

/** Nothing chosen yet, and the first one isn't on this screen. */
function OpenToggles() {
  return (
    <>
      <button id="before">Before</button>
      <Group selection="multiple">
        <Surface role="group" aria-label="Format" direction="row">
          <Button itemId="hidden" className="hidden">
            Hidden
          </Button>
          <Button itemId="a">A</Button>
          <Button itemId="b">B</Button>
        </Surface>
      </Group>
    </>
  )
}

function RouterLink({
  children,
  ...props
}: React.ComponentProps<"a"> & { href: string }) {
  return (
    <a
      {...props}
      data-router=""
      onClick={(event) => {
        props.onClick?.(event)
        if (!event.defaultPrevented) record("route", props.href)
        event.preventDefault()
      }}
    >
      {children}
    </a>
  )
}

function Links() {
  return (
    <CompositeProvider link={RouterLink}>
      <Button id="link" href="/a" onPress={on("press")}>
        Link
      </Button>
      <Button id="link-off" href="/b" disabled onPress={on("press")}>
        Off
      </Button>
      <Surface id="card" href="/c" level={2} padding={3}>
        <Text>Card</Text>
      </Surface>
      <Surface
        id="card-off"
        href="/d"
        disabled
        onClick={on("click")}
        level={2}
        padding={3}
      >
        <Text>Card off</Text>
      </Surface>
      <Surface id="off" disabled onPress={on("press")} onClick={on("click")}>
        Off
      </Surface>
      <Surface as="fieldset" id="fields" disabled>
        <input />
      </Surface>
      <Button id="busy" loading onPress={on("press")}>
        Save
      </Button>
    </CompositeProvider>
  )
}

/** Boxes whose sizes and corners the browser works out from the props. */
function Layout() {
  const box = (id: string, width?: number, height = 20) => (
    <Surface id={id} style={{ width, height }} />
  )
  return (
    <div style={{ width: 600 }}>
      <Surface id="grid" columns="auto" minColumnWidth={40} gap={2}>
        <Surface id="wide" span={2} style={{ height: 20 }} />
        <Surface id="tall" rowSpan={2} />
        {box("one")}
        {box("two")}
      </Surface>
      <Surface
        id="row"
        direction="row"
        align="center"
        justify="space-between"
        paddingX={4}
        paddingY={2}
      >
        {box("start", 100, 40)}
        {box("end", 50)}
      </Surface>
      <Surface id="wrap" direction="row" wrap gap={1}>
        {box("first", 250)}
        {box("second", 250)}
        {box("third", 250)}
      </Surface>
      <Surface direction="row">
        {box("fixed", 100)}
        <Surface id="rest" grow />
      </Surface>
      <Surface id="own" padding={6} gap={6} className="gap-0 p-1 sm:p-2" />
      <Surface id="card" level={3} padding={2}>
        <Surface id="inner" level={1} padding={1}>
          <Image id="cover" alt="" src={PIXEL} width={40} height={40} />
        </Surface>
        <Surface id="pill" shape="pill" level={1} padding={2}>
          <Button id="round">Round</Button>
          <Button id="square" shape="rounded">
            Square
          </Button>
        </Surface>
      </Surface>
      <Surface as="ul">
        <Surface as="li" id="entry" onClick={() => record("click")}>
          Entry
        </Surface>
      </Surface>
    </div>
  )
}

/** A panel that costs nothing until its tab is chosen. */
function LightTabs() {
  return (
    <Group selection="tabs" defaultValue="one">
      <Surface role="tablist" aria-label="Views" direction="row">
        <Button itemId="one">One</Button>
        <Button itemId="two">Two</Button>
      </Surface>
      {["one", "two"].map((id) => (
        <Surface key={id} panelFor={id} keepMounted={false}>
          <Probe name={id} />
        </Surface>
      ))}
    </Group>
  )
}

/** Work behind one choice of a Group, and behind a form's own button. */
function Waiting() {
  const [isWaiting, setWaiting] = React.useState(false)
  useAct("setWaiting", (value) => setWaiting(value === true))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        record("submit")
      }}
    >
      <Group selection="single" defaultValue="sync">
        <Surface direction="row" gap={1}>
          <Button itemId="one">One</Button>
          <Button itemId="sync" loading={isWaiting} onPress={on("press")}>
            <Icon icon={Glyph} />
            Sync
          </Button>
          <Button itemId="three">Three</Button>
        </Surface>
      </Group>
      <Input label="Name" />
      <Button id="save" type="submit" disabled={isWaiting} loading={isWaiting}>
        Save changes
      </Button>
    </form>
  )
}

/** The app's own words, some of them replaced again further in. */
function Words() {
  return (
    <CompositeProvider
      messages={{ increase: "Mais", decrease: "Menos", loading: "A carregar" }}
    >
      <Input label="Lugares" type="number" />
      <CompositeProvider messages={{ decrease: "Tirar" }}>
        <Input label="Malas" type="number" />
      </CompositeProvider>
      <Button loading>Guardar</Button>
    </CompositeProvider>
  )
}

// --- Drag -------------------------------------------------------------------

/** Up and down in a box of its own, from a place the app chose. */
function BoxedDrag({ disabled }: { disabled?: boolean }) {
  const box = React.useRef<HTMLDivElement>(null)
  return (
    <Stage>
      <div
        ref={box}
        id="box"
        style={{ position: "absolute", top: 40, height: 200, width: 200 }}
      >
        <Drag
          label="Note"
          axis="y"
          step={25}
          defaultValue={{ x: 0, y: 50 }}
          bounds={box}
          disabled={disabled}
          render={<section id="piece" />}
          draggingClassName="opacity-50"
          onValueChange={on("move")}
        >
          {note}
        </Drag>
      </div>
    </Stage>
  )
}

function ControlledDrag() {
  const [point, setPoint] = React.useState({ x: 0, y: 0 })
  useAct("setValue", (x) => setPoint({ x: Number(x), y: 0 }))
  return (
    <Stage>
      <Drag
        label="Note"
        value={point}
        onDrag={(next) => {
          record("drag", next)
          setPoint(next)
        }}
        onValueChange={(next) => {
          record("move", next)
          setPoint(next)
        }}
      >
        {note}
      </Drag>
    </Stage>
  )
}

function ObservedDrag() {
  return (
    <Stage>
      <Drag label="Note">
        {({ dragging }) => {
          record("render", dragging)
          return note
        }}
      </Drag>
    </Stage>
  )
}

function VanishingDrag() {
  const [isShown, setShown] = React.useState(true)
  useAct("remove", () => setShown(false))
  return (
    <Stage>
      {isShown && (
        <Drag label="Note" onValueChange={on("move")}>
          {note}
        </Drag>
      )}
      <Button onPress={on("press")}>Still here</Button>
    </Stage>
  )
}

function CardDrag() {
  return (
    <Stage>
      <Drag onValueChange={on("move")}>
        <Surface id="card" level={3} padding={3} onPress={on("press")}>
          Open me
        </Surface>
      </Drag>
    </Stage>
  )
}

function FormDrag() {
  return (
    <Stage>
      <Drag label="Form" onValueChange={on("move")}>
        <Surface level={3} padding={4} gap={2} style={{ width: 200 }}>
          <Text id="title">Move me</Text>
          <Button id="act" onPress={on("press")}>
            Act
          </Button>
          <Input label="Name" defaultValue="A long name" />
        </Surface>
      </Drag>
    </Stage>
  )
}

function HandleDrag() {
  return (
    <Stage>
      <Drag handle label="Window" onValueChange={on("move")}>
        {({ handleProps }) => (
          <Surface level={3} style={{ width: 200, height: 120 }}>
            <Surface {...handleProps} id="title">
              Title
            </Surface>
            <Text id="body">Body</Text>
          </Surface>
        )}
      </Drag>
    </Stage>
  )
}

// --- Drag to a Drop ---------------------------------------------------------

function Transfer({
  indicator = "target",
  nest,
}: {
  indicator?: "target" | "line"
  nest?: boolean
}) {
  const row = { width: 200, height: 40 }
  return (
    <div style={{ padding: 40 }}>
      <Surface direction="row" gap={4}>
        <Drag id="card" type="card" label="Card">
          {note}
        </Drag>
        <Drag id="photo" type="photo" label="Photo">
          {note}
        </Drag>
      </Surface>
      <Surface gap={2} style={{ marginTop: 40 }}>
        {["First", "Second"].map((name) => (
          <Drop
            key={name}
            accept="card"
            label={name}
            indicator={indicator}
            nest={nest}
            showRejected
            onDrop={(id, position, type) =>
              record("drop", name, id, position, type)
            }
            onReject={(id) => record("reject", name, id)}
            onDragEnter={(id) => record("enter", name, id)}
            onDragLeave={(id) => record("leave", name, id)}
          >
            <Surface id={name} level={2} style={row}>
              {name}
            </Surface>
          </Drop>
        ))}
      </Surface>
    </div>
  )
}

/** Targets side by side, which draw their own look. */
function TransferSideways() {
  return (
    <div style={{ padding: 40 }}>
      <Drag id="card" label="Card">
        {note}
      </Drag>
      <Surface direction="row" gap={4} style={{ marginTop: 40 }}>
        {["First", "Second"].map((name) => (
          <Drop
            key={name}
            axis="x"
            indicator="line"
            indicatorClassName="text-foreground"
            activeClassName="is-over"
            render={<section id={name} />}
            onDrop={(id, position) => record("drop", name, id, position)}
          >
            {({ available }) => (
              <Surface level={2} style={{ width: 120, height: 80 }}>
                {name}
                {available && <span>Here</span>}
              </Surface>
            )}
          </Drop>
        ))}
      </Surface>
    </div>
  )
}

/** Takes files from the device. With `held`, the scene keeps the list. */
function Files({
  held,
  multiple,
  disabled,
}: {
  held?: boolean
  multiple?: boolean
  disabled?: boolean
}) {
  const [files, setFiles] = React.useState<File[]>([])
  return (
    <Drop
      accept="image/*"
      maxSize={2000}
      maxFiles={3}
      multiple={multiple}
      disabled={disabled}
      value={held ? files : undefined}
      onClick={multiple ? undefined : () => record("click")}
      onFiles={(next) => {
        setFiles(next)
        record("files", ...next.map(({ name }) => name))
      }}
      onFileReject={(rejections) =>
        record(
          "reject",
          ...rejections.map(({ file, reason }) => file.name + " " + reason)
        )
      }
    >
      {({ active, files: current }) => (
        <>
          <p id="prompt">{active ? "Release" : "Choose"}</p>
          <p id="count">{current.length}</p>
          {held && files.length > 0 && (
            <button type="button" onClick={() => setFiles(files.slice(1))}>
              Remove
            </button>
          )}
        </>
      )}
    </Drop>
  )
}

/**
 * Cards that move between two lanes, inside boxes that clip and transform. In
 * live lanes they come and go, and there is a bin.
 */
function Lanes({ live }: { live?: boolean }) {
  const [lanes, setLanes] = React.useState<Record<string, string[]>>({
    left: ["a", "b"],
    right: ["c"],
  })
  useAct("setLanes", (next) => setLanes(next as typeof lanes))
  const renderCard = (id: string) => (
    <Drag key={id} id={id} label={id}>
      <Surface level={3} padding={3}>
        Card {id}
      </Surface>
    </Drag>
  )
  return (
    <div
      style={{
        display: "flex",
        gap: 20,
        margin: 40,
        transform: "translate(10px, 5px)",
        overflow: "hidden",
      }}
    >
      {Object.entries(lanes).map(([lane, ids]) => (
        <Drop
          key={lane}
          label={lane}
          onDrop={(id) => {
            record("drop", lane, id)
            setLanes((current) =>
              Object.fromEntries(
                Object.entries(current).map(([name, own]) => [
                  name,
                  name === lane
                    ? [...own.filter((other) => other !== id), id]
                    : own.filter((other) => other !== id),
                ])
              )
            )
          }}
        >
          <Surface
            id={"lane-" + lane}
            level={1}
            padding={2}
            gap={2}
            clip
            style={{ width: 160, height: 260 }}
          >
            {live ? (
              <Motion each enter="fade" exit="fade" className="gap-2">
                {ids.map(renderCard)}
              </Motion>
            ) : (
              ids.map(renderCard)
            )}
          </Surface>
        </Drop>
      ))}
      {live && (
        <Drop
          label="Bin"
          onDrop={(id) =>
            setLanes((current) =>
              Object.fromEntries(
                Object.entries(current).map(([name, own]) => [
                  name,
                  own.filter((other) => other !== id),
                ])
              )
            )
          }
        >
          <Surface id="lane-bin" level={2} style={{ width: 160, height: 100 }}>
            Bin
          </Surface>
        </Drop>
      )}
    </div>
  )
}

function FarTarget() {
  return (
    <div style={{ padding: 20 }}>
      <Drag id="card" label="Card">
        {note}
      </Drag>
      <Scroll
        id="scroller"
        aria-label="Targets"
        style={{ width: 240, height: 200, marginTop: 20 }}
      >
        {Array.from({ length: 30 }, (_, index) => (
          <Drop
            key={index}
            label={"Row " + index}
            onDrop={() => record("drop", index)}
          >
            <Surface style={{ height: 40 }}>Row {index}</Surface>
          </Drop>
        ))}
      </Scroll>
    </div>
  )
}

// --- Sort -------------------------------------------------------------------

type SortSceneProps = Omit<
  React.ComponentProps<typeof Sort>,
  "items" | "onMove" | "children"
> & {
  start?: string[]
  /** What the app makes of the new order. */
  decide?: (next: string[], current: string[]) => string[]
  /** Drawn in place of the plain row. */
  children?: React.ComponentProps<typeof Sort>["children"]
}

/** Dates the element, so one that mounted again shows. */
function markBirth(node: HTMLElement | null) {
  if (node) node.dataset.born ??= String(performance.now())
}

function Row({
  id,
  width = 200,
  height = 44,
}: {
  id: string
  width?: number
  height?: number
}) {
  return (
    <Surface ref={markBirth} level={2} padding={2} style={{ width, height }}>
      {id}
    </Surface>
  )
}

function SortScene({
  start = ["a", "b", "c", "d"],
  decide = (next) => next,
  children = (id) => <Row id={id} width={props.axis === "x" ? 90 : 200} />,
  ...props
}: SortSceneProps) {
  const [items, setItems] = React.useState(start)
  const [isOff, setOff] = React.useState(false)
  useAct("setItems", (next) => setItems(next as string[]))
  useAct("setOff", (next) => setOff(Boolean(next)))
  return (
    <div style={{ padding: 40 }}>
      <Sort
        items={items}
        onMove={(next, detail) => {
          record("move", next, detail)
          setItems(decide(next, items))
        }}
        disabled={isOff}
        {...props}
      >
        {children}
      </Sort>
    </div>
  )
}

/** Sixty rows in a scroller that shows six. */
function SortLongList() {
  const start = Array.from({ length: 60 }, (_, index) => "r" + index)
  return (
    <Scroll id="scroller" aria-label="Rows" style={{ width: 320, height: 300 }}>
      <SortScene start={start} />
    </Scroll>
  )
}

/** Lists that sort, whose rows are lists that sort. */
function SortLists() {
  return (
    <SortScene start={["x", "y"]} trigger="item">
      {(group) => (
        <Surface level={2} padding={4} style={{ width: 300 }}>
          Group {group}
          <SortScene start={[group + "1", group + "2", group + "3"]} />
        </Surface>
      )}
    </SortScene>
  )
}

function SortWithControls() {
  const [items, setItems] = React.useState(["a", "b", "c"])
  return (
    <div style={{ padding: 40 }}>
      <Sort
        items={items}
        trigger="item"
        handle="none"
        onMove={(next) => {
          record("move", next)
          setItems(next)
        }}
      >
        {(id) => (
          <Surface level={2} direction="row" padding={2} gap={2}>
            <Button onPress={() => record("press", id)}>{id}</Button>
            <Input label={"Name " + id} defaultValue={"text " + id} />
          </Surface>
        )}
      </Sort>
    </div>
  )
}

/** Two lists whose rows can cross over, and a bin that takes nothing. */
function SortLanes() {
  const [lanes, setLanes] = React.useState<Record<string, string[]>>({
    left: ["a", "b", "c"],
    right: ["d"],
  })
  function take(id: string, lane: string) {
    record("drop", lane, id)
    setLanes((current) =>
      Object.fromEntries(
        Object.entries(current).map(([name, own]) => [
          name,
          name === lane
            ? [...own.filter((other) => other !== id), id]
            : own.filter((other) => other !== id),
        ])
      )
    )
  }
  return (
    <div style={{ display: "flex", gap: 20, padding: 40 }}>
      {Object.entries(lanes).map(([lane, ids]) => (
        <Drop
          key={lane}
          label={lane}
          accept="row"
          onDrop={(id) => take(id, lane)}
        >
          <Surface
            id={"lane-" + lane}
            level={1}
            padding={2}
            style={{ width: 260, minHeight: 280 }}
          >
            <Sort
              items={ids}
              type="row"
              transfer
              getLabel={(id) => "Row " + id}
              onMove={(next) => {
                record("move", lane, next)
                setLanes((current) => ({ ...current, [lane]: next }))
              }}
            >
              {(id) => <Row id={id} width={180} />}
            </Sort>
          </Surface>
        </Drop>
      ))}
      <Drop accept="nothing" onDrop={on("bin")} onReject={on("reject")}>
        <Surface id="bin" level={1} style={{ width: 100, height: 280 }}>
          Bin
        </Surface>
      </Drop>
    </div>
  )
}

// --- Scroll, Resize, Swipe and Motion ---------------------------------------

function Rows({ count, id }: { count: number; id?: string }) {
  return (
    <Surface id={id}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} style={{ height: 30 }}>
          Line {index}
        </div>
      ))}
    </Surface>
  )
}

function GrowingScroll() {
  const [count, setCount] = React.useState(2)
  useAct("setCount", (next) => setCount(Number(next)))
  return (
    <Scroll
      id="scroller"
      aria-label="Lines"
      fade
      onEdgeChange={on("edges")}
      style={{ width: 200, height: 120 }}
    >
      <Rows count={count} />
    </Scroll>
  )
}

/** Stops for each child, for each child of one wrapper, and one of each inside. */
function Stops() {
  const tile = (id: string, className?: string) => (
    <div key={id} id={id} className={className} style={{ width: 80 }}>
      <span id={id + "-inside"}>{id}</span>
    </div>
  )
  const row = { display: "flex", width: 200 }
  return (
    <>
      <Scroll axis="x" snap="mandatory" style={row}>
        {tile("one")}
        {tile("two", "snap-center")}
      </Scroll>
      <Scroll axis="x" snap="proximity" style={{ width: 200 }}>
        <div id="wrapper" style={{ display: "flex" }}>
          {tile("three")}
          <Scroll id="inner" snap="mandatory">
            {tile("four")}
            {tile("five")}
          </Scroll>
        </div>
      </Scroll>
    </>
  )
}

function Strip({ tall, ...props }: { tall?: boolean } & StripProps) {
  return (
    <div style={{ height: tall ? 3000 : 200 }}>
      <Scroll
        id="strip"
        axis="x"
        aria-label="Photos"
        style={{ width: 300 }}
        {...props}
      >
        <Surface direction="row">
          {Array.from({ length: 10 }, (_, index) => (
            <div key={index} style={{ width: 200, height: 80, flex: "none" }}>
              {index}
            </div>
          ))}
        </Surface>
      </Scroll>
    </div>
  )
}
type StripProps = Omit<React.ComponentProps<typeof Scroll>, "children">

function Panel({
  controlled,
  ...props
}: {
  controlled?: boolean
  defaultValue?: number
  collapsedSize?: number
  snapPoints?: number[]
  snapDistance?: number
}) {
  const [width, setWidth] = React.useState(240)
  useAct("setWidth", (next) => setWidth(Number(next)))
  return (
    <div id="stage" style={{ width: 600, height: 300, margin: 40 }}>
      <Resize
        min={100}
        max={400}
        defaultValue={240}
        {...props}
        {...(controlled && { value: width, defaultValue: undefined })}
        onResize={on("resize")}
        onValueChange={(next) => {
          record("value", next)
          setWidth(next)
        }}
      >
        <Surface level={2} fill>
          Panel
        </Surface>
      </Resize>
    </div>
  )
}

function Widget() {
  return (
    <div id="stage" style={{ width: 600, height: 300, margin: 40 }}>
      <Resize
        axis="both"
        defaultValue={{ width: 240, height: 160 }}
        min={{ width: 100, height: 80 }}
        max={{ width: 400, height: 260 }}
        onValueChange={on("value")}
      >
        <Surface level={2} fill>
          Widget
        </Surface>
      </Resize>
    </div>
  )
}

/** Its grip is on the top edge, half outside, and it grows upwards. */
function Footer({ disabled }: { disabled?: boolean }) {
  return (
    <div style={{ height: 400, display: "grid", alignItems: "end" }}>
      <Resize
        axis="y"
        reverse
        straddle
        step={25}
        min={50}
        max={300}
        defaultValue={100}
        disabled={disabled}
        label="Console"
        onValueChange={on("value")}
      >
        <Surface level={2} fill>
          Footer
        </Surface>
      </Resize>
    </div>
  )
}

function Reel({ disabled }: { disabled?: boolean }) {
  return (
    <Swipe
      axis="y"
      threshold={90}
      disabled={disabled}
      follow={false}
      cursor="grab"
      render={<section id="reel" />}
      onSwipe={on("swipe")}
      onSwipeMove={(offset) => record("travel", Math.round(offset))}
      onSwipeCancel={on("cancel")}
    >
      {({ swiping }) => (
        <Surface level={2} style={{ width: 200, height: 300 }}>
          {swiping ? "Moving" : "Still"}
        </Surface>
      )}
    </Swipe>
  )
}

function Cards({ blocked }: { blocked?: boolean }) {
  return (
    <Swipe
      label="Cards"
      keyboard
      onSwipe={on("swipe")}
      onSwipeStart={on("start")}
      onSwipeCancel={on("cancel")}
      canSwipe={blocked ? () => false : undefined}
    >
      <Surface level={2} style={{ width: 300, height: 200 }}>
        <Button id="inside" onPress={on("press")}>
          Inside
        </Button>
        <a id="anchor" href="#there">
          Link
        </a>
      </Surface>
    </Swipe>
  )
}

/** Slides that a Motion swaps, or pages that take each other's place. */
function SwipedSlides({ paged }: { paged?: boolean }) {
  const [slide, setSlide] = React.useState(0)
  useAct("setKey", (next) => setSlide(Number(next)))
  const content = (
    <Surface level={2} style={{ width: 300, height: 100 }}>
      <Probe name={"slide " + slide} />
    </Surface>
  )
  return (
    <Swipe onSwipe={() => setSlide(slide + 1)}>
      {paged ? (
        <div key={slide}>{content}</div>
      ) : (
        <Motion swapKey={slide} enter="left" exit="left">
          {content}
        </Motion>
      )}
    </Swipe>
  )
}

/** A card people swipe away, with its Motion around the region or inside it. */
function SwipedNotice({ inside }: { inside?: boolean }) {
  const [visible, setVisible] = React.useState(true)
  useAct("setVisible", (next) => setVisible(Boolean(next)))
  const notice = (
    <Surface level={2} style={{ width: 300, height: 60 }}>
      <Probe name="content" />
    </Surface>
  )
  const dismiss = () => setVisible(false)
  return inside ? (
    <Swipe onSwipe={dismiss}>
      <Motion visible={visible} exit="fade">
        {notice}
      </Motion>
    </Swipe>
  ) : (
    <Motion visible={visible} exit="fade">
      <Swipe onSwipe={dismiss}>{notice}</Swipe>
    </Motion>
  )
}

function Presence(props: Partial<React.ComponentProps<typeof Motion>>) {
  const [visible, setVisible] = React.useState(true)
  const [key, setKey] = React.useState(0)
  useAct("setVisible", (next) => setVisible(Boolean(next)))
  useAct("setKey", (next) => setKey(Number(next)))
  return (
    <Motion
      visible={visible}
      {...props}
      swapKey={props.swapKey === undefined ? undefined : key}
    >
      <Probe name={props.swapKey === undefined ? "content" : "slide " + key} />
    </Motion>
  )
}

function LongDialog() {
  return (
    <Float relativeTo="viewport" placement="center" gap={16}>
      <Motion className="w-full max-w-md">
        <Surface
          role="dialog"
          aria-label="Terms"
          level={5}
          padding={4}
          gap={4}
          className="max-h-(--float-available-height)"
        >
          <Text as="h2">Terms</Text>
          <Scroll aria-label="All of them">
            <div style={{ height: 3000 }} />
          </Scroll>
          <Button>Agree</Button>
        </Surface>
      </Motion>
    </Float>
  )
}

/** Steps of a flow, each with its own size. */
function Steps({ sizes }: { sizes: readonly React.CSSProperties[] }) {
  const [step, setStep] = React.useState(0)
  useAct("setStep", (next) => setStep(Number(next)))
  return (
    <Surface align="start">
      <Motion swapKey={step} enter="fade" exit="fade" data-steps>
        <div data-step={step} style={sizes[step]}>
          step {step}
        </div>
      </Motion>
      <div data-below>below</div>
    </Surface>
  )
}

function FoldingRows() {
  const [gone, setGone] = React.useState<readonly number[]>([])
  useAct("setGone", (next) => setGone(next as readonly number[]))
  return (
    <Surface gap={4}>
      {[0, 1, 2].map((row) => (
        <Motion
          key={row}
          visible={!gone.includes(row)}
          enter="expand"
          exit="collapse"
          data-row={row}
        >
          <div style={{ height: 40 }}>row {row}</div>
        </Motion>
      ))}
    </Surface>
  )
}

/** Says when it mounts and goes, and keeps a mark only its element has. */
function Probe({ name }: { name: string }) {
  React.useEffect(() => {
    record("mount", name)
    return () => record("unmount", name)
  }, [name])
  return <div data-probe={name}>{name}</div>
}

function StaggeredList() {
  const [visible, setVisible] = React.useState(true)
  useAct("setVisible", (next) => setVisible(Boolean(next)))
  return (
    <Motion enter="slide" exit="fade" stagger={40} visible={visible}>
      {Array.from({ length: 20 }, (_, index) => (
        <Probe key={index} name={"row " + index} />
      ))}
    </Motion>
  )
}

/** A list the app adds to, drops from and moves, with something below it. */
function LiveList({
  start = ["a", "b", "c"],
  isSwiped = false,
  above,
  ...motion
}: Partial<React.ComponentProps<typeof Motion>> & {
  start?: readonly string[]
  isSwiped?: boolean
  above?: React.ReactNode
}) {
  const [ids, setIds] = React.useState(start)
  const [visible, setVisible] = React.useState(true)
  useAct("setIds", (next) => setIds(next as readonly string[]))
  useAct("setVisible", (next) => setVisible(Boolean(next)))
  return (
    <Surface style={{ width: 300 }}>
      {above}
      <Motion
        each
        enter="fade"
        exit="fade"
        className="gap-2"
        visible={visible}
        data-list
        {...motion}
      >
        {ids.map((id) => {
          const row = (
            <div key={id} data-id={id} style={{ height: 40 }}>
              <Probe name={id} />
            </div>
          )
          return isSwiped ? (
            <Swipe
              key={id}
              onSwipe={() =>
                setIds((now) => now.filter((other) => other !== id))
              }
            >
              {row}
            </Swipe>
          ) : (
            row
          )
        })}
      </Motion>
      <div data-below>below</div>
    </Surface>
  )
}

/** Hides a panel and drops what it shows in the same change. */
function ClearedPanel() {
  const [name, setName] = React.useState<string>()
  const [step, setStep] = React.useState(0)
  useAct("setName", (next) => {
    setName(next as string | undefined)
    setStep(next === undefined ? 0 : 1)
  })
  return (
    <>
      <Motion visible={Boolean(name)} exit="fade" className="cleared">
        {name && <Probe name={name} />}
      </Motion>
      <Motion
        visible={Boolean(name)}
        exit="fade"
        swapKey={step}
        className="reset"
      >
        {"step " + step}
      </Motion>
    </>
  )
}

/** Renders again before the first frame, as an app that measures does. */
function MeasuredList() {
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => setWidth(300), [])
  return (
    <Motion enter="fade" stagger={40} style={{ width }}>
      {["a", "b", "c"].map((id) => (
        <div key={id} data-id={id}>
          {id}
        </div>
      ))}
    </Motion>
  )
}

// --- Float ------------------------------------------------------------------

/** A layer that stays mounted and shows its card on demand. */
function PreviewFloat({ top }: { top: number }) {
  const anchor = React.useRef<HTMLButtonElement>(null)
  const [open, setOpen] = React.useState(false)
  useAct("setVisible", (next) => setOpen(Boolean(next)))
  return (
    <>
      <Button
        ref={anchor}
        id="anchor"
        style={{ position: "absolute", top, left: 300 }}
      >
        Anchor
      </Button>
      <Float relativeTo={anchor} placement="top" gap={8}>
        <Motion visible={open} enter="slide" exit="slide">
          <Surface id="layer" level={5} padding={3}>
            <Text>Layer</Text>
          </Surface>
        </Motion>
      </Float>
    </>
  )
}

function AnchoredFloat(
  props: Omit<
    Partial<React.ComponentProps<typeof Float>>,
    "relativeTo" | "children"
  > & { at?: React.CSSProperties; children?: React.ReactNode }
) {
  const { at, children, ...float } = props
  const anchor = React.useRef<HTMLButtonElement>(null)
  const [open, setOpen] = React.useState(false)
  return (
    <div style={{ height: 600 }}>
      <Button
        ref={anchor}
        id="anchor"
        style={{ position: "absolute", top: 200, left: 300, ...at }}
        onPress={() => setOpen(!open)}
      >
        Open
      </Button>
      <Button
        id="outside"
        style={{ position: "absolute", top: 500, left: 20 }}
        onPress={on("outside")}
      >
        Outside
      </Button>
      {open && (
        <Float
          relativeTo={anchor}
          gap={8}
          onDismiss={(reason) => {
            record("dismiss", reason)
            setOpen(false)
          }}
          {...float}
        >
          <Surface id="layer" level={5} padding={3} gap={2}>
            <Text>Layer</Text>
            {children ?? (
              <>
                <Button id="first">First</Button>
                <Button id="last">Last</Button>
              </>
            )}
          </Surface>
        </Float>
      )}
    </div>
  )
}

/** A drawer that stays mounted while it is closed, and parts that use Escape. */
function ClosedFloat() {
  const [open, setOpen] = React.useState(false)
  const [items, setItems] = React.useState(["a", "b"])
  return (
    <>
      <Button id="open" onPress={() => setOpen(true)}>
        Open
      </Button>
      <button
        type="button"
        id="own"
        onKeyDown={(event) => record("own", event.key)}
      >
        Own
      </button>
      <Sort items={items} onMove={setItems}>
        {(id) => <Surface style={{ height: 30 }}>{id}</Surface>}
      </Sort>
      <Float
        relativeTo="viewport"
        placement="right"
        trapFocus={open}
        onDismiss={(reason) => {
          record("dismiss", reason)
          setOpen(false)
        }}
      >
        <Fade visible={open} />
        <Motion visible={open} enter="slide" exit="slide">
          <Surface level={5} padding={3}>
            <details>
              <summary id="more">More</summary>
              Words
            </details>
            <div id="editor" contentEditable suppressContentEditableWarning>
              Notes
            </div>
          </Surface>
        </Motion>
      </Float>
      <Float relativeTo="viewport" placement="left" hidden onDismiss={on("no")}>
        <Surface>Hidden</Surface>
      </Float>
    </>
  )
}

/** A tip on something that scrolls out of its list. */
function ScrolledFloat() {
  const anchor = React.useRef<HTMLButtonElement>(null)
  return (
    <Scroll
      id="scroller"
      aria-label="Lines"
      style={{ width: 300, height: 200, margin: 100 }}
    >
      <Button ref={anchor} id="anchor">
        Anchor
      </Button>
      <Rows count={40} />
      <Float relativeTo={anchor} placement="right" gap={4}>
        <Surface id="layer" level={5} padding={2}>
          Tip
        </Surface>
      </Float>
    </Scroll>
  )
}

/** A layer opened from inside another, each closing on its own. */
function InnerFloat() {
  const anchor = React.useRef<HTMLButtonElement>(null)
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button ref={anchor} id="inner-anchor" onPress={() => setOpen(!open)}>
        More
      </Button>
      {open && (
        <Float
          relativeTo={anchor}
          onDismiss={(reason) => {
            record("dismiss inner", reason)
            setOpen(false)
          }}
        >
          <Surface id="inner-layer" level={6} padding={3}>
            <Button id="inner-button" onPress={on("inner press")}>
              Inner
            </Button>
          </Surface>
        </Float>
      )}
    </>
  )
}

function Dialog() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button id="open" onPress={() => setOpen(true)}>
        Open
      </Button>
      <Fade visible={open} className="fixed" onPress={() => setOpen(false)} />
      <Float
        relativeTo="viewport"
        placement="center"
        trapFocus={open}
        onDismiss={(reason) => {
          record("dismiss", reason)
          setOpen(false)
        }}
      >
        <Motion visible={open} enter="scale" exit="fade">
          <Surface
            role="dialog"
            aria-label="Rename"
            aria-modal
            level={5}
            padding={4}
            gap={2}
          >
            <Input label="Name" id="name" />
            <Input
              type="select"
              label="Kind"
              options={["Photo", "Video"]}
              onValueChange={on("kind")}
            />
            <Button id="close" onPress={() => setOpen(false)}>
              Close
            </Button>
          </Surface>
        </Motion>
      </Float>
    </>
  )
}

/** Everything that answers to Escape, a press or a drag, in the library's own overlays. */
function Parts() {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null)
  const [tip, setTip] = React.useState(false)
  const [name, setName] = React.useState("Untitled")
  return (
    <Surface id="parts" gap={3}>
      <Button id="tip" ref={setAnchor} onPress={() => setTip(!tip)}>
        Tip
      </Button>
      {tip && anchor && (
        <Float
          relativeTo={anchor}
          placement="right"
          onDismiss={(reason) => {
            record("float", reason)
            setTip(false)
          }}
        >
          <Surface level={3} padding={2} id="tip-content">
            <Input label="Inside" />
          </Surface>
        </Float>
      )}
      <ContextMenu actions={[{ label: "Copy", onPress: on("copy") }]}>
        <Surface itemId="card" level={2} padding={2} id="card">
          Card
        </Surface>
      </ContextMenu>
      <Text editable editLabel="Name" onCommit={setName}>
        {name}
      </Text>
      <SortScene start={["a", "b", "c"]} />
      <div style={{ height: 60 }}>
        <Drag label="Piece" onValueChange={on("moved")}>
          <Surface level={2} padding={2} id="piece">
            Piece
          </Surface>
        </Drag>
      </div>
      <Swipe onSwipe={on("swipe")} follow>
        <Surface level={2} padding={2} id="swipe">
          Swipe
        </Surface>
      </Swipe>
      <Input label="Notes" multiline />
    </Surface>
  )
}

function InDialog() {
  const [open, setOpen] = React.useState(true)
  return (
    <LibraryDialog
      open={open}
      onOpenChange={(next) => {
        record("dialog", next)
        setOpen(next)
      }}
    >
      <DialogContent>
        <DialogTitle>Settings</DialogTitle>
        <Parts />
      </DialogContent>
    </LibraryDialog>
  )
}

function InDrawer({ swipeDirection }: { swipeDirection?: "down" | "right" }) {
  const [open, setOpen] = React.useState(true)
  return (
    <Drawer
      open={open}
      swipeDirection={swipeDirection}
      onOpenChange={(next) => {
        record("drawer", next)
        setOpen(next)
      }}
    >
      <DrawerContent id="drawer">
        <DrawerTitle>Settings</DrawerTitle>
        <Parts />
      </DrawerContent>
    </Drawer>
  )
}

// --- Menus ------------------------------------------------------------------

function Menus({ disabled = false }: { disabled?: boolean }) {
  const [editing, setEditing] = React.useState<string>()
  const [isOff, setOff] = React.useState(disabled)
  useAct("setOff", (next) => setOff(Boolean(next)))
  const actions: MenuAction[] = [
    { label: "Rename", icon: Glyph, onPress: setEditing },
    { label: "Open", onPress: on("open"), shortcut: "⌘O" },
    { type: "separator" },
    { label: "Hidden", onPress: on("hidden"), hidden: true },
    {
      label: "Hidden too",
      hidden: true,
      actions: [{ label: "Out of reach", onPress: on("hidden") }],
    },
    {
      type: "group",
      hidden: (id) => id !== "none",
      actions: [{ label: "Out of sight", onPress: on("hidden") }],
    },
    { type: "separator" },
    {
      label: "Move to",
      actions: [
        { label: "Left", onPress: on("left") },
        { label: "Right", onPress: on("right") },
      ],
    },
    {
      type: "group",
      label: "State",
      actions: [
        { label: "Pinned", checked: (id) => id === "b", onPress: on("pin") },
        { label: "Locked", onPress: on("lock"), disabled: true },
      ],
    },
    { label: "Delete", destructive: true, onPress: on("delete") },
  ]
  return (
    <div style={{ padding: 40 }}>
      <ContextMenu
        actions={(id) => (id === "none" ? [] : actions)}
        disabled={isOff}
        onOpenChange={(isOpen, id) => record("menu", isOpen, id)}
      >
        <Surface direction="row" gap={2}>
          {["a", "b", "none"].map((id) => (
            <Surface key={id} itemId={id} tabIndex={0} level={2} padding={4}>
              <Text
                editable={editing === id}
                editing={editing === id}
                onEditingChange={(isEditing) =>
                  setEditing(isEditing ? id : undefined)
                }
                onCommit={(value) => record("commit", value)}
              >
                {"Item " + id}
              </Text>
            </Surface>
          ))}
          <Input label="Field" defaultValue="text" className="w-24" />
        </Surface>
      </ContextMenu>
      <Menu actions={actions} itemId="b" onOpenChange={on("dropdown")}>
        <Button id="more">More</Button>
      </Menu>
      <Menu actions={[{ label: "x", hidden: true, onPress: on("x") }]}>
        <Button id="empty">Empty</Button>
      </Menu>
    </div>
  )
}

function AlignedMenu() {
  return (
    <div style={{ padding: "40px 300px" }}>
      <Menu align="end" actions={[{ label: "Copy to…", onPress: on("copy") }]}>
        <Button id="more">M</Button>
      </Menu>
    </div>
  )
}

function NestedMenus() {
  return (
    <ContextMenu actions={[{ label: "Outer", onPress: on("outer") }]}>
      <Surface level={1} padding={10} itemId="page">
        Page
        <ContextMenu actions={[{ label: "Inner", onPress: on("inner") }]}>
          <Surface level={3} padding={6} itemId="card">
            Card
          </Surface>
        </ContextMenu>
      </Surface>
    </ContextMenu>
  )
}

function SortWithMenu() {
  const [items, setItems] = React.useState(["a", "b", "c"])
  return (
    <div style={{ padding: 40 }}>
      <ContextMenu
        actions={[{ label: "Close", onPress: on("close") }]}
        onOpenChange={(isOpen, id) => record("menu", isOpen, id)}
      >
        <Sort
          axis="x"
          trigger="item"
          handle="none"
          items={items}
          onMove={(next) => {
            record("move", next)
            setItems(next)
          }}
        >
          {(id) => (
            <Button itemId={id} onPress={() => record("press", id)}>
              Tab {id}
            </Button>
          )}
        </Sort>
      </ContextMenu>
    </div>
  )
}

// --- Text, Input and Image --------------------------------------------------

function Editable({
  multiline,
  refuse,
  commit,
}: {
  multiline?: boolean
  refuse?: boolean
  commit?: "slow" | "fails"
}) {
  const [text, setText] = React.useState("Hello")
  return (
    <Text
      editable
      multiline={multiline}
      validate={
        refuse ? (value) => (value ? undefined : "Write a name") : undefined
      }
      onEditingChange={on("editing")}
      onCancel={on("cancel")}
      onCommit={(value) => {
        record("commit", value)
        if (!commit) return setText(value)
        return new Promise<void>((resolve, reject) => {
          window.__act.settle = () => {
            if (commit === "fails") return reject(new Error("offline"))
            setText(value)
            resolve()
          }
        })
      }}
    >
      {text}
    </Text>
  )
}

function Form() {
  return (
    <form
      id="form"
      style={{ width: 320, padding: 20 }}
      onSubmit={(event) => {
        event.preventDefault()
        record("submit", [...new FormData(event.currentTarget)].map(String))
      }}
    >
      <Surface gap={3}>
        <Input label="Name" name="name" defaultValue="Ana" required />
        <Input
          label="Seats"
          name="seats"
          type="number"
          defaultValue="2"
          min={1}
          max={4}
          onValueChange={on("seats")}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          defaultValue="secret"
          description="Eight characters or more"
        />
        <Input label="Notes" name="notes" multiline defaultValue="One" />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          countryCodeName="country"
          countryCodes={[
            { label: "Portugal", code: "+351", mask: "### ### ###" },
            { label: "United States", code: "+1", mask: "(###) ###-####" },
          ]}
          onValueChange={on("phone")}
        />
        <Input
          type="select"
          label="Plan"
          name="plan"
          defaultValue="free"
          options={["free", "pro"]}
        />
        <Input
          type="radio"
          label="Billing"
          name="billing"
          defaultValue="monthly"
          options={["monthly", "yearly"]}
        />
        <Input type="checkbox" label="Terms" name="terms" value="yes" />
        <Input type="switch" label="News" name="news" value="on" />
        <Input label="Email" type="email" error="Not an address" />
        <Button type="submit">Send</Button>
        <Button type="reset" id="reset">
          Reset
        </Button>
      </Surface>
    </form>
  )
}

function EmptyText() {
  const [name, setName] = React.useState("")
  return (
    <>
      <Text
        id="name"
        editable
        placeholder="Name it"
        editLabel="Name"
        maxLength={3}
        onValueChange={on("value")}
        onCommit={(value) => {
          record("commit", value)
          setName(value)
        }}
      >
        {name}
      </Text>
      <Text editable defaultEditing editLabel="Title">
        Draft
      </Text>
      <Text as="label" htmlFor="target">
        Field
      </Text>
      <input id="target" />
    </>
  )
}

/** What the form leaves out: controlled choices, masks and addons. */
function Fields() {
  return (
    <Surface gap={3} style={{ width: 320, padding: 20 }}>
      <Input label="Card" type="tel" mask="#### ####" />
      <Input
        label="Search"
        shape="pill"
        size="lg"
        start={<Icon icon={Glyph} label="Looking glass" />}
        end={
          <button type="button" id="clear" onClick={() => record("clear")}>
            Clear
          </button>
        }
      />
      <Input label="Off" type="password" defaultValue="x" disabled />
      <p id="hint">From elsewhere</p>
      <Input label="Wrong" invalid description="Hint" aria-describedby="hint" />
      <Input
        type="switch"
        label="Alerts"
        hideLabel
        checked={false}
        onCheckedChange={on("alerts")}
      />
      <Input type="checkbox" label="Some" indeterminate />
      <Input
        type="radio"
        label="Size"
        orientation="horizontal"
        options={["S", { label: "M", value: "M", disabled: true }, "L"]}
        onValueChange={on("size")}
      />
      <Input
        type="select"
        label="Kind"
        size="sm"
        placeholder="Choose"
        options={["Photo", "Video"]}
      />
      <Input
        label="Phone"
        type="tel"
        countryCode="+1"
        countryCodeName="country"
        countryCodes={[
          { label: "Portugal", code: "+351", mask: "### ### ###" },
          { label: "United States", code: "+1", mask: "(###) ###-####" },
        ]}
        onCountryCodeChange={on("code")}
      />
      <Input label="Fixed" multiline resizable={false} />
      <Input label="Notes" multiline />
    </Surface>
  )
}

/** The words above, beside and under a control. */
function FieldWords() {
  return (
    <Surface className="grid w-80 grid-cols-2 gap-4" id="grid">
      <Input
        type="select"
        label="Plan"
        description="Change it at any time"
        options={["Free", "Pro"]}
        className="col-span-2"
      />
      <Input
        type="switch"
        label="Alerts"
        description={
          <>
            For mentions. <a href="#more">Read more</a>
          </>
        }
        className="col-span-2 w-full flex-row-reverse justify-between"
        onCheckedChange={on("alerts")}
      />
      <Input
        type="radio"
        label="Delivery"
        error="Choose one"
        options={["Daily", "Weekly"]}
      />
    </Surface>
  )
}

/** Corners of cards, rows and tracks inside other Surfaces. */
function Corners() {
  return (
    <Group selection="single" defaultValue="b">
      <Surface id="page" level={1} padding={6} gap={4}>
        <Surface id="alone" level={2} padding={4}>
          <Surface id="photo" level={3} padding={2}>
            Photo
          </Surface>
        </Surface>
        <Surface id="list" level={2} divide>
          {["a", "b", "c"].map((id) => (
            <Surface
              key={id}
              id={"row-" + id}
              itemId={id}
              padding={3}
              onPress={on("item")}
            >
              Row {id}
            </Surface>
          ))}
        </Surface>
        <Surface id="menu" level={2} padding={1}>
          <Surface id="item" padding={2} onPress={on("item")}>
            Item
          </Surface>
        </Surface>
        <Surface id="flush" level={2} clip>
          <Image id="cover" alt="" src={PIXEL} height={40} />
        </Surface>
        <Drop id="drop" onDrop={on("drop")}>
          <Surface id="lane" level={2} padding={2}>
            <Drag id="drag" label="Card">
              <Surface id="card" level={4} padding={3}>
                Card
              </Surface>
            </Drag>
          </Surface>
        </Drop>
        <Swipe id="swipe" keyboard onSwipe={on("swipe")}>
          <Surface id="slide" level={2} padding={3}>
            Slide
          </Surface>
        </Swipe>
        <Drag label="Tool" render={<Button id="tool" />}>
          Tool
        </Drag>
        <Button id="button">Button</Button>
      </Surface>
    </Group>
  )
}

const countries = [
  { label: "Portugal", code: "+351", mask: "### ### ###" },
  { id: "US", label: "United States", code: "+1", mask: "(###) ###-####" },
  { id: "CA", label: "Canada", code: "+1", mask: "(###) ###-####" },
  { label: "United Kingdom", code: "+44" },
]

/** Phone numbers typed, pasted, filled in and stored. */
function Phones() {
  const [stored, store] = React.useState("+447700900123")
  const [loaded, setLoaded] = React.useState<typeof countries>([])
  useAct("load", () => setLoaded(countries))
  const phone = { type: "tel", countryCodes: countries } as const
  return (
    <form className="flex flex-col gap-2">
      <Input
        {...phone}
        label="Phone"
        countryCodeName="country"
        onCountryCodeChange={on("country")}
        onValueChange={on("phone")}
      />
      {/* The app keeps the whole number and nothing else. */}
      <Input
        type="tel"
        countryCodes={countries}
        label="Stored"
        countryCodeName="stored-country"
        value={stored}
        onValueChange={(value, details) => {
          store(details.e164)
          record("stored", details)
        }}
      />
      <Input
        {...phone}
        label="Default"
        countryCodeName="default-country"
        defaultValue="+14155550123"
        defaultCountryCode="CA"
      />
      <Input
        {...phone}
        label="One country"
        countryCode="+351"
        onValueChange={on("one")}
      />
      <Input
        type="tel"
        label="Mask"
        mask="### ### ###"
        onValueChange={on("mask")}
      />
      <Input type="tel" label="Later" countryCodes={loaded} />
      <button type="reset">Reset</button>
    </form>
  )
}

/** Choices next to the form they belong to, and what they tell the app. */
function Choices() {
  const told = (name: string) => ({
    name,
    form: "elsewhere",
    onFocus: () => record("focus", name),
    onBlur: () => record("blur", name),
    onClick: () => record("click", name),
  })
  return (
    <Surface gap={3} style={{ width: 320, padding: 20 }}>
      <form id="elsewhere">
        <Input label="Note" name="note" />
      </form>
      <Input
        {...told("plan")}
        type="select"
        label="Plan"
        defaultValue="free"
        options={["free", "pro"]}
      />
      <Input
        {...told("billing")}
        type="radio"
        label="Billing"
        options={["monthly", "yearly"]}
      />
      <Input {...told("terms")} type="checkbox" label="Terms" defaultChecked />
      <Input {...told("news")} type="switch" label="News" />
      <Input type="text" label="Text" hidden description="Hint" />
      <Input type="select" label="Select" hidden options={["a"]} />
      <Input type="radio" label="Radio" hidden options={["b"]} />
      <Input type="checkbox" label="Checkbox" hidden error="Wrong" />
      <Input type="switch" label="Switch" hidden />
    </Surface>
  )
}

/** A photo's shape and crop, a tint over one, and a blur over another. */
function Pictures() {
  const photo = (
    <Image alt="" src={PIXEL} className="absolute inset-0 size-full" />
  )
  const box = { width: 200, height: 80 }
  return (
    <Surface gap={2}>
      <Image
        id="crop"
        alt="Crop"
        src={PIXEL}
        width={200}
        ratio={2}
        fit="contain"
        position="left top"
        shape="pill"
      />
      <Surface style={box}>
        {photo}
        <Fade color="red" strength={0.5} className="tint" />
      </Surface>
      <Surface style={box}>
        {photo}
        <Fade blur={8} className="glass" />
      </Surface>
    </Surface>
  )
}

/** Stripes that only a blur turns grey, in a rounded photo in a rounded card. */
function PrivatePhoto() {
  const stripes = "repeating-linear-gradient(90deg, #000 0 4px, #fff 4px 8px)"
  return (
    <Surface className="w-90 overflow-hidden [corner-shape:superellipse(1.5)]">
      <div className="isolate overflow-auto p-4">
        <Surface
          id="private"
          className="relative h-48 w-80 overflow-hidden [corner-shape:superellipse(1.5)]"
        >
          <div className="size-full" style={{ backgroundImage: stripes }} />
          <Fade blur={14} strength={0} />
        </Surface>
      </div>
    </Surface>
  )
}

function Photos() {
  const [src, setSrc] = React.useState(PIXEL)
  useAct("setSrc", (next) => setSrc(String(next)))
  return (
    <Surface direction="row" gap={2}>
      <Image
        id="photo"
        alt="Swatch"
        width={40}
        height={40}
        src={src}
        fallback="?"
        onError={on("error")}
        onLoad={on("load")}
      />
      <Image alt="Nobody" width={40} height={40} fallback="N" />
      <Image alt="" width={40} height={40} src="data:image/png;base64,AA==" />
    </Surface>
  )
}

/**
 * Photos twice as wide as they are high, and their fallbacks, in the frames apps
 * ask for, on a page 200 pixels wide. Each says the size it should have, the
 * last ones beside words that would like all of the row.
 */
function Frames() {
  const wide =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" />'
    )
  const frames: [string, Partial<React.ComponentProps<typeof Image>>][] = [
    ["40x40", { width: 40, height: 40 }],
    ["40x40", { width: "40", height: "40" }],
    ["40x40", { height: 40, ratio: 1 }],
    ["120x60", { width: 120, height: 120, ratio: 2 }],
    ["200x150", { width: 800, height: 600 }],
    ["200x150", { width: 800, height: 600, className: "w-full" }],
    ["32x32", { width: 800, height: 600, className: "size-8" }],
    ["120x120", { width: 120, height: 60, className: "aspect-square" }],
    ["200x50", { width: "100%", height: 50 }],
  ]
  return (
    <div style={{ width: 200 }}>
      {frames.map(([size, props], index) => (
        <React.Fragment key={index}>
          <Image alt="" src={wide} {...props} data-size={size} />
          <Image alt="" fallback="N" {...props} data-size={size} />
        </React.Fragment>
      ))}
      <Surface columns={8}>
        <Image alt="" src={wide} width={40} height={40} data-size="25x25" />
        <Image alt="" fallback="N" width={40} height={40} data-size="25x25" />
        <a href="#ana">
          <Image alt="" src={wide} width={40} height={40} data-size="25x25" />
        </a>
      </Surface>
      <Surface direction="row">
        <Image alt="" src={wide} width={40} height={40} data-size="40x40" />
        <Image alt="" fallback="N" width={40} height={40} data-size="40x40" />
        <Icon icon={Glyph} data-size="16x16" />
        <a href="#ana">
          <Image alt="" src={wide} width={40} height={40} data-size="40x40" />
        </a>
        <Motion enter="fade">
          <Image alt="" fallback="N" width={40} height={40} data-size="40x40" />
        </Motion>
        <Text>
          {LONG} {LONG}
        </Text>
      </Surface>
    </div>
  )
}

/** Rows short of width and panels short of height: something has to give way. */
function Tight() {
  const row = { direction: "row", align: "center", gap: 2 } as const
  const lines = Array.from({ length: 20 }, (_, index) => (
    <Text as="p" key={index}>
      Line {index}
    </Text>
  ))
  return (
    <div style={{ width: 280 }}>
      <Surface {...row} data-tight>
        <Image alt="" src={PIXEL} width={40} height={40} data-whole />
        <Text>{LONG}</Text>
        <Button size="icon" aria-label="More" data-whole>
          <Icon icon={Glyph} />
        </Button>
      </Surface>
      <Surface {...row} data-tight>
        <Icon icon={Glyph} data-whole />
        <Text truncate id="cut">
          {LONG} {LONG}
        </Text>
        <Button data-whole>Save it</Button>
      </Surface>
      <Surface {...row} data-tight>
        <Text>A label of its own</Text>
        <Input label="Field" id="narrow" />
        <Input type="switch" label="On" hideLabel data-whole />
      </Surface>
      <Surface {...row} data-tight>
        <Surface level={2} padding={2} data-whole>
          <Text>New</Text>
        </Surface>
        <Surface grow>
          <Text>
            {LONG} {LONG}
          </Text>
        </Surface>
      </Surface>
      <Surface style={{ height: 200 }} data-tight>
        <Text data-whole>Above</Text>
        <Scroll id="list">{lines}</Scroll>
        <Button data-whole>Below</Button>
      </Surface>
      <Surface style={{ height: 200 }} data-tight>
        <Text data-whole>Above</Text>
        <Surface grow>
          <Text data-whole>Above too</Text>
          <Scroll id="deep">{lines}</Scroll>
        </Surface>
        <Button data-whole>Below</Button>
      </Surface>
    </div>
  )
}

// --- Parts that meet each other, and an app that changes under them ---------

/** Items of their own inside a tab's panel. */
function PanelWithItems() {
  return (
    <Group selection="tabs" defaultValue="one" onValueChange={on("tab")}>
      <Surface role="tablist" aria-label="Views" direction="row">
        <Button itemId="one">One</Button>
        <Button itemId="two">Two</Button>
      </Surface>
      <Surface panelFor="one">
        <Surface itemId="card" onPress={on("press")} padding={2}>
          Card
        </Surface>
        <Button itemId="row" onPress={on("press")}>
          Row
        </Button>
      </Surface>
      <Surface panelFor="two">Panel two</Surface>
    </Group>
  )
}

/** Layers drawn elsewhere on the page, from inside parts that take a press. */
function LayersFromInside() {
  const layer = (from: string, placement: "top" | "right" | "bottom") => (
    <Float relativeTo="viewport" placement={placement}>
      <Surface id={"from-" + from} level={5} padding={6}>
        Words
      </Surface>
    </Float>
  )
  return (
    <div style={{ padding: 200 }}>
      <Drag label="Note" onValueChange={on("move")}>
        {note}
        {layer("drag", "top")}
      </Drag>
      <Drag id="card" label="Card">
        {note}
        <Float relativeTo="viewport" placement="left">
          <Surface id="from-card" level={5} padding={6}>
            Words
          </Surface>
        </Float>
      </Drag>
      <Swipe onSwipe={on("swipe")}>
        <Surface level={2} style={{ width: 200, height: 40 }}>
          Swipe
        </Surface>
        {layer("swipe", "right")}
      </Swipe>
      <Sort items={["a", "b"]} trigger="item" onMove={on("move")}>
        {(id) => (
          <>
            <Row id={id} />
            {id === "a" && layer("row", "bottom")}
          </>
        )}
      </Sort>
      <Input
        label="Search"
        end={
          <span>
            <Icon icon={Glyph} />
            <Float relativeTo="viewport" placement="center">
              <Surface id="from-field" level={5} padding={6}>
                Words
              </Surface>
            </Float>
          </span>
        }
      />
    </div>
  )
}

/** A panel that covers half of a target. The app's own code may be broken. */
function CoveredTarget({ isBroken }: { isBroken?: boolean }) {
  function fail() {
    if (isBroken) throw new Error("broken")
  }
  return (
    <div style={{ padding: 40 }}>
      <Drag id="card" label="Card">
        {note}
      </Drag>
      <Drop
        onDrop={on("drop")}
        onDragEnter={fail}
        onDragLeave={fail}
        className="mt-10 w-72"
      >
        <Surface id="lane" level={1} style={{ height: 200 }}>
          Lane
        </Surface>
      </Drop>
      <Surface
        id="palette"
        level={5}
        style={{ position: "absolute", top: 240, left: 60, height: 80 }}
      >
        Palette
      </Surface>
    </div>
  )
}

/** Targets that come and go while a card is picked up. */
function ChangingTargets() {
  const [names, setNames] = React.useState(["one", "two", "three"])
  const [isOff, setOff] = React.useState(false)
  useAct("setNames", (next) => setNames(next as string[]))
  useAct("setOff", (next) => setOff(Boolean(next)))
  const target = (name: string) => (
    <Drop key={name} label={name} onDrop={() => record("drop", name)}>
      <Surface id={name} level={1} style={{ height: 40 }}>
        {name}
      </Surface>
    </Drop>
  )
  return (
    <Surface gap={2} padding={10}>
      <Drag id="card" label="Card" disabled={isOff}>
        {note}
      </Drag>
      <div hidden>{target("hidden")}</div>
      {names.map(target)}
    </Surface>
  )
}

/** The order on screen is ahead of the one that is saved. */
function SortSavedLater({ fails }: { fails?: boolean }) {
  const [saved, setSaved] = React.useState(["a", "b", "c", "d"])
  const [items, setItems] = React.useOptimistic(saved)
  const [, startSave] = React.useTransition()
  return (
    <div style={{ padding: 40 }}>
      <Sort
        items={items}
        onMove={(next) =>
          startSave(async () => {
            setItems(next)
            await new Promise<void>((resolve) => {
              window.__act.save = () => resolve()
            })
            if (!fails) startSave(() => setSaved(next))
          })
        }
      >
        {(id) => <Row id={id} />}
      </Sort>
    </div>
  )
}

/** Names edited one at a time, whose saves take their time. */
function EditableNames() {
  const [editing, setEditing] = React.useState<string>()
  return (
    <Surface gap={4} padding={10}>
      {["First", "Second"].map((name) => (
        <Text
          key={name}
          id={name}
          editable
          editing={editing === name}
          onEditingChange={(isEditing) =>
            setEditing(isEditing ? name : undefined)
          }
          onCommit={() =>
            new Promise((resolve, reject) => {
              window.__act.save = resolve
              window.__act.fail = () => reject(new Error("offline"))
            })
          }
        >
          {name}
        </Text>
      ))}
    </Surface>
  )
}

/** A dialog with a tip that stays mounted while it is closed, as tips do. */
function DialogWithTip() {
  const anchor = React.useRef<HTMLButtonElement>(null)
  const [open, setOpen] = React.useState(false)
  const [tip, setTip] = React.useState(false)
  return (
    <>
      <Button id="open" onPress={() => setOpen(true)}>
        Open
      </Button>
      {open && (
        <Float
          relativeTo="viewport"
          placement="center"
          trapFocus
          onDismiss={() => {
            record("dismiss", "dialog")
            setOpen(false)
          }}
        >
          <Surface role="dialog" aria-label="Rename" level={5} padding={20}>
            <Button id="first" ref={anchor} onPress={() => setTip(!tip)}>
              First
            </Button>
            <Button id="last">Last</Button>
            {/* What a library keeps after a control of its own, for forms. */}
            <input tabIndex={-1} aria-hidden />
          </Surface>
          <Float
            relativeTo={anchor}
            onDismiss={() => {
              record("dismiss", "tip")
              setTip(false)
            }}
          >
            <Motion visible={tip} enter="fade" exit="fade">
              <Surface level={6} padding={2}>
                <Button id="one">One</Button>
                <Button id="two">Two</Button>
              </Surface>
            </Motion>
          </Float>
        </Float>
      )}
    </>
  )
}

/** Parts drawn in another window's page, as in a pop-out. */
function OtherWindow() {
  const [page, setPage] = React.useState<HTMLElement | null>(null)
  const attach = React.useCallback((frame: HTMLIFrameElement | null) => {
    const other = frame?.contentDocument
    if (!other) return
    for (const style of document.querySelectorAll("style"))
      other.head.append(style.cloneNode(true))
    other.documentElement.className = document.documentElement.className
    setPage(other.body)
  }, [])
  const [items, setItems] = React.useState(["a", "b", "c"])
  return (
    <>
      <iframe
        ref={attach}
        title="Pop-out"
        style={{ width: 900, height: 700 }}
      />
      {page &&
        createPortal(
          <ContextMenu actions={[{ label: "Copy", onPress: on("copy") }]}>
            <Surface gap={4} padding={4} style={{ width: 400 }}>
              <Drag label="Note" bounds="none" onValueChange={on("moved")}>
                {note}
              </Drag>
              <Drag id="card" label="Card">
                {note}
              </Drag>
              <Drop label="Lane" onDrop={on("drop")}>
                <Surface id="lane" itemId="lane" level={1} padding={6}>
                  Lane
                </Surface>
              </Drop>
              <Sort
                items={items}
                onMove={(next) => {
                  record("sorted", next)
                  setItems(next)
                }}
              >
                {(id) => <Row id={id} />}
              </Sort>
              <Resize min={100} max={300} onValueChange={on("value")}>
                <Surface level={2} style={{ height: 40 }}>
                  Panel
                </Surface>
              </Resize>
              <form>
                <Input label="Phone" type="tel" mask="### ###" />
                <Input type="switch" label="News" />
                <Button type="reset">Reset</Button>
              </form>
            </Surface>
          </ContextMenu>,
          page
        )}
    </>
  )
}

// --- Everything at once -----------------------------------------------------

/** One of each, for markup, hydration and accessibility checks. */
function Everything() {
  return (
    <main style={{ width: 720, padding: 20 }}>
      <Text variant="h1">Everything</Text>
      <Surface gap={4}>
        <Surface level={3} padding={4} gap={2} divide>
          <Text variant="h2">Card</Text>
          <Text tone="muted" lines={2}>
            A longer description that may need two lines to say what it has to.
          </Text>
          <Text truncate>One line only</Text>
        </Surface>
        <Surface level={3} padding={4} invert>
          <Text>Inverted</Text>
          <Button>Act</Button>
        </Surface>
        <Surface columns={3} gap={2}>
          <Icon icon={Glyph} label="Add" />
          <Icon icon={Glyph} size={32} />
          <Image alt="Swatch" src={PIXEL} width={40} height={40} />
        </Surface>
        <Tabs />
        <Toggles />
        <Surface direction="row" gap={2}>
          <Button href="#a">Link</Button>
          <Button loading>Busy</Button>
          <Button pressed>Pressed</Button>
        </Surface>
        <Text editable>Click to edit</Text>
        <Stage height={100}>
          <Drag label="Note">{note}</Drag>
        </Stage>
        <Drag id="card" label="Card">
          {note}
        </Drag>
        <Drop label="Bin" indicator="target" onDrop={on("drop")}>
          <Surface level={1} padding={3}>
            Bin
          </Surface>
        </Drop>
        <SortScene />
        <SortScene axis="grid" columns={2} start={["e", "f", "g"]} />
        <Scroll aria-label="Lines" fade style={{ height: 80 }}>
          <Rows count={10} />
        </Scroll>
        <div style={{ height: 100 }}>
          <Resize min={100} max={300} defaultValue={200} label="Sidebar">
            <Surface level={2} fill />
          </Resize>
        </div>
        <Swipe label="Cards" keyboard onSwipe={on("swipe")}>
          Swipe me
        </Swipe>
        <Surface style={{ height: 100 }}>
          <Image alt="" src={PIXEL} className="absolute inset-0 size-full" />
          <Fade from="bottom" />
          <Float placement="bottom" gap={8}>
            <Motion enter="slide">
              <Surface level={5} padding={2}>
                Docked
              </Surface>
            </Motion>
          </Float>
        </Surface>
        <ContextMenu actions={[{ label: "Copy", onPress: on("copy") }]}>
          <Surface level={1} padding={3} itemId="file">
            Right-click me
          </Surface>
        </ContextMenu>
        <Menu actions={[{ label: "Copy", onPress: on("copy") }]}>
          <Button>More</Button>
        </Menu>
        <Form />
      </Surface>
    </main>
  )
}

export const scenes: Record<string, () => React.ReactNode> = {
  everything: () => <Everything />,
  tabs: () => <Tabs />,
  "automatic tabs": () => <Tabs activation="automatic" />,
  "tabs, right to left": () => (
    <div dir="rtl">
      <Tabs />
    </div>
  ),
  "closing tabs": () => <ClosingTabs />,
  "closing controlled tabs": () => <ClosingTabs controlled />,
  toggles: () => <Toggles />,
  attributes: () => <Attributes />,
  "fields, attributes": () => <FieldAttributes />,
  "toggles, none on": () => <OpenToggles />,
  links: () => <Links />,
  layout: () => <Layout />,
  "words on a fill": () => (
    <div style={{ color: "rgb(255, 0, 0)" }}>
      <Surface id="plain">Around</Surface>
      <Surface id="painted" level={1}>
        Its own
      </Surface>
      <Surface id="chosen" level={1} className="text-white">
        Yours
      </Surface>
    </div>
  ),
  "text cut short": () => (
    <Surface direction="row" align="start" className="w-60">
      <Surface className="w-40 shrink-0">
        <Text id="truncate" truncate>
          {LONG}
        </Text>
        <Text id="one" lines={1}>
          {LONG}
        </Text>
        <Text id="two" lines={2}>
          {LONG}
        </Text>
        <Text id="title" variant="h4" truncate editable>
          {LONG}
        </Text>
        <Text id="body" lines={2} editable>
          {LONG}
        </Text>
      </Surface>
      <Text id="beside" truncate>
        {LONG}
      </Text>
    </Surface>
  ),
  "words without a space": () => (
    <Surface className="w-60">
      <Sort items={[WORD, "Short"]} onMove={on("move")}>
        {(id) => <Text>{id}</Text>}
      </Sort>
      <Input type="radio" label="Site" options={[WORD, "Short"]} />
      <Input type="switch" label={WORD} />
      <Input type="checkbox" label="Agree" description={WORD} error={WORD} />
      <Image src="data:," alt={`${LONG}. ${LONG}`} width={40} height={40} />
      <Button>{LONG}</Button>
      <Input
        type="select"
        label="Plan"
        options={[LONG, "Short"]}
        defaultValue={LONG}
      />
    </Surface>
  ),
  "a strip of tabs": () => (
    <Group selection="tabs" defaultValue="0">
      <Scroll id="strip" axis="x" className="w-60">
        <Surface role="tablist" aria-label="Views" direction="row">
          {["0", "1", "2", "3", "4", "5"].map((id) => (
            <Button key={id} itemId={id}>
              Section {id}
            </Button>
          ))}
          <Button itemId="narrow" className="shrink">
            {LONG}
          </Button>
        </Surface>
      </Scroll>
    </Group>
  ),
  "words in motion, right to left": () => (
    <div dir="rtl">
      <Motion effect="rise" by="word">
        <Text>Ready to publish</Text>
      </Motion>
    </div>
  ),
  "menus, long words": () => (
    <Surface gap={4}>
      <ContextMenu actions={longActions}>
        <Surface itemId="card" padding={4}>
          Card
        </Surface>
      </ContextMenu>
      <Menu actions={longActions}>
        <Button>More</Button>
      </Menu>
    </Surface>
  ),
  "tabs that unmount": () => <LightTabs />,
  words: () => <Words />,
  waiting: () => <Waiting />,

  drag: () => (
    <Stage>
      <Drag label="Note" onValueChange={on("move")} onDrag={on("drag")}>
        {note}
      </Drag>
    </Stage>
  ),
  "drag, controlled": () => <ControlledDrag />,
  "drag, observed": () => <ObservedDrag />,
  "drag on an axis and a grid": () => (
    <Stage>
      <Drag
        label="Note"
        axis="x"
        grid={50}
        bounds="none"
        onValueChange={on("move")}
      >
        {note}
      </Drag>
    </Stage>
  ),
  "drag, scaled": () => (
    <Stage style={{ transform: "scale(0.5)", transformOrigin: "0 0" }}>
      <Drag label="Note" onValueChange={on("move")}>
        {note}
      </Drag>
    </Stage>
  ),
  "drag, zoomed": () => (
    <Stage style={{ zoom: 1.5 }}>
      <Drag label="Note" onValueChange={on("move")}>
        {note}
      </Drag>
    </Stage>
  ),
  "drag, scrolled": () => (
    <div id="scroller" style={{ height: 300, overflow: "auto" }}>
      <Stage height={1200}>
        <Drag label="Note" onValueChange={on("move")}>
          {note}
        </Drag>
      </Stage>
    </div>
  ),
  "drag, removed": () => <VanishingDrag />,
  "drag in a box": () => <BoxedDrag />,
  "drag, off": () => <BoxedDrag disabled />,
  "drag a card": () => <CardDrag />,
  "drag a form": () => <FormDrag />,
  "drag by a handle": () => <HandleDrag />,

  transfer: () => <Transfer />,
  "transfer to a line": () => <Transfer indicator="line" />,
  "transfer to a tree": () => <Transfer indicator="line" nest />,
  "transfer sideways": () => <TransferSideways />,
  lanes: () => <Lanes />,
  "live lanes": () => <Lanes live />,
  "far target": () => <FarTarget />,
  files: () => (
    // Tab stops at the list around it too.
    <Scroll id="scroller" tabIndex={0} aria-label="Album">
      <Files />
    </Scroll>
  ),
  "several files": () => <Files held multiple />,
  "files, off": () => <Files disabled />,

  sort: () => <SortScene />,
  "sort sideways": () => <SortScene axis="x" />,
  "sort sideways, right to left": () => (
    <div dir="rtl">
      <SortScene axis="x" />
    </div>
  ),
  "sort a grid": () => (
    <SortScene
      axis="grid"
      columns={3}
      start={["a", "b", "c", "d", "e"]}
      className="w-fit"
    />
  ),
  "sort around a pin": () => <SortScene fixed={["b"]} />,
  "sort, off": () => <SortScene disabled />,
  "sort, refused": () => <SortScene decide={(_, current) => current} />,
  "sort, reversed": () => <SortScene decide={(next) => [...next].reverse()} />,
  "sort whole rows": () => <SortWithControls />,
  "sort rows of all sizes": () => (
    <SortScene>
      {(id) => (
        <Row id={id} height={{ a: 30, b: 160, c: 24, d: 60 }[id] ?? 40} />
      )}
    </SortScene>
  ),
  "sort within bounds": () => <SortScene bounds="parent" lockAxis={false} />,
  "sort a scaled list": () => (
    <div style={{ transform: "scale(0.5)", transformOrigin: "0 0" }}>
      <SortScene />
    </div>
  ),
  "sort by your own grip": () => (
    <SortScene
      handle="custom"
      renderHandle={({ index }) => <b>{index + 1}</b>}
      handleClassName="own-grip"
    >
      {(id, { handle }) => (
        <Surface level={2} direction="row" padding={2}>
          {handle}
          <Row id={id} width={120} />
        </Surface>
      )}
    </SortScene>
  ),
  "sort with a grip inside": () => (
    <SortScene handle="inside">
      {(id) => (
        <Surface level={2} padding={4}>
          {id}
        </Surface>
      )}
    </SortScene>
  ),
  "sort chips that wrap": () => (
    // Sizes a chip can't settle in by its middle alone: each place it takes
    // wraps the others so that the next one looks better.
    <div style={{ width: 259 + 80 }}>
      <SortScene
        axis="grid"
        trigger="item"
        handle="none"
        className="flex flex-wrap gap-2"
        start={"abcdefgh".split("")}
      >
        {(id) => (
          <Row
            id={id}
            width={
              [168, 121, 157, 92, 39, 77, 179, 143]["abcdefgh".indexOf(id)]
            }
            height={32}
          />
        )}
      </SortScene>
    </div>
  ),
  "sort a long list": () => <SortLongList />,
  "sort lists": () => <SortLists />,
  "sort between lanes": () => <SortLanes />,

  "growing scroll": () => <GrowingScroll />,
  strip: () => <Strip />,
  "strip on a tall page": () => <Strip tall />,
  "strip that snaps": () => <Strip snap="mandatory" wheel />,
  "strip that snaps, right to left": () => (
    <div dir="rtl">
      <Strip snap="mandatory" wheel />
    </div>
  ),
  "strip that snaps, padded": () => (
    <Strip snap="mandatory" wheel className="scroll-px-10" />
  ),
  "strip that settles nearby": () => <Strip snap="proximity" wheel />,
  "snap stops": () => <Stops />,
  "strip, right to left": () => (
    <div dir="rtl">
      <Strip />
    </div>
  ),

  resize: () => <Panel />,
  "resize, controlled": () => <Panel controlled />,
  "resize to stops": () => (
    <Panel defaultValue={200} snapPoints={[150, 200, 300]} snapDistance={20} />
  ),
  "resize to nothing": () => <Panel collapsedSize={40} />,
  "resize both": () => <Widget />,
  "resize upwards": () => <Footer />,
  "resize, off": () => <Footer disabled />,
  "resize, right to left": () => (
    <div dir="rtl">
      <Panel />
    </div>
  ),
  "resize, no room": () => (
    <div id="narrow" style={{ width: 200, overflow: "hidden" }}>
      <Resize
        min={100}
        max={400}
        defaultValue={360}
        onValueChange={on("value")}
      >
        <Surface level={2} style={{ height: 100 }}>
          Panel
        </Surface>
      </Resize>
    </div>
  ),

  swipe: () => <Cards />,
  "swipe, blocked": () => <Cards blocked />,
  "swipe down": () => <Reel />,
  "swipe, off": () => <Reel disabled />,
  "swipe, observed": () => (
    <Swipe onSwipe={on("swipe")}>
      {({ offset }) => (
        <Surface level={2} style={{ width: 300, height: 100 }}>
          <output>{Math.round(offset)}</output>
        </Surface>
      )}
    </Swipe>
  ),
  "swiped slides": () => <SwipedSlides />,
  "swiped pages": () => <SwipedSlides paged />,
  "swiped notice": () => <SwipedNotice />,
  "swiped notice, inside": () => <SwipedNotice inside />,

  presence: () => <Presence enter="slide" exit="slide" />,
  "presence, instant": () => (
    <Presence enter="slide" exit="slide" speed="instant" />
  ),
  collapse: () => <Presence enter="expand" exit="collapse" />,
  "folding rows": () => <FoldingRows />,
  "float, a long dialog": () => <LongDialog />,
  steps: () => (
    <Steps
      sizes={[
        { width: 200, height: 40 },
        { width: 200, height: 120 },
        { width: 100, height: 40 },
      ]}
    />
  ),
  "steps, taller than the window": () => (
    <Steps
      sizes={[
        { width: 200, height: 2000 },
        { width: 200, height: 40 },
      ]}
    />
  ),
  swap: () => <Presence enter="left" exit="left" swapKey={0} />,
  stagger: () => <StaggeredList />,
  "live list": () => <LiveList />,
  "live list that opens": () => <LiveList enter="expand" exit="collapse" />,
  "live list, revealed": () => <LiveList stagger={40} />,
  "live list, no exit": () => <LiveList exit={undefined} />,
  "live list, swiped": () => <LiveList isSwiped exit="collapse" />,
  "live grid": () => (
    <LiveList start={["a", "b", "c", "d", "e"]} className="grid-cols-2 gap-2" />
  ),
  "live list, scrolled": () => (
    <Scroll data-scroller style={{ height: 200 }}>
      <LiveList start={["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]} />
    </Scroll>
  ),
  "cleared as it hides": () => <ClearedPanel />,
  "list measured first": () => <MeasuredList />,
  "slow entry": () => (
    <Motion enter="fade" speed="smooth" delay={200} className="entry">
      Late
    </Motion>
  ),

  float: () => <AnchoredFloat />,
  "float at the edge": () => (
    <AnchoredFloat placement="right" at={{ left: "auto", right: 10 }} />
  ),
  "float with a preview": () => <PreviewFloat top={300} />,
  "float with a preview, no room above": () => <PreviewFloat top={10} />,
  "float, trapped": () => <AnchoredFloat trapFocus />,
  "float, closed": () => <ClosedFloat />,
  "float with a tip": () => (
    <AnchoredFloat
      arrow
      matchWidth
      align="start"
      layer={70}
      at={{ width: 240 }}
    >
      <Text>As wide</Text>
    </AnchoredFloat>
  ),
  "float, scrolled": () => <ScrolledFloat />,
  "float in a float": () => (
    <AnchoredFloat>
      <InnerFloat />
    </AnchoredFloat>
  ),
  dialog: () => <Dialog />,
  "in the library's dialog": () => <InDialog />,
  "in a drawer": () => <InDrawer />,
  "in a drawer from the side": () => <InDrawer swipeDirection="right" />,

  menus: () => <Menus />,
  "menus, off": () => <Menus disabled />,
  "nested menus": () => <NestedMenus />,
  "menu, aligned": () => <AlignedMenu />,
  "sort with a menu": () => <SortWithMenu />,

  editable: () => <Editable />,
  "editable, lines": () => <Editable multiline />,
  "editable, checked": () => <Editable refuse />,
  "editable, slow": () => <Editable commit="slow" />,
  "editable, failing": () => <Editable commit="fails" />,
  "editable, empty": () => <EmptyText />,
  "editable, centred": () => (
    <Text as="p" align="center" editable multiline style={{ width: 120 }}>
      A name on several lines
    </Text>
  ),
  form: () => <Form />,
  fields: () => <Fields />,
  "fields, their words": () => <FieldWords />,
  "fields, their rows": () => (
    <Surface gap={2} className="w-80">
      <Input label="Line" />
      <Input type="textarea" rows={1} label="One row" />
      <Input type="textarea" rows={3} label="Three rows" />
      <Input type="textarea" rows={1} label="Limited" className="max-h-32" />
    </Surface>
  ),
  corners: () => <Corners />,
  photos: () => <Photos />,
  phones: () => <Phones />,
  choices: () => <Choices />,
  pictures: () => <Pictures />,
  "private photo": () => <PrivatePhoto />,
  frames: () => <Frames />,
  tight: () => <Tight />,
  "tabs with items in a panel": () => <PanelWithItems />,
  "layers from inside": () => <LayersFromInside />,
  "covered target": () => <CoveredTarget />,
  "covered target, broken": () => <CoveredTarget isBroken />,
  "changing targets": () => <ChangingTargets />,
  "sort, saved later": () => <SortSavedLater />,
  "sort, not saved": () => <SortSavedLater fails />,
  "sort chips from the keyboard": () => (
    // Two lines of three, in any order the arrows make.
    <div style={{ width: 460 }}>
      <SortScene
        axis="grid"
        className="flex flex-wrap"
        start={["a", "b", "c", "d", "e", "f"]}
      >
        {(id) => (
          <Row
            id={id}
            width={{ a: 60, b: 160, d: 160, e: 60 }[id] ?? 50}
            height={32}
          />
        )}
      </SortScene>
    </div>
  ),
  "editable names": () => <EditableNames />,
  "dialog with a tip": () => <DialogWithTip />,
  "another window": () => <OtherWindow />,
  "drag in a list that scrolls": () => (
    <div id="scroller" style={{ height: 300, overflow: "auto" }}>
      <Drag label="Note" bounds="none" onValueChange={on("move")}>
        {note}
      </Drag>
      <div style={{ height: 1200 }} />
    </div>
  ),
  "drag in a part that sticks": () => (
    <div id="scroller" style={{ height: 300, overflow: "auto" }}>
      <div style={{ position: "sticky", top: 0, height: 200 }}>
        <Drag label="Note" bounds="none" onValueChange={on("move")}>
          {note}
        </Drag>
      </div>
      <div style={{ height: 1200 }} />
    </div>
  ),
  "resize, controlled to nothing": () => (
    <Panel controlled collapsedSize={40} />
  ),
  "resize, scaled": () => (
    <div style={{ transform: "scale(0.6)", transformOrigin: "0 0" }}>
      <Panel />
    </div>
  ),
}
