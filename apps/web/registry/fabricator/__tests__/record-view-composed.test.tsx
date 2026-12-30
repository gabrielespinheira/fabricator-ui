import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  RECORD_VIEW_LABELS,
  RecordViewActions,
  RecordViewAside,
  RecordViewBody,
  RecordViewColumns,
  RecordViewContent,
  RecordViewCoverArea,
  RecordViewError,
  RecordViewFooter,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewLoading,
  RecordViewMain,
  RecordViewMessage,
  RecordViewMissing,
  RecordViewModeMenu,
  RecordViewResizeHandle,
  RecordViewRoot,
  type RecordViewRootProps,
  RecordViewState,
  RecordViewTitle,
  useRecordView,
  type UseRecordViewOptions,
} from "@/registry/bases/base/ui/record-view"
import {
  RecordViewFrame,
  RecordViewLayout,
} from "@/registry/bases/base/ui/record-view-parts"

// The dialog around these is only drawn in a browser: record-view.browser.mjs
// compares the whole view with its assembly there.
const options = {
  open: true,
  onOpenChange: () => {},
  onModeChange: () => {},
  onCopyLink: () => {},
  title: "Northwind",
  onTitleChange: () => {},
} satisfies UseRecordViewOptions

/** The markup, without the ids React makes from a part's place. */
const draw = (element: React.ReactElement) =>
  renderToStaticMarkup(element).replace(/_R_\w*_|«\w+»|:[rR]\w*:/g, "id")

const drawIn = (
  children: React.ReactNode,
  own: Partial<UseRecordViewOptions> & { locale?: string } = {}
) => {
  const props: RecordViewRootProps = { ...options, ...own }
  return draw(<RecordViewRoot {...props}>{children}</RecordViewRoot>)
}

describe("our own view", () => {
  // The page prints these as where to start: whatever they need, an app has.
  it("is the parts an app can place", () => {
    for (const state of ["ready", "loading", "missing", "error"] as const) {
      const whole = draw(
        <RecordViewFrame
          {...options}
          state={state}
          context="Accounts"
          actions={<button type="button">Fork</button>}
          cover={<img src="/cover.png" alt="" />}
          aside={<dl />}
          footer={<p>A comment</p>}
        >
          <p>Notes</p>
        </RecordViewFrame>
      )
      const composed = drawIn(
        <RecordViewLayout>
          <RecordViewHeader>
            <RecordViewHeaderContext>Accounts</RecordViewHeaderContext>
            <RecordViewActions>
              <button type="button">Fork</button>
            </RecordViewActions>
          </RecordViewHeader>
          <RecordViewBody>
            <RecordViewCoverArea>
              <img src="/cover.png" alt="" />
            </RecordViewCoverArea>
            <RecordViewContent>
              <RecordViewTitle />
              <RecordViewState
                loading={<RecordViewLoading />}
                missing={<RecordViewMissing />}
                error={<RecordViewError />}
              >
                <RecordViewColumns>
                  <RecordViewAside>
                    <dl />
                  </RecordViewAside>
                  <RecordViewMain>
                    <p>Notes</p>
                  </RecordViewMain>
                </RecordViewColumns>
              </RecordViewState>
            </RecordViewContent>
          </RecordViewBody>
          <RecordViewFooter>
            <p>A comment</p>
          </RecordViewFooter>
          <RecordViewResizeHandle />
        </RecordViewLayout>,
        { state }
      )
      expect(composed).toBe(whole)
      expect(whole.includes("Notes")).toBe(state === "ready")
    }
  })

  it("draws nothing by itself, and one part alone", () => {
    expect(drawIn(null)).toBe("")
    const slot = (html: string) => /data-slot="([^"]+)"/.exec(html)?.[1]
    expect(slot(drawIn(<RecordViewHeader />))).toBe("record-view-header")
    expect(slot(drawIn(<RecordViewTitle />))).toBe("record-view-title-field")
    expect(slot(drawIn(<RecordViewModeMenu />))).toBe("dropdown-menu-trigger")
    expect(slot(drawIn(<RecordViewResizeHandle />))).toBe("record-view-resize")
    expect(slot(drawIn(<RecordViewMissing />))).toBe("record-view-missing")
  })

  it("still takes a header, a title and a state outside a root", () => {
    const onOpenChange = vi.fn()
    const header = draw(
      <RecordViewHeader
        context="Accounts"
        isReadOnly
        onOpenChange={onOpenChange}
        onCopyLink={() => {}}
      />
    )
    expect(header).toContain("Read only")
    expect(names(header)).toEqual(["Copy link", "Close record"])
    expect(draw(<RecordViewTitle title="Northwind" />)).toContain("Northwind")
    expect(
      draw(<RecordViewState state="error" onRetry={() => {}} />)
    ).toContain("Try again")
  })
})

/** The names of the buttons, in order. */
function names(html: string) {
  return [
    ...html.matchAll(/<button[^>]*?(?:aria-label="([^"]+)")?[^>]*>/g),
  ].map(([tag]) => /aria-label="([^"]+)"/.exec(tag)?.[1] ?? "")
}

/** The view a set of options makes, read once. */
function readView<Result>(
  own: Partial<UseRecordViewOptions>,
  read: (view: ReturnType<typeof useRecordView>) => Result
) {
  let result: Result | undefined
  let isRead = false
  function Reader() {
    const view = useRecordView({ ...options, ...own })
    // What it runs can draw it again.
    if (!isRead) {
      isRead = true
      result = read(view)
    }
    return null
  }
  renderToStaticMarkup(<Reader />)
  return result
}

const header = (own: Partial<UseRecordViewOptions>) =>
  names(drawIn(<RecordViewHeader />, own))

