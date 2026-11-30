"use client"

import * as React from "react"

import { type ShowcaseSlug } from "../_lib/showcases"

type ShowcaseModule = Record<string, unknown>

// Loaded only when a card nears the view, like the gallery's other demos.
const LOADERS: Record<ShowcaseSlug, () => Promise<ShowcaseModule>> = {
  "area-chart": () => import("./area-chart"),
  avatar: () => import("./avatar"),
  "bar-chart": () => import("./bar-chart"),
  blueprint: () => import("./blueprint"),
  "bump-chart": () => import("./bump-chart"),
  button: () => import("./button"),
  "candlestick-chart": () => import("./candlestick-chart"),
  "composition-chart": () => import("./composition-chart"),
  "donut-chart": () => import("./donut-chart"),
  "funnel-chart": () => import("./funnel-chart"),
  "heat-calendar": () => import("./heat-calendar"),
  kbd: () => import("./kbd"),
  label: () => import("./label"),
  "line-chart": () => import("./line-chart"),
  "pie-chart": () => import("./pie-chart"),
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
  toggle: () => import("./toggle"),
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
