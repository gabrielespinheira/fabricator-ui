// The editor's look, as the engine takes it. The engine's stylesheet sits in no
// cascade layer, so it beats every Tailwind class: what it draws itself is
// styled here, from the `--code-editor-*` variables the style map sets, and what
// is ours to style (a component between two lines, a popup) is handed back to
// its own classes with `revert-layer`.

import type { Extension } from "@codemirror/state"
import { EditorView } from "@codemirror/view"

import { TOKEN_TAG } from "./code-editor-highlight"

/**
 * A length as it's laid out. On a phone the engine is laid out at twice the
 * size and drawn at half, so tapping into 14px code doesn't zoom the page.
 */
const zoomed = (length: string) =>
  `calc(${length} * var(--code-editor-zoom, 1))`

/** How much larger than it's drawn the engine is laid out: 2 on touch. */
function getZoom(element: HTMLElement) {
  const zoom = getComputedStyle(element).getPropertyValue("--code-editor-zoom")
  return Number.parseFloat(zoom) || 1
}

const COVERED = "--code-editor-covered"

/** Room kept beside the caret as it scrolls, so column 1 goes back to the edge. */
const SIDE_MARGIN = 24

const codeScrolling: Extension = [
  EditorView.cursorScrollMargin.of({ x: SIDE_MARGIN, y: 5 }),
  EditorView.coveredMargins.of((view) => {
    const covered = getCovered(view)
    if (covered === 0) return null
    const elt = getScroller(view)
    return { top: elt.getBoundingClientRect().top + covered, elt }
  }),
]

/**
 * How far a scroller is, and how much of it shows, in the pixels the engine
 * gives heights in: as drawn, not as laid out.
 */
function getScrolled(view: EditorView, scroller = getScroller(view)) {
  const { scrollTop, clientHeight } = scroller
  return { top: scrollTop * view.scaleY, height: clientHeight * view.scaleY }
}

/** What scrolls the code: two panes of a diff are scrolled by what holds them. */
const getScroller = (view: EditorView) =>
  view.dom.closest<HTMLElement>(".cm-mergeView") ?? view.scrollDOM

/** How much of the top a bar over the code covers, as drawn. */
function getCovered(view: EditorView) {
  const scroller = getScroller(view)
  const covered = scroller.style.getPropertyValue(COVERED)
  return (Number.parseFloat(covered) || 0) * view.scaleY
}

/**
 * Makes room over the first line for a bar that covers the top, so every line
 * scrolls clear of it. The code stays where it is, unless the caret would be
 * under the bar.
 */
function setCovered(view: EditorView, height: number) {
  const scroller = getScroller(view)
  const zoom = getZoom(view.dom)
  const before = getCovered(view) / view.scaleY
  const next = height * zoom
  if (next === before) return
  const caret = view.coordsAtPos(view.state.selection.main.head)
  const { top } = scroller.getBoundingClientRect()
  const isUnder =
    before === 0 && caret && caret.bottom > top && caret.top < top + height
  scroller.style.setProperty(COVERED, `${next}px`)
  if (!isUnder) scroller.scrollTop += next - before
  view.requestMeasure()
}

/** Scrolls a place in only when it's out of sight, and then to the middle. */
function scrollToPlace(
  view: EditorView,
  at: number,
  align?: "center" | "nearest" | "start" | "end"
) {
  const scrolled = getScrolled(view)
  const block = view.lineBlockAt(at)
  const top = block.top + view.documentPadding.top - scrolled.top
  const isInSight =
    top >= getCovered(view) && top + block.height <= scrolled.height
  return EditorView.scrollIntoView(at, {
    y: align ?? (isInSight ? "nearest" : "center"),
    xMargin: SIDE_MARGIN,
  })
}

/** Where the code starts, past the gutter or the room there is without one. */
function getTextLeft({ contentDOM }: EditorView) {
  const { paddingInlineStart } = getComputedStyle(contentDOM)
  return contentDOM.offsetLeft + Number.parseFloat(paddingInlineStart)
}

