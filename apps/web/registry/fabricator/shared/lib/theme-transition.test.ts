import { afterEach, expect, it, vi } from "vitest"

import { runThemeTransition, slideThemeTabs } from "./theme-transition"

const finishTransitions: (() => void)[] = []

function createBrowser({
  reduced = false,
  scale = "1",
  supported = true,
  masks = true,
} = {}) {
  const cancel = vi.fn()
  const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel }))
  const callbacks: (() => void)[] = []
  const styles: { textContent: string; remove: ReturnType<typeof vi.fn> }[] = []
  const transitions: {
    skipTransition: ReturnType<typeof vi.fn>
    ready: Promise<void>
    finished: Promise<void>
  }[] = []
  const icon = { style: { viewTransitionName: "existing-icon-name" } }
  const rectangle = {
    left: 252,
    top: 52,
    width: 36,
    height: 36,
    right: 288,
    bottom: 88,
    x: 252,
    y: 52,
    toJSON: () => ({}),
  }
  const createElement = () => {
    const element = {
      textContent: "",
      remove: vi.fn(),
      style: { viewTransitionName: "" },
      getBoundingClientRect: () => rectangle,
      querySelector: () => icon,
      querySelectorAll: () => [],
      matches: () => true,
      click: vi.fn(),
    }
    styles.push(element)
    return element
  }
  const startViewTransition = vi.fn((callback: () => void) => {
    callbacks.push(callback)
    const ready = Promise.withResolvers<void>()
    const finished = Promise.withResolvers<void>()
    const transition = {
      skipTransition: vi.fn(() => {
        ready.reject(new DOMException("Skipped", "AbortError"))
        finished.resolve()
      }),
      ready: ready.promise,
      finished: finished.promise,
    }
    transitions.push(transition)
    finishTransitions.push(() => {
      ready.resolve()
      finished.resolve()
    })
    return transition
  })
  const root = { animate }
  vi.stubGlobal("document", {
    documentElement: root,
    head: { appendChild: vi.fn() },
    createElement,
    startViewTransition: supported ? startViewTransition : undefined,
  })
  vi.stubGlobal("CSS", { registerProperty: () => {}, supports: () => masks })
  const listeners = new Map<string, (event: unknown) => void>()
  vi.stubGlobal("window", {
    addEventListener: (
      type: string,
      listener: (event: unknown) => void,
      { signal }: { signal: AbortSignal }
    ) => {
      listeners.set(type, listener)
      signal.addEventListener("abort", () => listeners.delete(type))
    },
    matchMedia: () => ({ matches: reduced }),
    innerWidth: 400,
    innerHeight: 800,
  })
  vi.stubGlobal("getComputedStyle", () => ({
    getPropertyValue: (name: string) =>
      ({
        "--motion-scale": scale,
        "--motion-theme": "0.7s",
        "--motion-move": "0.25s",
        "--motion-feedback": "0.1s",
        "--motion-ease-drawer": "ease-out",
        "--motion-ease-theme": "cubic-bezier(0.4, 0, 0.2, 1)",
      })[name] ?? "",
  }))
  const press = (type: string, clientX: number, clientY: number) => {
    const event = {
      type,
      clientX,
      clientY,
      isTrusted: true,
      stopImmediatePropagation: vi.fn(),
      preventDefault: vi.fn(),
    }
    listeners.get(type)?.(event)
    return event
  }
  return {
    animate,
    press,
    listeners,
    cancel,
    callbacks,
    startViewTransition,
    transitions,
    styles,
    icon,
    rectangle,
  }
}

afterEach(async () => {
  finishTransitions.splice(0).forEach((finish) => finish())
  await Promise.resolve()
  vi.unstubAllGlobals()
})

it.each([{ reduced: true }, { scale: "0" }, { supported: false }])(
  "changes theme immediately when motion cannot run: %j",
  (options) => {
    const browser = createBrowser(options)
    const update = vi.fn()
    runThemeTransition({ update })
    expect(update).toHaveBeenCalledOnce()
    expect(browser.startViewTransition).not.toHaveBeenCalled()
  }
)