// The page's table of defaults, one test a row.
describe("every default", () => {
  it("the words", () => {
    expect(header({ labels: { close: "Fechar" } })).toEqual([
      "Copy link",
      "Open record in",
      "Fechar",
    ])
  })

  it("every word, in the header, the title and the states", () => {
    const labels = Object.fromEntries(
      Object.entries(RECORD_VIEW_LABELS).map(([key, word]) => [
        key,
        `[${word}]`,
      ])
    )
    const whole = (["ready", "loading", "missing", "error"] as const)
      .map((state) =>
        drawIn(
          <>
            <RecordViewHeader />
            <RecordViewTitle />
            <RecordViewState />
            <RecordViewResizeHandle />
          </>,
          { labels, state, title: "", isReadOnly: true, onRetry: () => {} }
        )
      )
      .join("")
    const left = Object.values(RECORD_VIEW_LABELS).filter((word) =>
      whole.replaceAll(`[${word}]`, "").includes(`${word}<`)
    )
    expect(left).toEqual([])
    expect(whole).toContain("[Read only]")
    expect(whole).toContain('aria-label="[Panel width]"')
  })

  it("the header's buttons, their order and what they do", () => {
    expect(header({})).toEqual(["Copy link", "Open record in", "Close record"])
    expect(header({ onModeChange: undefined, onCopyLink: undefined })).toEqual([
      "Close record",
    ])
    expect(
      header({
        commands: {
          "copy-link": false,
          archive: {
            label: "Archive",
            icon: <i />,
            surfaces: ["record-header"],
            run: () => {},
          },
        },
      })
    ).toEqual(["Open record in", "Archive", "Close record"])
    expect(header({ commands: (defaults) => [...defaults].reverse() })).toEqual(
      ["Close record", "Open record in", "Copy link"]
    )
  })

  it("a command of ours works without its prop once it has a run", () => {
    const run = vi.fn()
    expect(
      header({
        onCopyLink: undefined,
        onModeChange: undefined,
        commands: { "copy-link": { run } },
      })
    ).toEqual(["Copy link", "Close record"])
  })

  it("the modes on offer, and what choosing one does", () => {
    const onModeChange = vi.fn()
    const items = readView(
      { onModeChange, commands: { "mode-page": false } },
      (view) => {
        view.runCommand("mode-center")
        return view
          .getCommands("record-header")
          .find(({ id }) => id === "change-mode")
          ?.items?.map(({ id, isActive }) => [id, isActive])
      }
    )
    expect(items).toEqual([
      ["mode-side", true],
      ["mode-center", false],
    ])
    expect(onModeChange).toHaveBeenCalledWith("center")
  })

  it("one rule for every way to change the mode", () => {
    const onModeChange = vi.fn()
    const asked: unknown[] = []
    readView(
      {
        onModeChange,
        commands: {
          "change-mode": {
            run: ({ nextMode, runDefault }) => {
              asked.push(nextMode)
              if (nextMode !== "page") runDefault()
            },
          },
        },
      },
      (view) => {
        view.runCommand("mode-page")
        view.runCommand("change-mode", { nextMode: "center" })
      }
    )
    expect(asked).toEqual(["page", "center"])
    expect(onModeChange.mock.calls).toEqual([["center"]])
  })

  it("closing", () => {
    const onOpenChange = vi.fn()
    readView({ onOpenChange, commands: { close: false } }, (view) =>
      expect(view.runCommand("close")).toBe(false)
    )
    expect(onOpenChange).not.toHaveBeenCalled()
    readView({ onOpenChange }, (view) => view.runCommand("close"))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("the title's placeholder and length", () => {
    const empty = drawIn(<RecordViewTitle />, { title: "" })
    expect(empty).toContain('placeholder="Untitled"')
    expect(empty).not.toContain("maxLength")
    const own = drawIn(<RecordViewTitle />, {
      title: "",
      titlePlaceholder: "Name this account",
      titleMaxLength: 80,
    })
    expect(own).toContain('placeholder="Name this account"')
    expect(own.toLowerCase()).toContain('maxlength="80"')
  })

  it("a title saves what its field ends with, once it changed", () => {
    const onTitleChange = vi.fn()
    readView({ onTitleChange }, ({ titleField }) => {
      titleField.save()
      titleField.save("Northwind")
      titleField.save("  ")
      titleField.save(" Northwind Traders ")
    })
    expect(onTitleChange.mock.calls).toEqual([["Northwind Traders"]])
  })

  it("what a record that isn't there shows", () => {
    expect(drawIn(<RecordViewState />, { state: "missing" })).toContain(
      "This record isn’t here"
    )
    const own = drawIn(
      <RecordViewState
        missing={
          <RecordViewMessage title="Archived">
            <button type="button">Restore</button>
          </RecordViewMessage>
        }
      />,
      { state: "missing" }
    )
    expect(own).toContain("Archived")
    expect(own).not.toContain("This record")
  })

  it("the side panel's width", () => {
    const start = { onWidthChange: vi.fn(), defaultWidth: 520 }
    readView(start, (view) => {
      expect(view.width).toBe(520)
      view.resetWidth()
    })
    expect(start.onWidthChange).toHaveBeenCalledWith(520)
    const { onWidthChange } = start
    readView({ width: 600, onWidthChange }, (view) => {
      expect(view.width).toBe(600)
      view.resetWidth()
    })
    expect(onWidthChange).toHaveBeenLastCalledWith(448)
    expect(drawIn(<RecordViewResizeHandle />, { isResizable: false })).toBe("")
    expect(drawIn(<RecordViewResizeHandle />, { mode: "center" })).toBe("")
  })
})
