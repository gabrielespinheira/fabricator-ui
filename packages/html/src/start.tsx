import { type ComponentType, createElement, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import {
  type Action,
  ACTION_ATTRIBUTES,
  createOpenStore,
  readActions,
  type ToastType,
} from "./actions/model"
import { isComponentTag } from "./convert/names"
import { BLOCK_TAG, convertNodes, ICON_TAG } from "./convert/node-to-element"
import {
  collectAttributeValues,
  collectTags,
  hasComponentId,
  readElement,
} from "./dom/read"
import { defineKit, KIT_CSS, reportFrameHeight } from "./kit/kit"
import type { BlockSpec, ComponentSpec, Manifest } from "./manifest"
import { readPageSettings } from "./page"
import type { IconLoader } from "./react/icon"
import { IslandBoundary, type Renderers, renderNodes } from "./react/render"
import { createReporter } from "./report"

type AnyComponent = ComponentType<Record<string, unknown>>

export type ItemModule = {
  fabricatorSpecs: Readonly<Record<string, ComponentSpec>>
} & Record<string, unknown>

export type ShowToast = (message: string, type: ToastType) => unknown

export type RuntimeConfig = {
  version: string
  /** Tag → the registry item whose chunk renders it. */
  tags: Readonly<Record<string, string>>
  blocks: Readonly<Record<string, BlockSpec>>
  loadItem(item: string): Promise<ItemModule>
  loadBlock(name: string): Promise<{ default: ComponentType }>
  loadIcons(): Promise<IconLoader>
  loadToaster(): Promise<{ Toaster: ComponentType; show: ShowToast }>
  /** Compiles the page's own Tailwind classes against Fabricator's theme. */
  loadAuthorStyles(): Promise<() => Promise<void>>
  stylesheetHref: string
  /** The default font, Inter. Pages offline fall back to the system font. */
  fontHrefs: readonly string[]
  /**
   * Reads a theme in its text form (`primary=260_0.15,radius=large`, the theme
   * contract): the attributes and colour seeds to set on <html>, and the
   * stylesheets of the typefaces it names. Loaded only by a page with a look.
   */
  loadTheme(): Promise<ReadTheme>
  /**
   * The default theme's attributes (none while it matches the stylesheet), set at build
   * time: a page without a look gets them, as an app's `<FabricatorRoot>`
   * without a theme does.
   */
  defaultAttributes: Readonly<Record<string, string>>
}

export type ReadTheme = (text: string) => PageTheme | { error: string }

export type PageTheme = {
  /** Every theme attribute; `null` keeps the stylesheet's default. */
  attributes: Readonly<Record<string, string | null>>
  style: Readonly<Record<string, string>>
  fontHrefs: readonly string[]
}

declare global {
  interface Window {
    fabricator?: {
      version: string
      ready: Promise<void>
      diagnostics: readonly unknown[]
    }
  }
}

const SLOW_AFTER_MS = 8000
const ISLAND_CSS = `[data-fab-island]{display:contents}[data-fab-island=pending]{visibility:hidden}html[data-fab-slow] [data-fab-island=pending]{visibility:visible}`

export function start(config: RuntimeConfig) {
  if (window.fabricator) {
    console.warn(
      `[fabricator] Fabricator ${config.version} found ${window.fabricator.version} already running on this page, and stopped. Load one copy.`
    )
    return
  }
  const root = document.documentElement
  const settings = readPageSettings(location.search)
  if (settings.theme) root.classList.toggle("dark", settings.theme === "dark")
  if (settings.fidelity) root.dataset.fidelity = settings.fidelity
  if (settings.notesHidden) root.dataset.wfNotes = "off"
  if (settings.frame) root.dataset.wfFrame = String(settings.frame)

  const reporter = createReporter(settings.strict)
  // The URL wins over what the HTML sets, as every page setting does.
  const look = settings.look ?? root.dataset.look
  if (!look)
    for (const [name, value] of Object.entries(config.defaultAttributes))
      if (!root.hasAttribute(name)) root.setAttribute(name, value)
  const theme = look
    ? config
        .loadTheme()
        .then((read) => applyTheme(read, look, Boolean(settings.look)))
        .catch((error: unknown) => ({
          error: `The theme couldn't load: ${String(error)}`,
        }))
    : Promise.resolve(null)
  addStyles(config.stylesheetHref, ...config.fontHrefs)
  let resolveReady: () => void = () => {}
  const ready = new Promise<void>((resolve) => (resolveReady = resolve))
  window.fabricator = {
    version: config.version,
    ready,
    diagnostics: reporter.diagnostics,
  }

  // The standalone file is a classic script, so it can run before <body> is parsed.
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", run, { once: true })
  else run()

  function run() {
    for (const tag of [...Object.keys(config.tags), ICON_TAG, BLOCK_TAG])
      defineTag(tag)
    defineKit()
    if (settings.frames && !document.querySelector("wf-frames")) {
      const frames = document.createElement("wf-frames")
      frames.setAttribute("widths", settings.frames.join(","))
      document.body.prepend(frames)
    }
    if (root.dataset.wfFramesView !== undefined) {
      finishReady(Promise.resolve())
      return
    }

    const store = createOpenStore()
    const specs = new Map<string, ComponentSpec>()
    const components = new Map<string, AnyComponent>()
    const blocks = new Map<string, ComponentType>()
    const loading = new Map<string, Promise<void>>()
    let icons: Promise<IconLoader> | undefined
    let Icon: AnyComponent | undefined

    function load(key: string, task: () => Promise<void>) {
      const existing = loading.get(key)
      if (existing) return existing
      const promise = task()
      loading.set(key, promise)
      return promise
    }

    function loadItem(item: string) {
      return load(item, async () => {
        const module = await config.loadItem(item)
        for (const [tag, spec] of Object.entries(module.fabricatorSpecs)) {
          specs.set(tag, spec)
          const component = module[spec.name]
          if (component) components.set(tag, component as AnyComponent)
        }
      })
    }

    function loadBlock(name: string) {
      return load(`block:${name}`, async () => {
        blocks.set(name, (await config.loadBlock(name)).default)
      })
    }

    async function preloadIcons(names: Set<string>) {
      if (names.size === 0) return
      icons ??= config.loadIcons()
      const loader = await icons
      Icon = loader.Icon
      await loader.preload(names)
      reporter.report(
        [...names]
          .filter((name) => !loader.isKnown(name))
          .map((name) => ({
            severity: "warning" as const,
            tag: ICON_TAG,
            message: `<fab-icon name="${name}"> isn't a Fabricator icon. Browse them at https://fabricator.sharphaw.com/icons.`,
          }))
      )
    }

    function getManifest(): Manifest {
      return {
        version: config.version,
        components: Object.fromEntries(specs),
        blocks: config.blocks,
      }
    }

    const renderers: Renderers = {
      getComponent: (tag) => components.get(tag),
      getBlock: (item) => blocks.get(item),
      get Icon() {
        return Icon
      },
      store,
    }

    // A provider that fails to load leaves the page setting off, never the island.
    async function loadProvider(item: string, tag: string) {
      try {
        await loadItem(item)
      } catch (error) {
        loading.delete(item)
        reporter.report([
          {
            severity: "warning",
            tag,
            message: `<${tag}> couldn't load, so the page setting it applies is off: ${String(error)}`,
          },
        ])
      }
      return components.get(tag)
    }

    async function wrapInProviders(tag: string, children: ReactNode[]) {
      let tree: ReactNode = createElement(IslandBoundary, { tag }, ...children)
      const density = root.dataset.density
      if (density) {
        const DensityProvider = await loadProvider(
          "density",
          "fab-density-provider"
        )
        if (DensityProvider)
          tree = createElement(DensityProvider, { density }, tree)
      }
      if (root.dir === "rtl") {
        const DirectionProvider = await loadProvider(
          "direction",
          "fab-direction-provider"
        )
        if (DirectionProvider)
          tree = createElement(DirectionProvider, { direction: "rtl" }, tree)
      }
      return tree
    }

    async function renderIsland(host: Element) {
      const source = readElement(host)
      host.setAttribute("data-fab-island", "pending")
      const tags = collectTags(source)
      for (const tag of tags) defineTag(tag)
      const items = new Set<string>()
      for (const tag of tags) {
        const item = config.tags[tag]
        if (item) items.add(item)
      }
      const blockNames = [
        ...collectAttributeValues(source, BLOCK_TAG, "name"),
      ].filter((name) => name in config.blocks)
      await Promise.all([
        ...[...items].map(loadItem),
        ...blockNames.map(loadBlock),
        preloadIcons(collectAttributeValues(source, ICON_TAG, "name")),
      ])
      const { nodes, diagnostics } = convertNodes([source], getManifest(), {
        knownTags: Object.keys(config.tags),
      })
      reporter.report(diagnostics)
      const build = () =>
        wrapInProviders(host.localName, renderNodes(nodes, renderers))
      const tree = await build()
      for (const attribute of Array.from(host.attributes))
        if (attribute.name !== "data-fab-island")
          host.removeAttribute(attribute.name)
      host.replaceChildren()
      const reactRoot = createRoot(host)
      flushSync(() => reactRoot.render(tree))
      host.setAttribute("data-fab-island", "")
      if (!hasComponentId(source)) return undefined
      return async () => {
        const next = await build()
        flushSync(() => reactRoot.render(next))
      }
    }

    // Each island is its own React root, so a control can commit before the <label for>
    // in a later island exists. Rendering those once more after the batch lets components
    // that look up their label or description on commit (Base UI does) find it.
    async function renderIslands(elements: Iterable<Element>) {
      const rerenders = await renderBatch(findIslands(elements))
      for (const rerender of rerenders) if (rerender) await rerender()
    }

    function renderBatch(hosts: Element[]) {
      return Promise.all(
        hosts.map((host) =>
          renderIsland(host).catch((error: unknown) => {
            host.setAttribute("data-fab-island", "")
            reporter.report([
              {
                severity: "error",
                tag: host.localName,
                message: `<${host.localName}> couldn't load: ${error instanceof Error ? error.message : String(error)}`,
              },
            ])
            return undefined
          })
        )
      )
    }

    listenForActions(config, store, reporter.report)
    const slowTimer = window.setTimeout(() => {
      root.dataset.fabSlow = ""
      console.warn(
        "[fabricator] Components are taking long to load. Check the network tab for blocked or failed requests."
      )
    }, SLOW_AFTER_MS)

    // Islands wait for the theme: its density decides their provider.
    const initial = Promise.all([
      theme.then((applied) => {
        if (applied && "error" in applied)
          reporter.report([
            { severity: "error", tag: "html", message: applied.error },
          ])
        return renderIslands(Array.from(document.body.children))
      }),
      config
        .loadAuthorStyles()
        .then((startAuthorStyles) => startAuthorStyles()),
    ]).finally(() => window.clearTimeout(slowTimer))

    new MutationObserver((records) => {
      for (const record of records)
        for (const node of Array.from(record.addedNodes))
          if (node instanceof Element && !node.closest("[data-fab-island]"))
            void renderIslands([node])
    }).observe(document.body, { childList: true, subtree: true })

    finishReady(initial)
  }

  function finishReady(work: Promise<unknown>) {
    void work
      .then(() => waitForFonts())
      .then(() => waitForPaint())
      .then(() => {
        root.dataset.fabReady = ""
        resolveReady()
        if (settings.frame) reportFrameHeight(settings.frame)
      })
  }
}

/** One frame when the page is visible; hidden tabs and offscreen frames get no frames at all. */
function waitForPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
    window.setTimeout(resolve, 100)
  })
}

