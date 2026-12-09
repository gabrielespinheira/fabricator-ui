# Instrument Dial, Particle Chart, Signal Map: plan

Status: in progress (2026-12-08). Three Fabricator-only charts in the **Charts** group, on the web (one shared source for Base UI, Radix and React Aria) and React Native, each drawn from a pure shared model. The feel follows three React Bits Pro references (Instrument Dial, Particle Chart, Signal Map, read 2026-12-08); the code, API, colour, motion and density are Fabricator's. Nothing is copied from their source.

This reverses two lines of [`charts.md`](charts.md) §2 "Out": gauges with needles and maps. That plan gains a dated note.

## 1. Decisions

| #   | Decision      | Pick                                                                                                                                                                                                                                                |
| --- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Names         | `instrument-dial` (`InstrumentDial`), `particle-chart` (`ParticleChart`), `signal-map` (`SignalMap`). None is in upstream's catalog                                                                                                                 |
| D2  | Group         | Charts, after `radial-chart` (dial), `bar-chart` (particles) and `sankey-chart` (map)                                                                                                                                                               |
| D3  | Engine        | Our own models on the chart kit (`chart-model.ts`), no new runtime dependency. The needle uses `spring-model.ts`; grains and signals are closed-form in time (no free physics), so a frame is a pure function of the clock and both platforms match |
| D4  | Web renderer  | Dial and map: SVG, with every per-frame layer as a handful of paths (ticks in opacity buckets, land as one path). Particles: canvas 2D for grains (thousands per chart), HTML for labels                                                            |
| D5  | Native        | `react-native-svg`, the same path layers. Grains: one path per bar plus one for grains in flight, with a coarser grain spacing than the web so the JS thread keeps up                                                                               |
| D6  | Colour        | Lit ticks, grains and signals take a chart paint (`chart-series-1` by default, `config[name].color` per dial or bar, `color` on the map). Tracks and land are neutrals (`muted-foreground` at low opacity). No `theme` or hex props                 |
| D7  | Motion        | No millisecond props. Needle: the `trail` spring (overshoots and settles). Pours and transfers: the `reveal` and `move` roles. Signal flight: the `reveal` role, longer routes take longer. Reduce Motion and `off` draw at rest, fades only        |
| D8  | Land data     | Natural Earth 110m land (public domain), rasterised once into a run-length mask at 1° (`signal-map-land.ts`), committed with the script that made it. About 4 kB                                                                                    |
| D9  | Accessibility | Dial: each dial is a `meter` (native `progressbar`) with its value text. Particles and map: the kit's inspector and hidden table, as every chart                                                                                                    |
| D10 | Composition   | Particle Chart takes one `data`; switching series, autoplay and the total are composed outside (a Toggle Group and a card value), as the other charts compose. Signal Map exposes `send` and `burst` through `actionsRef` (Base UI's name)          |

## 2. API

```ts
// Instrument Dial: one dial per row.
type InstrumentDialProps<TDatum> = {
  data: TDatum[]
  label: string
  nameKey?: string
  valueKey?: string // "name", "value"
  min?: number
  max?: number // 0, 100
  minKey?: string
  maxKey?: string // per-row scale
  config?: ChartConfig // label and colour per dial
  shape?: "arc" | "full" | "half" // 270°, 360°, 180°
  ticks?: number
  majorEvery?: number // by shape: 101/10, 60/5, 51/10
  numerals?: boolean // false
  needle?: boolean // true
  trail?: number // 0.55: lit ticks fade toward the start
  stepped?: boolean // false: needle ratchets tick to tick
  live?: boolean // false: readings drift ±2% of the scale
  formatValue?
  animate?
  loading?
  empty?
}

// Particle Chart: bars of sand.
type ParticleChartProps<TDatum> = {
  data: TDatum[]
  label: string
  nameKey?: string
  valueKey?: string
  max?: number
  config?: ChartConfig // colour per bar; one hue by default
  grain?: "circle" | "square" // "circle"
  pour?: "stream" | "rain" // "stream"
  track?: boolean // true: the empty glass in faint grains
  values?: boolean // true: values over the piles
  interactive?: boolean // true: slosh on move, burst on press
  formatValue?
  animate?
  loading?
  empty?
  onActiveChange?
}

// Signal Map: a dotted world with signals between points.
type SignalMapProps = {
  points: {
    id: string
    label: string
    lat: number
    lng: number
    value?: number
  }[]
  routes?: [string, string][] // any pair when unset
  label: string
  projection?: "miller" | "equirectangular" | "natural"
  density?: number // 150 dots across, never closer than 3px
  grid?: "hex" | "square"
  dotShape?: "circle" | "square"
  ocean?: boolean
  markers?: boolean
  trace?: boolean
  ripple?: boolean
  labels?: "hover" | "always" | "none"
  autoplay?: boolean
  rate?: number // signals per second, 1.2
  interactive?: boolean // pointing labels, pressing bursts
  color?: ChartColor // "chart-series-1"
  actionsRef?: Ref<{
    send(from: string, to: string): void
    burst(from: string): void
  }>
  formatValue?
}
```

## 3. Files

Per chart, as [`charts.md`](charts.md) §10: model and test in `shared/lib/chart-<form>-model.ts`, web source in `shared/ui/<item>.tsx`, style map `styles/fabricator/<item>.css`, item in `registry/fabricator/registry.ts`, demos `examples/{base,radix,aria}/<item>-*.tsx`, docs `content/docs/components/{base,radix,aria}/<item>.mdx` and `meta.json`, native `registry/native/ui/<item>.tsx`, `styles/native/<item>.css`, `items/charts.ts`, `examples/native/<item>-example.tsx`; `GROUP_BY_SLUG`, the homepage catalog, `skills/fabricator/components.md`, DESIGN.md's chart choice, the unreleased changelog.

## 4. States and edge cases

- **Empty:** no rows: `ChartEmpty` with the `empty` content. Signal Map has no `empty`: with no points it is still a map of the world, with nothing to inspect. A dial row without a value draws its scale with no needle and "–".
- **Out of range:** a dial value under `min` or over `max` pins the needle at the end; the readout and meter keep the real value. A bar over `max` fills its glass; its label keeps the value.
- **Loading:** dims the last drawing (`cn-chart-plot`), `aria-busy`.
- **Data change mid-animation:** the needle retargets its spring with its velocity; grains in flight land where they were going and the next transfer starts from the drawn counts; signals in flight finish.
- **Unknown route ids:** `SignalMapRouteError` (typed), as Sankey's layout errors.
- **Off screen:** autoplay, live drift and the frame loops stop while the chart isn't visible, and while the tab is hidden.
- **Reduce Motion / `off` / `animate={false}`:** dials rest on their value, piles are drawn full, no signals fly (routes trace and fade); the plot fades in once.
- **Narrow containers:** dials wrap and shrink to a floor; bars narrower than six grains drop their labels to the table; the map keeps its aspect and thins its dots to the 3px floor.
- **Long names and big numbers:** labels truncate with the full text in the table; values never truncate.

## 5. Verification

Models first (Vitest). Web: each demo in the running site, light and dark, keyboard only, phone and desktop widths, axe. Native: `registry:native --check`, `native:parity`, the demo on the iOS Simulator. `bun run check`, `bun run test`, a full `bun run registry:build`.