it("measures the clicked button and uses page-reveal timing", async () => {
  const browser = createBrowser()
  const update = vi.fn()
  const element = document.createElement("button")
  runThemeTransition({ update, transition: "circle", element })
  browser.callbacks[0]?.()
  finishTransitions[0]?.()
  await Promise.resolve()
  expect(update).toHaveBeenCalledOnce()
  expect(browser.animate).toHaveBeenCalledWith(
    [
      { clipPath: "circle(0px at 270px 70px)" },
      {
        clipPath: `circle(${Math.ceil(Math.hypot(270, 730))}px at 270px 70px)`,
      },
    ],
    expect.objectContaining({
      duration: 700,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      pseudoElement: "::view-transition-new(root)",
    })
  )
  expect(browser.styles.at(-1)?.textContent).toContain(
    "clip-path: circle(0px at 270px 70px)"
  )
  expect(browser.styles.at(-1)?.textContent).not.toContain("mask-image:")
  expect(browser.styles.at(-1)?.textContent).not.toContain("filter:")
})

it("changes theme immediately for the none transition", () => {
  const browser = createBrowser()
  const update = vi.fn()
  runThemeTransition({
    update,
    transition: "none",
    element: document.createElement("button"),
  })
  expect(update).toHaveBeenCalledOnce()
  expect(browser.startViewTransition).not.toHaveBeenCalled()
})

it("feathers a blurred reveal's edge with an animated mask", async () => {
  const browser = createBrowser()
  runThemeTransition({ update: vi.fn(), transition: "diamond", blur: true })
  finishTransitions[0]?.()
  await Promise.resolve()
  expect(browser.animate).toHaveBeenCalledWith(
    [
      { "--fabricator-theme-progress": "0" },
      { "--fabricator-theme-progress": "1" },
    ],
    expect.objectContaining({ pseudoElement: "::view-transition-new(root)" })
  )
  expect(browser.styles.at(-1)?.textContent).toContain(
    "mask-image: linear-gradient"
  )
})

it("keeps circle-blur as a blurred circle", async () => {
  const browser = createBrowser()
  runThemeTransition({ update: vi.fn(), variant: "circle-blur" })
  finishTransitions[0]?.()
  await Promise.resolve()
  expect(browser.styles.at(-1)?.textContent).toContain(
    "mask-image: radial-gradient"
  )
})

it.each([
  { transition: "blinds", masks: true },
  { transition: "fade", masks: true },
  { transition: "rectangle", masks: false },
] as const)(
  "blurs the outgoing theme for $transition (masks: $masks)",
  async ({ transition, masks }) => {
    const browser = createBrowser({ masks })
    runThemeTransition({
      update: vi.fn(),
      transition,
      blur: true,
      element: document.createElement("button"),
    })
    finishTransitions[0]?.()
    await Promise.resolve()
    expect(browser.animate).toHaveBeenCalledWith(
      [{ filter: "blur(0px)" }, { filter: "blur(8px)" }],
      expect.objectContaining({
        duration: 700,
        pseudoElement: "::view-transition-old(root)",
      })
    )
    expect(browser.styles.at(-1)?.textContent).not.toContain("mask-image")
  }
)

it("keeps a sharp rectangle reveal when alpha masks cannot animate", async () => {
  const browser = createBrowser({ masks: false })
  runThemeTransition({
    variant: "rectangle",
    update: vi.fn(),
    element: document.createElement("button"),
  })
  finishTransitions[0]?.()
  await Promise.resolve()
  expect(browser.animate).toHaveBeenCalledWith(
    [
      { clipPath: "inset(70px 130px 730px 270px)" },
      { clipPath: "inset(0px 0px 0px 0px)" },
    ],
    expect.objectContaining({ pseudoElement: "::view-transition-new(root)" })
  )
  expect(browser.styles.at(-1)?.textContent).toContain(
    "clip-path: inset(70px 130px 730px 270px)"
  )
})

it("morphs the icon on a separate snapshot layer and restores its name", async () => {
  const browser = createBrowser()
  runThemeTransition({
    update: vi.fn(),
    element: document.createElement("button"),
  })
  expect(browser.icon.style.viewTransitionName).toBe(
    "fabricator-theme-toggle-icon"
  )
  finishTransitions[0]?.()
  await Promise.resolve()
  expect(browser.animate).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      duration: 250,
      pseudoElement: "::view-transition-new(fabricator-theme-toggle-icon)",
    })
  )
  expect(browser.icon.style.viewTransitionName).toBe("existing-icon-name")
  expect(browser.styles.at(-1)?.remove).toHaveBeenCalledOnce()
  expect(browser.cancel).toHaveBeenCalledTimes(3)
})