/** Outermost `fab-*` elements not yet rendered. Their whole subtree is one island. */
export function findIslands(elements: Iterable<Element>) {
  const islands: Element[] = []
  const visit = (element: Element) => {
    if (element.hasAttribute("data-fab-island")) return
    if (isComponentTag(element.localName)) {
      islands.push(element)
      return
    }
    for (const child of Array.from(element.children)) visit(child)
  }
  for (const element of elements) visit(element)
  return islands
}

function defineTag(tag: string) {
  if (!customElements.get(tag))
    customElements.define(tag, class extends HTMLElement {})
}

/**
 * The page's theme, from `?look=` or `<html data-look>`, as attributes and
 * colour seeds on <html>: what `<FabricatorRoot theme>` does in an app. An
 * attribute the HTML sets itself (`data-density`) wins over `data-look`.
 */
function applyTheme(
  read: ReadTheme,
  text: string,
  isOverride: boolean
): PageTheme | { error: string } {
  const theme = read(text)
  const root = document.documentElement
  if ("error" in theme) return { error: `look "${text}": ${theme.error}` }
  for (const [name, value] of Object.entries(theme.attributes)) {
    if (!isOverride && root.hasAttribute(name)) continue
    if (value === null) root.removeAttribute(name)
    else root.setAttribute(name, value)
  }
  for (const [name, value] of Object.entries(theme.style))
    root.style.setProperty(name, value)
  addLinks(...theme.fontHrefs)
  return theme
}

