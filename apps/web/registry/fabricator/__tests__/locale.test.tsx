import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { CONTROL_LABELS } from "@/registry/bases/base/lib/control-labels"
import {
  LocaleProvider,
  translate,
  useLabels,
  useLocale,
} from "@/registry/bases/base/lib/locale"
import { Canvas, CANVAS_LABELS } from "@/registry/bases/base/ui/canvas"
import {
  EVENT_CALENDAR_LABELS,
  EventCalendarRoot,
  EventCalendarToday,
} from "@/registry/bases/base/ui/event-calendar"

const draw = (element: React.ReactElement) => renderToStaticMarkup(element)

function Close({ label }: { label?: string }) {
  const { close, clear } = useLabels(
    CONTROL_LABELS,
    label ? { close: label } : undefined
  )
  return `${close}, ${clear}, ${useLocale()}`
}

describe("the root's language", () => {
  it("is English, whatever the browser speaks", () => {
    expect(draw(<Close />)).toBe("Close, Clear, en-US")
  })

  it("reaches every part, and a component's own word wins", () => {
    const labels = [translate(CONTROL_LABELS, { close: "Fechar" })]
    const inside = (child: React.ReactNode) =>
      draw(
        <LocaleProvider locale="pt-BR" labels={labels}>
          {child}
        </LocaleProvider>
      )
    expect(inside(<Close />)).toBe("Fechar, Clear, pt-BR")
    expect(inside(<Close label="Sair" />)).toBe("Sair, Clear, pt-BR")
    // One inside another adds to it.
    expect(
      inside(
        <LocaleProvider
          labels={[translate(CONTROL_LABELS, { clear: "Limpar" })]}
        >
          <Close />
        </LocaleProvider>
      )
    ).toBe("Fechar, Limpar, pt-BR")
  })

  it("reaches a calendar and a canvas, each by its own words", () => {
    const html = draw(
      <LocaleProvider
        labels={[
          translate(EVENT_CALENDAR_LABELS, { today: "Hoje" }),
          translate(CANVAS_LABELS, { canvas: "Tela" }),
        ]}
      >
        <EventCalendarRoot defaultEvents={[]}>
          <EventCalendarToday />
        </EventCalendarRoot>
        <Canvas defaultNodes={[]} defaultEdges={[]} />
        <Canvas
          defaultNodes={[]}
          defaultEdges={[]}
          labels={{ canvas: "Quadro" }}
        />
      </LocaleProvider>
    )
    expect(html).toContain("Hoje")
    expect(html).toContain('aria-label="Tela"')
    expect(html).toContain('aria-label="Quadro"')
  })
})
