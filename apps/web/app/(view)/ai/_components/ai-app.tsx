"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  BanknoteIcon,
  BedDoubleIcon,
  BookOpenIcon,
  ClipboardListIcon,
  CloudSunIcon,
  HotelIcon,
  MapIcon,
  PlaneIcon,
  Code2Icon,
  FootprintsIcon,
  ListTreeIcon,
  MousePointerClickIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SquarePenIcon,
  TrainIcon,
  UtensilsIcon,
  WrenchIcon,
} from "@fabricator-ui/icons"

import { AppNav, type AppNavGroup } from "@/styles/base-fabricator/ui/app-nav"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelHeader,
  AppShellPanelTabs,
  AppShellPanelTrigger,
  AppShellPanelView,
  useShellPanel,
  useShellShortcut,
} from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/styles/base-fabricator/ui/sidebar"

import {
  ANATOMY_SELECTOR,
  findAnatomyElement,
  getAnatomyPart,
  getLessonScenario,
  SCENARIOS,
  type ScenarioGroup,
  type ScenarioId,
} from "../_lib/anatomy"
import type { LessonFile } from "../_lib/lesson-code"
import { LESSONS, type LessonId } from "../_lib/lessons"
import { AiChat, type AppOptions } from "./ai-chat"
import {
  CodeView,
  flattenAnatomy,
  getLesson,
  InspectOverlay,
  PropsView,
  StructureView,
  useAnatomy,
  type OverlayItem,
} from "./inspector"

const SCENARIO_ICONS: Record<ScenarioId, React.ReactElement> = {
  new: <SquarePenIcon />,
  quick: <BanknoteIcon />,
  stay: <BedDoubleIcon />,
  guide: <BookOpenIcon />,
  review: <ClipboardListIcon />,
  trip: <MapIcon />,
  "day-trip": <TrainIcon />,
  museum: <WrenchIcon />,
  dinner: <UtensilsIcon />,
  flight: <PlaneIcon />,
  walk: <FootprintsIcon />,
  hotels: <HotelIcon />,
  weather: <CloudSunIcon />,
}

const SCENARIO_GROUPS: readonly ScenarioGroup[] = [
  "Conversations",
  "Agent work",
  "Your UI",
]

const DEFAULT_OPTIONS = Object.fromEntries(
  LESSONS.map((lesson) => [lesson.id, { ...lesson.defaults }])
) as AppOptions

// Options that change what a chat's run streams, so they play it again.
const RUN_LESSONS = new Set<LessonId>(["reply", "work", "request", "component"])

const PANEL = "inspector"

/** A part's place among its kind, so a selection survives a re-render. */
function getElementKey(element: Element, root: Element, skip: Element | null) {
  const slot = element.getAttribute("data-slot")
  const same = [...root.querySelectorAll(`[data-slot="${slot}"]`)].filter(
    (entry) => !(skip && skip !== entry && skip.contains(entry))
  )
  return `${slot}:${same.indexOf(element)}`
}

