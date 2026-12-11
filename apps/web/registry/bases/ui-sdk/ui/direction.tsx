"use client"

import * as React from "react"

type TextDirection = "ltr" | "rtl"

// Base UI's API (contract 1). UI SDK reads the text direction from the page,
// its `dir` attribute or CSS, so the provider only answers useDirection.
const DirectionContext = React.createContext<TextDirection>("ltr")

function DirectionProvider({
  direction = "ltr",
  children,
}: {
  direction?: TextDirection
  children?: React.ReactNode
}) {
  return <DirectionContext value={direction}>{children}</DirectionContext>
}

function useDirection() {
  return React.use(DirectionContext)
}

export { DirectionProvider, useDirection }
