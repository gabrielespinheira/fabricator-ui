import * as React from "react"

import {
  Button,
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
  Motion,
  Resize,
  Scroll,
  Sort,
  Surface,
  Swipe,
  Text,
} from "@/registry/bases/__base__/lib/composite"
import { Button as Control } from "@/registry/bases/__base__/ui/button"
import { Input as Field } from "@/registry/bases/__base__/ui/input"

import { Counted, mountFixture } from "./mount"

const pixel = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
const HUNDRED = Array.from({ length: 100 }, (_, index) => String(index))
const each = (render: (id: string) => React.ReactNode) =>
  function Scene() {
    return (
      <div>
        {HUNDRED.map((id) => (
          <React.Fragment key={id}>{render(id)}</React.Fragment>
        ))}
      </div>
    )
  }
function Glyph(props: React.ComponentPropsWithoutRef<"svg">) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path d="M4 4h16" />
    </svg>
  )
}

const actions = [
  { label: "Copy", onPress() {} },
  { label: "Rename", onPress() {} },
  { label: "Delete", onPress() {}, variant: "destructive" as const },
]

// The scenes below keep their content outside the component, the way a parent
// that doesn't render again keeps its children: only a Primitive's or Trait's
// own state and contexts can reach it, and <Counted> says when one does.
const content = (
  <Counted>
    <Surface
      id="piece"
      padding={3}
      level={3}
      style={{ width: 160, height: 90 }}
    >
      <Text>Quarterly plan</Text>
    </Surface>
  </Counted>
)
const choices = HUNDRED.map((id) => (
  <Counted key={id}>
    <Surface itemId={id} padding={2} onPress={() => {}} id={"choice-" + id}>
      <Text>Plan {id}</Text>
    </Surface>
  </Counted>
))
const toggles = HUNDRED.map((id) => (
  <Counted key={id}>
    <Button itemId={id} size="sm" variant="ghost" id={"toggle-" + id}>
      {id}
    </Button>
  </Counted>
))
const targets = HUNDRED.map((id) => (
  <Counted key={id}>
    <Drop
      accept="card"
      onDrop={() => {
        window.__perf.dropped = id
      }}
    >
      <Counted>
        <Surface id={"target-" + id} style={{ width: 50, height: 30 }} />
      </Counted>
    </Drop>
  </Counted>
))
const menus = HUNDRED.map((id) => (
  <Counted key={id}>
    <ContextMenu actions={actions}>
      <Surface itemId={id} padding={2} id={"menu-" + id}>
        <Text>File {id}</Text>
      </Surface>
    </ContextMenu>
  </Counted>
))
const fields = HUNDRED.map((id) => (
  <Counted key={id}>
    <Input label={"Field " + id} id={"field-" + id} />
  </Counted>
))
const prose = (
  <Counted>
    <div>
      {Array.from({ length: 1500 }, (_, index) => (
        <p key={index}>
          Line <b>{index}</b> of a long page
        </p>
      ))}
    </div>
  </Counted>
)

function Column({ count }: { count: number }) {
  const [order, setOrder] = React.useState(() =>
    Array.from({ length: count }, (_, index) => String(index))
  )
  return (
    <Sort items={order} onMove={setOrder}>
      {(id) => (
        <Counted>
          <Surface
            id={"row-" + id}
            padding={2}
            level={3}
            style={{ width: 200 }}
          >
            <Text>Task {id}</Text>
          </Surface>
        </Counted>
      )}
    </Sort>
  )
}

const rows = new Map(
  HUNDRED.map((id) => [
    id,
    <Counted key={id}>
      <Card />
    </Counted>,
  ])
)
/** A list the app drops from, with rows that have no reason to render. */
function LiveList() {
  const [ids, setIds] = React.useState(HUNDRED)
  React.useEffect(() => {
    window.__perf.setIds = setIds
  })
  return (
    <Motion each enter="fade" exit="fade" className="gap-2">
      {ids.map((id) => rows.get(id))}
    </Motion>
  )
}

function Card() {
  return (
    <Surface level={3} padding={4} gap={2}>
      <Text>Quarterly plan</Text>
      <Text tone="muted">Due Friday</Text>
      <Button>Open</Button>
    </Surface>
  )
}