it("a rapid second press supersedes a pending update and releases the old icon name", () => {
  const browser = createBrowser()
  const first = vi.fn()
  const latest = vi.fn()
  runThemeTransition({
    update: first,
    element: document.createElement("button"),
  })
  runThemeTransition({ update: latest })
  browser.callbacks.forEach((callback) => callback())
  expect(browser.transitions[0]?.skipTransition).toHaveBeenCalledOnce()
  expect(browser.icon.style.viewTransitionName).toBe("existing-icon-name")
  expect(first).not.toHaveBeenCalled()
  expect(latest).toHaveBeenCalledOnce()
})

it("keeps a control sharp above the reveal and restores its name", async () => {
  const browser = createBrowser()
  const layer = document.createElement("div")
  layer.style.viewTransitionName = "existing-layer-name"
  runThemeTransition({
    update: vi.fn(),
    element: document.createElement("button"),
    layer,
  })
  expect(layer.style.viewTransitionName).toBe("fabricator-theme-layer")
  expect(browser.styles.at(-1)?.textContent).toContain(
    "::view-transition-group(fabricator-theme-layer)"
  )
  // The group's animation is off, so the fades can't inherit its fill: without
  // one the old layer comes back for the rest of the reveal.
  expect(browser.styles.at(-1)?.textContent).toContain(
    "animation-duration: 100ms; animation-fill-mode: both"
  )
  finishTransitions[0]?.()
  await Promise.resolve()
  expect(layer.style.viewTransitionName).toBe("existing-layer-name")
})

it("slides the tabs' pill from where it was, on the move timing", () => {
  const browser = createBrowser()
  const animate = vi.fn()
  const tabs = Object.assign(document.createElement("div"), { animate })
  slideThemeTabs(tabs, -64)
  expect(animate).toHaveBeenCalledWith(
    [{ transform: "translateX(-64px)" }, { transform: "translateX(0px)" }],
    expect.objectContaining({
      duration: 250,
      pseudoElement: "::after",
      composite: "add",
    })
  )
  expect(browser.startViewTransition).not.toHaveBeenCalled()
})

it.each([{ reduced: true }, { scale: "0" }])(
  "moves the tabs' pill at once when motion cannot run: %j",
  (options) => {
    createBrowser(options)
    const animate = vi.fn()
    slideThemeTabs(
      Object.assign(document.createElement("div"), { animate }),
      -64
    )
    expect(animate).not.toHaveBeenCalled()
  }
)

it("gives the control the presses the snapshots would swallow", () => {
  const browser = createBrowser()
  const button = document.createElement("button")
  runThemeTransition({ update: vi.fn(), element: button })
  // The button sits at 252–288 by 52–88.
  const down = browser.press("pointerdown", 260, 60)
  expect(down.stopImmediatePropagation).toHaveBeenCalledOnce()
  expect(down.preventDefault).toHaveBeenCalledOnce()
  const click = browser.press("click", 260, 60)
  expect(click.stopImmediatePropagation).toHaveBeenCalledOnce()
  expect(button.click).toHaveBeenCalledOnce()
})

it("leaves presses elsewhere on the page alone", () => {
  const browser = createBrowser()
  const button = document.createElement("button")
  runThemeTransition({ update: vi.fn(), element: button })
  const down = browser.press("pointerdown", 10, 10)
  browser.press("click", 10, 10)
  expect(down.stopImmediatePropagation).not.toHaveBeenCalled()
  expect(button.click).not.toHaveBeenCalled()
})

it("finishes a press that outlives the reveal, then stops listening", async () => {
  const browser = createBrowser()
  const button = document.createElement("button")
  runThemeTransition({ update: vi.fn(), element: button })
  browser.press("pointerdown", 260, 60)
  finishTransitions[0]?.()
  await Promise.resolve()
  await Promise.resolve()
  browser.press("click", 260, 60)
  expect(button.click).toHaveBeenCalledOnce()
  expect(browser.listeners.size).toBe(0)
})
