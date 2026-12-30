"use client"

// The language components speak: a locale for dates and numbers, and the words
// each one shows or says. Every component owns its English; an app replaces
// any part of it for everything below `FabricatorRoot` or `LocaleProvider`,
// or on one component with its own `locale` and `labels`.
import * as React from "react"

/** Fixed, not the browser's, so a server and a browser draw the same text. */
const DEFAULT_LOCALE = "en-US"

/** One component's words in another language, from `translate`. */
type LabelSet = { defaults: object; labels: object }

/** Replaces a component's words: `translate(KANBAN_LABELS, { addCard: "…" })`. */
function translate<Labels extends object>(
  defaults: Labels,
  labels: Partial<Labels>
): LabelSet {
  return { defaults, labels }
}

type LocaleValue = {
  /** Unset until a root or a provider sets one. */
  locale: string | undefined
  sets: readonly LabelSet[]
}

const NO_SETS: readonly LabelSet[] = []

const LocaleContext = React.createContext<LocaleValue>({
  locale: undefined,
  sets: NO_SETS,
})

type LocaleProviderProps = {
  /** A BCP 47 tag, for dates, numbers and times. */
  locale?: string
  /** Words by component, from `translate`. A later set wins over an earlier one. */
  labels?: readonly LabelSet[]
  children?: React.ReactNode
}

/** Sets the language of everything inside it. One inside another adds to it. */
function LocaleProvider({
  locale: own,
  labels = NO_SETS,
  children,
}: LocaleProviderProps) {
  const parent = React.useContext(LocaleContext)
  const locale = own ?? parent.locale
  const [steady] = React.useState(createSteadySets)
  const value = React.useMemo(
    () => ({
      locale,
      sets:
        labels.length > 0 ? [...parent.sets, ...steady(labels)] : parent.sets,
    }),
    [labels, locale, parent.sets, steady]
  )
  return React.createElement(LocaleContext.Provider, { value }, children)
}

/** The language around a component, to carry where the React tree ends. */
function useLocaleScope(): LocaleValue {
  return React.useContext(LocaleContext)
}

/** Sets a language read elsewhere, as a React Native portal does. */
function LocaleScope({
  value,
  children,
}: {
  value: LocaleValue
  children?: React.ReactNode
}) {
  return React.createElement(LocaleContext.Provider, { value }, children)
}

/** A component's `locale` prop, else the root's, else `en-US`. */
function useLocale(own?: string): string {
  const { locale } = React.useContext(LocaleContext)
  return own ?? locale ?? DEFAULT_LOCALE
}

/** The locale an app set around a component, or nothing. */
function useProvidedLocale(): string | undefined {
  return React.useContext(LocaleContext).locale
}

/** The words an app changed: the root's, then the component's own over them. */
function getChangedLabels(
  defaults: object,
  sets: readonly LabelSet[],
  own: object | undefined
): object | undefined {
  const layers = sets
    .filter((set) => set.defaults === defaults)
    .map(({ labels }) => labels)
  if (own) layers.push(own)
  if (layers.length === 0) return undefined
  const entries = layers.flatMap((layer) =>
    Object.entries(layer).filter(([, label]) => label !== undefined)
  )
  return Object.fromEntries(entries)
}

function mergeLabels<Labels extends object>(
  defaults: Labels,
  sets: readonly LabelSet[],
  own: Partial<Labels> | undefined
): Labels {
  const changed = getChangedLabels(defaults, sets, own)
  return changed ? { ...defaults, ...changed } : defaults
}

type Words = Record<string, unknown>

/** Whether two sets show the same words. A function stands for the one before it. */
function isSameWords(a: Words, b: Words) {
  const keys = Object.keys(b)
  return (
    keys.length === Object.keys(a).length &&
    keys.every(
      (key) =>
        a[key] === b[key] ||
        (typeof a[key] === "function" && typeof b[key] === "function")
    )
  )
}

/**
 * One object while the words stay the same, so labels written inline draw
 * nothing again. A label that is a function runs its latest version.
 */
function createSteadyLabels<Labels extends object>() {
  let latest: Words = {}
  let source: Words = {}
  let shown: Labels | undefined
  return (next: Labels): Labels => {
    latest = Object.fromEntries(Object.entries(next))
    if (shown && isSameWords(source, latest)) return shown
    source = latest
    const steady = Object.entries(source).map(([key, label]) => [
      key,
      typeof label === "function"
        ? (...values: unknown[]) => {
            const current = latest[key]
            return typeof current === "function" ? current(...values) : current
          }
        : label,
    ])
    const labels: Labels = { ...next, ...Object.fromEntries(steady) }
    shown = labels
    return labels
  }
}