function Workspace({ root }: { root: HTMLDivElement }) {
  const [scenario, setScenario] = React.useState<ScenarioId>("museum")
  const [options, setOptions] = React.useState(DEFAULT_OPTIONS)
  const [runKey, setRunKey] = React.useState(0)
  const [isInspecting, setInspecting] = React.useState(false)
  const [hovered, setHovered] = React.useState<Element | null>(null)
  const [preview, setPreview] = React.useState<Element | null>(null)
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null)
  const [skip, setSkip] = React.useState<Element | null>(null)
  const panel = useShellPanel(PANEL)
  const tree = useAnatomy(root, skip)
  const nodes = React.useMemo(() => flattenAnatomy(tree), [tree])
  const selected =
    nodes.find((node) => node.key === selectedKey)?.element ?? null
  const current = SCENARIOS.find((entry) => entry.id === scenario)!
  const selectedPart = selected
    ? getAnatomyPart(selected.getAttribute("data-slot"))
    : undefined
  const lessonId = selectedPart?.lesson ?? current.lesson
  const lesson = getLesson(lessonId)
  const files = (lesson.code as (options: object) => LessonFile[])(
    options[lessonId]
  )

  const { reveal } = panel
  const select = React.useCallback(
    (element: Element) => {
      setSelectedKey(getElementKey(element, root, skip))
      reveal("props")
    },
    [root, skip, reveal]
  )
  // From the panel, focus follows to the part's heading: the view it was in
  // has gone.
  const selectFromPanel = React.useCallback(
    (element: Element) => {
      select(element)
      requestAnimationFrame(() =>
        document.getElementById("inspector-part")?.focus()
      )
    },
    [select]
  )

  const openScenario = (id: ScenarioId) => {
    setScenario(id)
    setSelectedKey(null)
    setRunKey((key) => key + 1)
  }

  const change = (lesson: LessonId, id: string, value: unknown) => {
    setOptions((previous) => ({
      ...previous,
      [lesson]: { ...previous[lesson], [id]: value },
    }))
    if (RUN_LESSONS.has(lesson) && lesson === current.lesson) {
      setRunKey((key) => key + 1)
    }
  }

  useShellShortcut({ id: "ai.inspect", keys: "i", label: "Inspect" }, () =>
    setInspecting((value) => !value)
  )

  // While inspecting, a click selects the part under it instead of using it.
  React.useEffect(() => {
    if (!isInspecting) return
    const isOwn = (target: EventTarget | null) =>
      !(target instanceof Element) ||
      Boolean(target.closest("[data-inspect-ignore]")) ||
      Boolean(skip?.contains(target))
    const onMove = (event: PointerEvent) => {
      const element = isOwn(event.target)
        ? null
        : findAnatomyElement(event.target)
      setHovered((previous) => (previous === element ? previous : element))
    }
    const onLeave = () => setHovered(null)
    const block = (event: Event) => {
      if (isOwn(event.target)) return
      event.preventDefault()
      event.stopPropagation()
    }
    const onClick = (event: MouseEvent) => {
      if (isOwn(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      const element = findAnatomyElement(event.target)
      if (element) select(element)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInspecting(false)
    }
    root.addEventListener("pointermove", onMove)
    root.addEventListener("pointerleave", onLeave)
    root.addEventListener("pointerdown", block, true)
    root.addEventListener("mousedown", block, true)
    root.addEventListener("click", onClick, true)
    window.addEventListener("keydown", onKey, true)
    return () => {
      root.removeEventListener("pointermove", onMove)
      root.removeEventListener("pointerleave", onLeave)
      root.removeEventListener("pointerdown", block, true)
      root.removeEventListener("mousedown", block, true)
      root.removeEventListener("click", onClick, true)
      window.removeEventListener("keydown", onKey, true)
      setHovered(null)
    }
  }, [isInspecting, root, skip, select])

  const items = React.useMemo(() => {
    const list: OverlayItem[] = []
    const focus = preview ?? hovered
    if (isInspecting) {
      for (const node of nodes) {
        if (!node.part.isLandmark) continue
        if (node.element === focus || node.element === selected) continue
        list.push({
          key: `landmark-${node.key}`,
          element: node.element,
          label: node.part.name,
          tone: "landmark",
        })
      }
    }
    if (selected) {
      list.push({
        key: "selected",
        element: selected,
        label: getAnatomyPart(selected.getAttribute("data-slot"))!.name,
        tone: "selected",
      })
    }
    if (focus && focus !== selected && focus.matches(ANATOMY_SELECTOR)) {
      list.push({
        key: "hover",
        element: focus,
        label: getAnatomyPart(focus.getAttribute("data-slot"))!.name,
        tone: "hover",
      })
    }
    return list
  }, [nodes, isInspecting, hovered, preview, selected])

  const groups: AppNavGroup[] = [
    {
      id: "main",
      items: [{ id: "new", label: "New chat", icon: SCENARIO_ICONS.new }],
    },
    ...SCENARIO_GROUPS.map((group) => ({
      id: group,
      label: group,
      items: SCENARIOS.filter((entry) => entry.group === group).map(
        (entry) => ({
          id: entry.id,
          label: entry.title,
          icon: SCENARIO_ICONS[entry.id],
        })
      ),
    })),
  ]

  return (
    <>
      <Sidebar>
        {/* A landmark, so the app's name sits in one with its chats. */}
        <section aria-label="Fabricator AI" className="contents">
          <SidebarHeader className="flex-row items-center gap-(--density-8) ps-(--density-16)">
            <SparklesIcon
              aria-hidden
              className="size-(--density-icon-16) text-primary"
            />
            <span className="truncate text-(length:--type-lg-size) leading-(--type-lg-leading) font-semibold">
              Fabricator AI
            </span>
          </SidebarHeader>
          <SidebarContent>
            <AppNav
              aria-label="Chats"
              groups={groups}
              activeId={scenario}
              onNavigate={(item) => {
                if (SCENARIOS.some((entry) => entry.id === item.id)) {
                  openScenario(item.id as ScenarioId)
                }
              }}
            />
          </SidebarContent>
          {/* The guide's own controls, outside what Inspect selects. */}
          <SidebarFooter data-inspect-ignore className="gap-(--density-4)">
            <Button
              variant={isInspecting ? "default" : "outline"}
              aria-pressed={isInspecting}
              aria-keyshortcuts="I"
              title="Inspect (I)"
              className="w-full justify-start"
              onClick={() => setInspecting((value) => !value)}
            >
              <MousePointerClickIcon data-icon="inline-start" />
              {isInspecting ? "Inspecting" : "Inspect"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => setRunKey((key) => key + 1)}
            >
              <RotateCcwIcon data-icon="inline-start" />
              Play this chat again
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              nativeButton={false}
              render={<Link href="/" />}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              Fabricator UI
            </Button>
          </SidebarFooter>
        </section>
      </Sidebar>
      <AppShellMain>
        <h1 className="sr-only">AI chat, part by part</h1>
        <AppShellHeader>
          <h2 className="min-w-0 truncate text-(length:--type-base-size) leading-(--type-base-leading) font-semibold">
            {current.title}
          </h2>
          {/* The trigger's class goes to its button; the wrapper places it. */}
          <div className="ms-auto flex">
            <AppShellPanelTrigger panel={PANEL} />
          </div>
        </AppShellHeader>
        <AppShellContent className="flex min-h-0 flex-col p-0">
          <AiChat
            key={`${scenario}:${runKey}`}
            scenario={scenario}
            options={options}
          />
        </AppShellContent>
      </AppShellMain>
      <AppShellPanel
        id={PANEL}
        label="Inspector"
        defaultOpen
        defaultWidth={400}
        minWidth={320}
        maxWidth={640}
        views={[
          { value: "structure", label: "Structure", icon: <ListTreeIcon /> },
          { value: "props", label: "Props", icon: <SlidersHorizontalIcon /> },
          { value: "code", label: "Code", icon: <Code2Icon /> },
        ]}
      >
        <AppShellPanelHeader>
          <span
            hidden
            ref={(node) =>
              setSkip(node?.closest('[data-slot="app-shell-panel"]') ?? null)
            }
          />
          <AppShellPanelTabs />
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelView value="structure">
          <StructureView
            tree={tree}
            selected={selected}
            isInspecting={isInspecting}
            onInspect={() => setInspecting((value) => !value)}
            onSelect={selectFromPanel}
            onPreview={setPreview}
          />
        </AppShellPanelView>
        <AppShellPanelView value="props">
          <PropsView
            element={selected}
            root={root}
            lessonId={lessonId}
            options={options[lessonId] as Record<string, unknown>}
            scenarioLesson={current.lesson}
            onChange={change}
            onSelect={selectFromPanel}
            onPreview={setPreview}
            onClear={() => setSelectedKey(null)}
            onShowScenario={(id) => {
              const target = getLessonScenario(id)
              if (target) openScenario(target.id)
            }}
          />
        </AppShellPanelView>
        <AppShellPanelView value="code" className="flex min-h-0 flex-col">
          <CodeView key={lessonId} lessonId={lessonId} files={files} />
        </AppShellPanelView>
      </AppShellPanel>
      <InspectOverlay items={items} bounds={root} />
    </>
  )
}

/** A whole AI app, built from Fabricator UI, that explains its own parts. */
export function AiApp() {
  const [root, setRoot] = React.useState<HTMLDivElement | null>(null)
  return (
    <div ref={setRoot} className="h-svh">
      <AppShell storageKey="ai-guide" mobileNav="sidebar">
        {root ? <Workspace root={root} /> : null}
      </AppShell>
    </div>
  )
}
