"use client"

// Whether the page should spare the connection, read once for the whole page:
// what the app or its server says in `data-network` on <html>, else the
// visitor's data saver and connection speed. Components ask here before they
// fetch something nobody asked for yet.
import * as React from "react"

export type NetworkMode = "auto" | "full" | "lite"

export type NetworkPolicy = {
  /** Fetch only what someone asks for: no preload, no autoplay. */
  lite: boolean
  /** The visitor turned on their browser's data saver. */
  saveData: boolean
  /** `4g`, `3g`, `2g` or `slow-2g` where the browser says (Chromium). */
  effectiveType: string | undefined
}

type Connection = {
  saveData?: boolean
  effectiveType?: string
  addEventListener?: (type: "change", listener: () => void) => void
  removeEventListener?: (type: "change", listener: () => void) => void
}

const SERVER_NETWORK: NetworkPolicy = {
  lite: false,
  saveData: false,
  effectiveType: undefined,
}

const SLOW_TYPES = ["slow-2g", "2g", "3g"]

function getConnection() {
  if (typeof navigator === "undefined") return undefined
  return (navigator as Navigator & { connection?: Connection }).connection
}

/** Calls with the connection now and on every change, where the browser has one. */
export function subscribeToConnection(
  listener: (connection: Connection) => void
) {
  const connection = getConnection()
  if (!connection) return () => {}
  const run = () => listener(connection)
  run()
  connection.addEventListener?.("change", run)
  return () => connection.removeEventListener?.("change", run)
}

/** What the connection alone asks for, whatever the page says. */
export function isConnectionLite(connection: Connection | undefined) {
  if (!connection) return false
  return (
    connection.saveData === true ||
    SLOW_TYPES.includes(connection.effectiveType ?? "")
  )
}

function readNetwork(): NetworkPolicy {
  const connection = getConnection()
  const mode = document.documentElement.getAttribute("data-network")
  return {
    lite: mode ? mode === "lite" : isConnectionLite(connection),
    saveData: connection?.saveData === true,
    effectiveType: connection?.effectiveType,
  }
}

let network: NetworkPolicy | null = null
let stopWatching: (() => void) | null = null
const listeners = new Set<() => void>()

function refresh() {
  const next = readNetwork()
  if (
    network &&
    network.lite === next.lite &&
    network.saveData === next.saveData &&
    network.effectiveType === next.effectiveType
  )
    return
  network = next
  for (const listener of [...listeners]) listener()
}

function watch() {
  const connection = getConnection()
  connection?.addEventListener?.("change", refresh)
  const root = new MutationObserver(refresh)
  root.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-network"],
  })
  return () => {
    connection?.removeEventListener?.("change", refresh)
    root.disconnect()
  }
}

/** The page's network policy now. Without a subscriber it is read afresh. */
export function getNetwork(): NetworkPolicy {
  if (typeof document === "undefined") return SERVER_NETWORK
  if (!stopWatching || !network) return readNetwork()
  return network
}

/** Calls back when the policy changes. One set of listeners serves the page. */
export function subscribeToNetwork(listener: () => void) {
  listeners.add(listener)
  if (!stopWatching) {
    network = readNetwork()
    stopWatching = watch()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    stopWatching?.()
    stopWatching = null
    network = null
  }
}

function getSnapshot() {
  network ??= readNetwork()
  return network
}

const getServerSnapshot = () => SERVER_NETWORK

/** The page's network policy; renders again when it changes. */
export function useNetwork(): NetworkPolicy {
  return React.useSyncExternalStore(
    subscribeToNetwork,
    getSnapshot,
    getServerSnapshot
  )
}