/** A provider's sets, the same objects while their words stay the same. */
function createSteadySets() {
  let known: { defaults: object; steady: (next: object) => object }[] = []
  let shown: readonly LabelSet[] = NO_SETS
  return (next: readonly LabelSet[]): readonly LabelSet[] => {
    known = next.map(({ defaults }, index) => {
      const before = known[index]
      return before?.defaults === defaults
        ? before
        : { defaults, steady: createSteadyLabels<object>() }
    })
    const sets = next.map((set, index) => ({
      defaults: set.defaults,
      labels: known[index]?.steady(set.labels) ?? set.labels,
    }))
    const isSame =
      sets.length === shown.length &&
      sets.every((set, index) => set.labels === shown[index]?.labels)
    if (!isSame) shown = sets
    return shown
  }
}

// What a provider makes of each component's words, once for all of them: a
// calendar can hold hundreds of chips that read the same labels.
const mergedLabels = new WeakMap<readonly LabelSet[], Map<object, object>>()

function getProvidedLabels<Labels extends object>(
  defaults: Labels,
  sets: readonly LabelSet[]
): Labels {
  if (sets.length === 0) return defaults
  let known = mergedLabels.get(sets)
  if (!known) {
    known = new Map()
    mergedLabels.set(sets, known)
  }
  let labels = known.get(defaults)
  if (!labels) {
    labels = mergeLabels(defaults, sets, undefined)
    known.set(defaults, labels)
  }
  // Only ever stored under the defaults it was made from.
  return labels as Labels
}

/** A component's words: its English, the root's language, then its own `labels`. */
function useLabels<Labels extends object>(
  defaults: Labels,
  own?: Partial<Labels>
): Labels {
  const { sets } = React.useContext(LocaleContext)
  const [steady] = React.useState(() => createSteadyLabels<Labels>())
  return React.useMemo(
    () =>
      own
        ? steady(mergeLabels(defaults, sets, own))
        : getProvidedLabels(defaults, sets),
    [defaults, own, sets, steady]
  )
}

/**
 * Only the words an app changed, for a component that has more layers of its
 * own under them, as Canvas has its kits'.
 */
function useChangedLabels<Labels extends object>(
  defaults: Labels,
  own?: Partial<Labels>
): Partial<Labels> | undefined {
  const { sets } = React.useContext(LocaleContext)
  return React.useMemo(
    // Only ever words of `defaults`: `translate` takes no others.
    () => getChangedLabels(defaults, sets, own) as Partial<Labels> | undefined,
    [defaults, own, sets]
  )
}

// TypeScript 6 types Intl.Locale#getWeekInfo and TypeScript 5 doesn't, so
// projects on either compile.
type WeekInfoLocale = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number }
}

// CLDR's first days, for the engines that can't say: Hermes has no
// `Intl.Locale`, and Firefox no `getWeekInfo`. Every other region starts on
// Monday. A tag without a region gets its language's largest one.
const SUNDAY_REGIONS =
  "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW".split(
    " "
  )
const SATURDAY_REGIONS = "AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" ")
const LANGUAGE_REGIONS: Record<string, string> = {
  am: "ET",
  ar: "EG",
  bn: "BD",
  en: "US",
  fa: "IR",
  he: "IL",
  hi: "IN",
  id: "ID",
  ja: "JP",
  km: "KH",
  ko: "KR",
  ne: "NP",
  pt: "BR",
  th: "TH",
  ur: "PK",
}

/** The day a tag's week starts on, 0 for Sunday. */
function getWeekStart(tag: string): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  if (typeof Intl.Locale === "function") {
    const locale: WeekInfoLocale = new Intl.Locale(tag)
    const firstDay = locale.getWeekInfo?.().firstDay
    if (firstDay !== undefined) return (firstDay % 7) as 0 | 1 | 6
  }
  const region =
    /-([A-Za-z]{2})\b/.exec(tag)?.[1]?.toUpperCase() ??
    LANGUAGE_REGIONS[tag.toLowerCase()] ??
    ""
  if (SUNDAY_REGIONS.includes(region)) return 0
  return SATURDAY_REGIONS.includes(region) ? 6 : 1
}

export {
  getWeekStart,
  DEFAULT_LOCALE,
  getProvidedLabels,
  LocaleProvider,
  LocaleScope,
  translate,
  useChangedLabels,
  useLabels,
  useLocale,
  useLocaleScope,
  useProvidedLocale,
  type LabelSet,
  type LocaleProviderProps,
}
