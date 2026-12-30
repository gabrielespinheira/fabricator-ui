"use client"

import * as React from "react"

const MINUTE = 60_000

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, MINUTE / 6)
  return () => window.clearInterval(timer)
}

const getMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE
const getServerMinute = () => undefined

/** The current minute; nothing on the server, whose clock differs. */
export function useRoomBookingNow(): Date | undefined {
  const minute = React.useSyncExternalStore<number | undefined>(
    subscribe,
    getMinute,
    getServerMinute
  )
  return React.useMemo(
    () => (minute === undefined ? undefined : new Date(minute)),
    [minute]
  )
}
