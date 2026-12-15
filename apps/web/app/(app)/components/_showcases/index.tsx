"use client"

import * as React from "react"

import { type ShowcaseSlug } from "../_lib/showcases"

type ShowcaseModule = Record<string, unknown>

// Loaded only when a card nears the view, like the gallery's other demos.
const LOADERS: Record<ShowcaseSlug, () => Promise<ShowcaseModule>> = {
  "area-chart": () => import("./area-chart"),
  avatar: () => import("./avatar"),
  badge: () => import("./badge"),
  "bar-chart": () => import("./bar-chart"),
  "bump-chart": () => import("./bump-chart"),
  button: () => import("./button"),
  "candlestick-chart": () => import("./candlestick-chart"),
  canvas: () => import("./canvas"),
  card: () => import("./card"),
  carousel: () => import("./carousel"),
  "composition-chart": () => import("./composition-chart"),
  delta: () => import("./delta"),
  "donut-chart": () => import("./donut-chart"),
  editor: () => import("./editor"),
  "funnel-chart": () => import("./funnel-chart"),
  "heat-calendar": () => import("./heat-calendar"),
  "hover-card": () => import("./hover-card"),
  "input-otp": () => import("./input-otp"),
  "instrument-dial": () => import("./instrument-dial"),
  kbd: () => import("./kbd"),
  label: () => import("./label"),
  "line-chart": () => import("./line-chart"),
  "password-strength": () => import("./password-strength"),
  "pie-chart": () => import("./pie-chart"),
  "preview-rail": () => import("./preview-rail"),
  progress: () => import("./progress"),
  "radar-chart": () => import("./radar-chart"),
  "radial-chart": () => import("./radial-chart"),
  rating: () => import("./rating"),
  "sankey-chart": () => import("./sankey-chart"),
  skeleton: () => import("./skeleton"),
  slider: () => import("./slider"),
  spinner: () => import("./spinner"),
  "status-bar": () => import("./status-bar"),
  switch: () => import("./switch"),
  "text-motion": () => import("./text-motion"),
  textarea: () => import("./textarea"),
  toggle: () => import("./toggle"),
  tooltip: () => import("./tooltip"),
  treemap: () => import("./treemap"),
}

function isComponent(value: unknown): value is React.ComponentType {
  return typeof value === "function"
}

class ShowcaseExportError extends Error {
  constructor() {
    super("A showcase module exports no `…Showcase` component.")
    this.name = "ShowcaseExportError"
  }
}

/** Each showcase file exports one component named `…Showcase`. */
function pickShowcase(module: ShowcaseModule) {
  const component = Object.entries(module).find(([name]) =>
    name.endsWith("Showcase")
  )?.[1]
  if (!isComponent(component)) throw new ShowcaseExportError()
  return component
}

export const SHOWCASES = Object.fromEntries(
  Object.entries(LOADERS).map(([slug, load]) => [
    slug,
    React.lazy(async () => ({ default: pickShowcase(await load()) })),
  ])
) satisfies Record<string, React.LazyExoticComponent<React.ComponentType>>