function addStyles(...hrefs: string[]) {
  addLinks(...hrefs)
  const style = document.createElement("style")
  style.dataset.fabricatorRuntime = ""
  style.textContent = ISLAND_CSS + KIT_CSS
  document.head.append(style)
}

function addLinks(...hrefs: string[]) {
  const loaded = new Set(
    Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
      (link) => link.href
    )
  )
  for (const href of hrefs.reverse()) {
    if (loaded.has(href)) continue
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = href
    document.head.prepend(link)
  }
}

function waitForFonts() {
  return Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])
}

const ACTION_SELECTOR = ACTION_ATTRIBUTES.map((name) => `[${name}]`).join(",")

function listenForActions(
  config: RuntimeConfig,
  store: ReturnType<typeof createOpenStore>,
  report: ReturnType<typeof createReporter>["report"]
) {
  let toast: Promise<ShowToast> | undefined

  function getToast() {
    toast ??= config.loadToaster().then(({ Toaster, show }) => {
      const container = document.createElement("div")
      container.dataset.fabricatorToaster = ""
      document.body.append(container)
      flushSync(() => createRoot(container).render(createElement(Toaster)))
      return show
    })
    return toast
  }

  function run(actions: Action[]) {
    for (const action of actions) {
      if (action.type === "toast") {
        void getToast().then((show) => show(action.message, action.toastType))
        continue
      }
      if (!store.has(action.target)) {
        report([
          {
            severity: "warning",
            tag: `wf-${action.type}`,
            message: `wf-${action.type}="${action.target}" found no dialog, sheet, popover or other openable element with id="${action.target}".`,
          },
        ])
        continue
      }
      store.apply(action)
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const element = target.closest(ACTION_SELECTOR)
    if (!element || element instanceof HTMLFormElement) return
    run(readActions((name) => element.getAttribute(name)))
  })

  document.addEventListener("submit", (event) => {
    const form = event.target
    if (!(form instanceof HTMLFormElement)) return
    if (!form.hasAttribute("action")) event.preventDefault()
    run(readActions((name) => form.getAttribute(name)))
  })
}