/** What a board draws for every task: a card to drag, press and right-click. */
function BoardCard({ id }: { id: string }) {
  return (
    <ContextMenu actions={actions}>
      <Drag id={id} type="card" label={"Task " + id}>
        <Drop accept="card" indicator="line" onDrop={() => {}}>
          <Surface itemId={id} level={3} padding={3} gap={1}>
            <Surface direction="row" align="center" gap={2}>
              <Icon icon={Glyph} />
              <Text weight="medium">Quarterly plan</Text>
            </Surface>
            <Text tone="muted">Due Friday</Text>
          </Surface>
        </Drop>
      </Drag>
    </ContextMenu>
  )
}

/** A page that renders again with the same content, as a clock or a query does. */
function Rerender() {
  const [, render] = React.useReducer((count: number) => count + 1, 0)
  React.useEffect(() => {
    window.__perf.rerender = render
  })
  return (
    <div>
      {HUNDRED.map((id) => (
        <Card key={id} />
      ))}
    </div>
  )
}

mountFixture({
  warm: each(() => <Card />),
  "raw div": each(() => <div className="flex flex-col p-4" />),
  Surface: each(() => <Surface padding={4} level={3} />),
  "raw span": each(() => <span>x</span>),
  Text: each(() => <Text>x</Text>),
  "Text editable": each(() => (
    <Text editable onCommit={() => {}}>
      x
    </Text>
  )),
  "ui button": each(() => <Control>x</Control>),
  Button: each(() => <Button>x</Button>),
  Icon: each(() => <Icon icon={Glyph} />),
  Image: each(() => <Image src={pixel} alt="" width={20} height={20} />),
  "ui input": each(() => <Field />),
  Input: each((id) => <Input label={id} />),
  Card: each(() => <Card />),
  Motion: each(() => <Motion enter="fade">x</Motion>),
  Float: each(() => (
    <Surface>
      <Float placement="top">x</Float>
    </Surface>
  )),
  Fade: each(() => <Fade from="bottom" />),
  Scroll: each(() => (
    <Scroll fade className="h-10">
      <div style={{ height: 100 }}>x</div>
    </Scroll>
  )),
  Drag: each(() => <Drag label="Piece">x</Drag>),
  Drop: each(() => <Drop onDrop={() => {}}>x</Drop>),
  Swipe: each(() => <Swipe onSwipe={() => {}}>x</Swipe>),
  Resize: each(() => (
    <Resize min={40} max={80}>
      x
    </Resize>
  )),
  ContextMenu: each(() => <ContextMenu actions={actions}>x</ContextMenu>),
  Menu: each(() => (
    <Menu actions={actions}>
      <Button>x</Button>
    </Menu>
  )),
  "board card": each((id) => <BoardCard id={id} />),
  Sort: () => <Column count={100} />,
  "live list": () => <LiveList />,
  rerender: Rerender,
  "choices in a Group": () => (
    <Group selection="single" defaultValue="0">
      <div className="grid grid-cols-10">{choices}</div>
    </Group>
  ),
  "buttons in a Group": () => (
    <Group selection="multiple" defaultValue={["0"]}>
      <div className="grid grid-cols-10">{toggles}</div>
    </Group>
  ),
  fields: () => <div className="grid grid-cols-10">{fields}</div>,
  menus: () => <div className="grid grid-cols-10">{menus}</div>,
  drag: () => (
    <div style={{ width: 900, height: 600 }}>
      <Drag label="Card">{content}</Drag>
    </div>
  ),
  "drag to a target": () => (
    <div style={{ width: 900 }}>
      <Drag id="card" label="Card">
        {content}
      </Drag>
      <div className="grid grid-cols-10">{targets}</div>
    </div>
  ),
  resize: () => (
    <div style={{ height: 300 }}>
      <Resize defaultValue={300} min={100} max={800} label="Panel">
        {content}
      </Resize>
    </div>
  ),
  swipe: () => (
    <div style={{ width: 400 }}>
      <Swipe follow onSwipe={() => {}}>
        {content}
      </Swipe>
    </div>
  ),
  scroll: () => (
    <Scroll fade id="viewport" style={{ height: 400 }}>
      {prose}
    </Scroll>
  ),
})