const density = (step: number) => zoomed(`var(--density-${step})`)
/** The feedback role's time, none under Reduce Motion. */
const FEEDBACK = "calc(var(--motion-feedback, 150ms) * var(--motion-scale, 1))"

/** Gives properties back to the classes on an element. */
const fromClasses = (...properties: string[]) =>
  Object.fromEntries(properties.map((name) => [name, "revert-layer"]))

const POPUP = {
  border: "revert-layer",
  ...fromClasses(
    "backgroundColor",
    "borderRadius",
    "boxShadow",
    "color",
    "fontFamily",
    "fontSize",
    "lineHeight",
    "padding",
    "maxWidth"
  ),
}

const codeEditorTheme: Extension = EditorView.theme({
  "&": {
    width: "100%",
    height: "100%",
    maxHeight: "inherit",
    color: "inherit",
    backgroundColor: "transparent",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "inherit",
    lineHeight: "inherit",
    fontVariantLigatures: "inherit",
    overscrollBehavior: "auto",
  },
  ".cm-content": {
    padding: `${density(12)} 0`,
    paddingTop: `calc(${density(12)} + var(${COVERED}, 0px))`,
    caretColor: "var(--foreground)",
  },
  "&.cm-code-bare .cm-content": { paddingInlineStart: density(16) },
  ".cm-line": { padding: "0", paddingInlineEnd: density(24) },
  // An empty line keeps the room a caret needs at its end.
  ".cm-dropCursor": {
    borderLeft: `${zoomed("2px")} solid var(--foreground)`,
    marginLeft: zoomed("-1px"),
  },
  // In a layer the engine already draws at the size it's seen.
  ".cm-cursor": {
    borderLeft: "2px solid var(--foreground)",
    marginLeft: "-1px",
  },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
    { background: "var(--code-editor-selection)" },
  // A page's own colour for selected text is for its own background.
  ".cm-content ::selection": { color: "currentcolor" },
  ".cm-selectionHandle": { backgroundColor: "var(--primary-mark)" },
  "&.cm-focused .cm-activeLine": {
    backgroundColor: "var(--code-editor-active-line)",
  },
  ".cm-activeLine": { backgroundColor: "transparent" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
  ".cm-selectionMatch": { backgroundColor: "transparent" },
  "&.cm-focused .cm-selectionMatch": {
    backgroundColor: "var(--code-editor-same-word)",
    borderRadius: "var(--radius-mark)",
  },
  ".cm-searchMatch": {
    backgroundColor: "var(--code-editor-match)",
    borderRadius: "var(--radius-mark)",
  },
  ".cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "var(--code-editor-match-active)",
  },
  // Its match is drawn already; the selection over it would dim the words.
  "&.cm-focused .cm-searchMatch .cm-selectionMatch": {
    backgroundColor: "transparent",
  },
  "&.cm-focused .cm-matchingBracket, .cm-matchingBracket": {
    backgroundColor: "var(--code-editor-bracket)",
    outline: "1px solid var(--code-editor-bracket-ring)",
    borderRadius: zoomed("2px"),
  },
  "&.cm-focused .cm-nonmatchingBracket, .cm-nonmatchingBracket": {
    backgroundColor: "transparent",
    color: "var(--destructive-text)",
  },

  // By how deep they are, in three colours the syntax already has.
  [`.cm-code-bracket-0, .cm-code-bracket-0 ${TOKEN_TAG}`]: {
    color: "var(--syntax-constant)",
  },
  [`.cm-code-bracket-1, .cm-code-bracket-1 ${TOKEN_TAG}`]: {
    color: "var(--syntax-keyword)",
  },
  [`.cm-code-bracket-2, .cm-code-bracket-2 ${TOKEN_TAG}`]: {
    color: "var(--syntax-function)",
  },

  // MARK: Gutters
  ".cm-gutters.cm-gutters-before": {
    border: "none",
    color: "var(--syntax-comment)",
    backgroundColor: "var(--code-editor-surface)",
    fontVariantNumeric: "tabular-nums",
    userSelect: "none",
  },
  ".cm-activeLineGutter": { backgroundColor: "transparent" },
  "&.cm-code-gutter-line.cm-focused .cm-activeLineGutter": {
    backgroundColor: "var(--code-editor-active-line)",
  },
  // The room around each is inside it, so a line's colour runs unbroken.
  ".cm-code-numbers .cm-gutterElement": {
    minWidth: `calc(2ch + ${density(16)})`,
    paddingInlineStart: density(16),
    textAlign: "end",
  },
  // Over a problem's colour, which is on the same cell.
  "&.cm-focused .cm-code-numbers .cm-gutterElement.cm-code-number-active": {
    color: "var(--foreground)",
  },
  // On the gutter, which is there before anything is in it.
  ".cm-code-changes": { width: zoomed("16px") },
  ".cm-code-changes .cm-gutterElement": {
    paddingInline: `${zoomed("6px")} ${zoomed("7px")}`,
  },
  // The arrow's own room does for the bar's.
  "&.cm-code-folding .cm-code-changes": { width: zoomed("12px") },
  "&.cm-code-folding .cm-code-changes .cm-gutterElement": {
    paddingInlineEnd: zoomed("3px"),
  },
  ".cm-code-change": { height: "100%", width: "100%" },
  ".cm-code-change[data-change=added]": {
    backgroundColor: "var(--success-mark)",
  },
  ".cm-code-change[data-change=changed]": {
    backgroundColor: "var(--info-mark)",
  },
  ".cm-code-change[data-change=removed]": {
    height: zoomed("4px"),
    borderRadius: "999px",
    backgroundColor: "var(--destructive-mark)",
  },
  ".cm-code-folds": { width: zoomed("16px") },
  ".cm-code-folds .cm-gutterElement": { paddingInlineEnd: zoomed("2px") },
  ".cm-code-fold": {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "1lh",
    cursor: "pointer",
    opacity: "0",
    transition: `opacity ${FEEDBACK}`,
  },
  ".cm-code-fold svg": {
    width: zoomed("12px"),
    height: zoomed("12px"),
    transition: `rotate ${FEEDBACK}`,
  },
  ".cm-code-fold[data-folded] svg": { rotate: "-90deg" },
  ".cm-gutters:hover .cm-code-fold, .cm-code-fold[data-folded]": {
    opacity: "1",
  },
  ".cm-code-fold:hover": { color: "var(--foreground)" },
  // A finger has no hover to show them with.
  "@media (hover: none)": {
    ".cm-code-fold, .cm-code-revert": { opacity: "1" },
  },
  ".cm-foldPlaceholder": {
    margin: "0 .25em",
    padding: "0 .4em",
    border: "none",
    borderRadius: "var(--radius-mark)",
    color: "var(--muted-foreground)",
    backgroundColor: "var(--code-editor-bracket)",
    cursor: "pointer",
  },

  // MARK: Guides
  // Each line draws its own, as deep as it is, so they cost nothing to scroll.
  ".cm-code-indent": {
    "--code-step": "calc(var(--code-unit) * 1ch)",
    backgroundImage:
      "linear-gradient(var(--code-editor-guide-active), var(--code-editor-guide-active)), repeating-linear-gradient(to right, var(--code-editor-guide) 0 1px, transparent 1px var(--code-step))",
    backgroundRepeat: "no-repeat",
    backgroundPosition:
      "calc(var(--code-active, -1) * var(--code-step)) 0, 0 0",
    backgroundSize:
      "1px 100%, calc(var(--code-indent) * var(--code-step) - 1px) 100%",
  },
  ".cm-code-indent:dir(rtl)": { backgroundImage: "none" },
  ".cm-code-rulers": {
    position: "absolute",
    insetBlock: "0",
    left: "0",
    pointerEvents: "none",
    zIndex: "-1",
  },
  ".cm-code-ruler": {
    position: "absolute",
    insetBlock: "0",
    width: "1px",
    backgroundColor: "var(--code-editor-guide)",
  },
  ".cm-code-space": {
    backgroundImage:
      "radial-gradient(circle at 50% 50%, var(--code-editor-whitespace) .07em, transparent .09em)",
  },
  ".cm-code-tab": {
    backgroundImage:
      "linear-gradient(var(--code-editor-whitespace), var(--code-editor-whitespace))",
    backgroundSize: "calc(100% - .4em) 1px",
    backgroundPosition: ".2em 50%",
    backgroundRepeat: "no-repeat",
  },

  // MARK: Sticky lines
  ".cm-code-sticky": {
    position: "absolute",
    insetInline: "0",
    top: "0",
    zIndex: "250",
    overflow: "hidden",
    backgroundColor: "var(--code-editor-surface)",
    boxShadow: "0 1px var(--code-editor-guide)",
  },
  ".cm-code-sticky-line": {
    display: "flex",
    height: "1lh",
    whiteSpace: "pre",
    cursor: "pointer",
  },
  ".cm-code-sticky-line:hover": {
    backgroundColor: "var(--code-editor-active-line)",
  },
  ".cm-code-sticky-number": {
    flexShrink: "0",
    boxSizing: "border-box",
    paddingInlineStart: density(16),
    textAlign: "end",
    color: "var(--syntax-comment)",
    fontVariantNumeric: "tabular-nums",
  },

  // MARK: Diff
  // File Diff's colours: a tint for the line, the same again for the words.
  "& .cm-line.cm-code-added, & .cm-code-drawn.cm-code-added, & .cm-gutterElement.cm-code-added":
    { backgroundColor: "color-mix(in oklab, var(--success) 12%, transparent)" },
  "& .cm-line.cm-code-removed, & .cm-code-drawn.cm-code-removed, & .cm-gutterElement.cm-code-removed":
    {
      backgroundColor:
        "color-mix(in oklab, var(--destructive) 12%, transparent)",
    },
  ".cm-gutterElement.cm-code-added": { color: "var(--success-text)" },
  ".cm-gutterElement.cm-code-removed": { color: "var(--destructive-text)" },
  ".cm-code-word": {
    borderRadius: "var(--radius-mark)",
    boxDecorationBreak: "clone",
  },
  ".cm-code-added .cm-code-word": {
    backgroundColor: "color-mix(in oklab, var(--success) 12%, transparent)",
  },
  ".cm-code-removed .cm-code-word": {
    backgroundColor: "color-mix(in oklab, var(--destructive) 12%, transparent)",
  },
  ".cm-code-drawn": { paddingInlineEnd: density(24) },
  ".cm-code-more": { color: "var(--muted-foreground)" },
  ".cm-code-signs .cm-gutterElement": {
    width: zoomed("20px"),
    textAlign: "center",
  },
  ".cm-code-reverts .cm-gutterElement": { width: zoomed("20px") },
  ".cm-code-revert": {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "1lh",
    color: "var(--syntax-comment)",
    cursor: "pointer",
    opacity: "0",
    transition: `opacity ${FEEDBACK}`,
  },
  ".cm-code-revert svg": { width: zoomed("12px"), height: zoomed("12px") },
  ".cm-gutters:hover .cm-code-revert": { opacity: "1" },
  ".cm-code-revert:hover": { color: "var(--foreground)" },
  "&.cm-merge-b": {
    borderInlineStart: "1px solid var(--code-editor-guide)",
  },
  // Room beside lines the other side has and this one doesn't.
  ".cm-mergeSpacer, .cm-gutterElement.cm-code-blank": {
    backgroundColor: "var(--code-editor-active-line)",
  },

  // MARK: Marks between and on lines
  ".cm-code-line-mark": { backgroundColor: "var(--code-tone-fill)" },
  ".cm-code-line-mark.cm-activeLine": {
    backgroundColor: "var(--code-tone-fill)",
  },
  "[data-tone=info]": {
    "--code-tone-fill": "color-mix(in oklab, var(--info) 12%, transparent)",
    "--code-tone": "var(--info-mark)",
  },
  "[data-tone=success]": {
    "--code-tone-fill": "color-mix(in oklab, var(--success) 12%, transparent)",
    "--code-tone": "var(--success-mark)",
  },
  "[data-tone=warning]": {
    "--code-tone-fill": "color-mix(in oklab, var(--warning) 11%, transparent)",
    "--code-tone": "var(--warning-mark)",
  },
  "[data-tone=destructive]": {
    "--code-tone-fill":
      "color-mix(in oklab, var(--destructive) 12%, transparent)",
    "--code-tone": "var(--destructive-mark)",
  },
  "[data-tone=neutral]": {
    "--code-tone-fill": "var(--code-editor-active-line)",
    "--code-tone": "var(--muted-foreground)",
  },
  ".cm-code-conflict-marker": {
    color: "var(--muted-foreground)",
    backgroundColor: "var(--code-editor-active-line)",
  },
  [`.cm-code-conflict-marker ${TOKEN_TAG}`]: { color: "inherit" },
  ".cm-code-text-mark": {
    backgroundColor: "var(--code-tone-fill)",
    borderRadius: "var(--radius-mark)",
  },
  ".cm-code-flash": { animation: "cm-code-flash 1.2s ease-out" },
  "@keyframes cm-code-flash": {
    from: { backgroundColor: "var(--code-editor-match-active)" },
  },
  // A component between two lines: its own font, size and direction, as on any
  // page.
  ".cm-code-widget": {
    boxSizing: "border-box",
    direction: "var(--code-editor-direction, ltr)",
    zoom: "var(--code-editor-zoom, 1)",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--type-base-size)",
    fontWeight: "400",
    lineHeight: "var(--type-base-leading)",
    letterSpacing: "normal",
    fontFeatureSettings: "normal",
    fontVariationSettings: "normal",
    whiteSpace: "normal",
    cursor: "auto",
  },

  // Under the code. Stuck to the page's edge, one would land in the middle of an
  // editor laid out at twice the size it shows.
  ".cm-panels": { position: "static" },

  // MARK: Agents
  ".cm-code-suggestion": {
    color: "var(--muted-foreground)",
    whiteSpace: "inherit",
    cursor: "pointer",
  },
  "span.cm-code-suggestion": { whiteSpace: "pre-wrap" },
  ".cm-code-author": {
    position: "relative",
    borderInlineStart: `${zoomed("2px")} solid var(--primary-mark)`,
    marginInlineStart: zoomed("-2px"),
  },
  ".cm-code-author-name": {
    position: "absolute",
    insetInlineStart: zoomed("-2px"),
    bottom: "100%",
    zIndex: "1",
    padding: `0 ${zoomed("4px")}`,
    borderRadius: zoomed("3px"),
    backgroundColor: "var(--primary)",
    color: "var(--primary-foreground)",
    fontFamily: "var(--font-sans)",
    fontSize: zoomed("var(--type-sm-size)"),
    fontWeight: "500",
    lineHeight: zoomed("var(--type-sm-leading)"),
    whiteSpace: "nowrap",
    pointerEvents: "none",
  },
  ".cm-code-author[data-side=below] .cm-code-author-name": {
    bottom: "auto",
    top: "100%",
  },

  // MARK: Problems
  // A line of the text's own, so it's as thin at every size.
  ".cm-lintRange": {
    paddingBottom: "0",
    backgroundImage: "none",
    textDecoration: "underline wavy var(--code-problem) 1px",
    textUnderlineOffset: ".25em",
    textDecorationSkipInk: "none",
  },
  ".cm-lintRange-error, .cm-lintPoint-error, .cm-diagnostic-error": {
    "--code-problem": "var(--destructive-mark)",
  },
  ".cm-lintRange-warning, .cm-lintPoint-warning, .cm-diagnostic-warning": {
    "--code-problem": "var(--warning-mark)",
  },
  ".cm-lintRange-info, .cm-lintPoint-info, .cm-diagnostic-info": {
    "--code-problem": "var(--info-mark)",
  },
  ".cm-lintRange-hint, .cm-lintPoint-hint, .cm-diagnostic-hint": {
    "--code-problem": "var(--muted-foreground)",
  },
  ".cm-lintRange-active": {
    backgroundColor: "var(--code-editor-bracket)",
    textDecoration: "inherit",
  },
  ".cm-lintPoint::after": { borderBottomColor: "var(--code-problem)" },
  ".cm-code-numbers .cm-gutterElement.cm-code-problem-error": {
    color: "var(--destructive-text)",
  },
  ".cm-code-numbers .cm-gutterElement.cm-code-problem-warning": {
    color: "var(--warning-text)",
  },
  ".cm-tooltip-lint": { listStyle: "none" },
  // The message, who says so, then what can be done, all past the dot.
  ".cm-diagnostic": {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    margin: "0",
    padding: "var(--density-4) var(--density-8)",
    paddingInlineStart: "calc(6px + var(--density-16))",
    border: "none",
  },
  ".cm-diagnostic::before": {
    content: '""',
    position: "absolute",
    top: "calc(var(--density-4) + (1lh - 6px) / 2)",
    insetInlineStart: "var(--density-8)",
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    backgroundColor: "var(--code-problem)",
  },
  ".cm-diagnosticSource": {
    color: "var(--muted-foreground)",
    fontSize: "inherit",
    opacity: "1",
  },
  ".cm-diagnosticAction": {
    order: "1",
    margin: "var(--density-4) 0",
    padding: "var(--density-2) var(--density-8)",
    borderRadius: "var(--radius-mark)",
    backgroundColor: "var(--active)",
    color: "inherit",
    fontWeight: "500",
  },

  // MARK: Popups
  ".cm-tooltip": { zIndex: "500", ...POPUP },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": {
    fontFamily: "revert-layer",
    maxHeight: "revert-layer",
    minWidth: "revert-layer",
    maxWidth: "revert-layer",
    padding: "revert-layer",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": {
    padding: "revert-layer",
    lineHeight: "revert-layer",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": {
    background: "var(--active)",
    color: "var(--foreground)",
  },
  ".cm-completionMatchedText": {
    textDecoration: "none",
    color: "var(--foreground)",
    fontWeight: "700",
  },
  ".cm-completionDetail": {
    fontStyle: "normal",
    color: "var(--muted-foreground)",
  },
  ".cm-tooltip.cm-completionInfo": POPUP,
  "& .cm-tooltip-section:not(:first-child)": {
    borderTop: "1px solid var(--border)",
  },
  ".cm-snippetField": { backgroundColor: "var(--code-editor-bracket)" },
  // The search panel is an empty one, for the engine; an extension's shows. Not
  // hidden: the engine keeps clear of a panel by where it measures it.
  ".cm-panels.cm-panels-bottom, .cm-panels.cm-panels-top": {
    border: "none",
    color: "inherit",
    backgroundColor: "transparent",
  },

  // MARK: Forced colours
  // Fills go there, so what only a fill said takes an outline, or keeps its
  // own colour where it's a mark beside the words. No `&` in here: it would
  // stand for the query.
  "@media (forced-colors: active)": {
    ".cm-code-change, .cm-diagnostic::before": { forcedColorAdjust: "none" },
    ".cm-searchMatch, .cm-code-text-mark, .cm-tooltip": {
      outline: "1px solid CanvasText",
    },
    ".cm-searchMatch.cm-searchMatch-selected, .cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]":
      { outline: "2px solid Highlight", outlineOffset: "-1px" },
    ".cm-code-line-mark": {
      outline: "1px dotted CanvasText",
      outlineOffset: "-1px",
    },
    // A diff's lines have their signs. A proposal's old ones only a number.
    ".cm-scroller:not(:has(.cm-code-signs)) .cm-line.cm-code-removed": {
      textDecoration: "line-through",
    },
  },
})

export {
  codeEditorTheme,
  codeScrolling,
  density,
  fromClasses,
  getTextLeft,
  getScrolled,
  getScroller,
  getZoom,
  POPUP,
  scrollToPlace,
  setCovered,
  zoomed,
}
