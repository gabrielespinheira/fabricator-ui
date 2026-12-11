"use client"

import * as React from "react"

import type { DocsBase } from "@/lib/component-page"
import { useDocsBase } from "@/hooks/use-docs-base"
import { FramePreview } from "@/components/fabricator/frame-preview"

type DemoMap = Record<string, React.ComponentType | undefined>

// The UI SDK demos load once, the first time a reader picks UI SDK, so a page
// read on Base UI never downloads them.
let uiSdkDemos: Promise<DemoMap> | null = null

function loadUiSdkDemos() {
  uiSdkDemos ??=
    import("@/examples/__components__/ui-sdk-fabricator.client").then(
      (module): DemoMap => module.Components
    )
  return uiSdkDemos
}

/**
 * A docs preview on the base ?base= names. The Base UI demo is server-rendered
 * and hydrates as usual; picking UI SDK swaps in the same demo built on UI SDK.
 */
export function BasePreview({
  name,
  children,
}: {
  name: string
  children: React.ReactNode
}) {
  const [base, setBase] = React.useState<DocsBase>("base")

  return (
    <>
      {/* Reading the URL renders on the client only, so it sits in a boundary
          of its own and the demo beside it keeps its server HTML. */}
      <React.Suspense fallback={null}>
        <BaseReader onBaseChange={setBase} />
      </React.Suspense>
      {base === "ui-sdk" ? (
        <React.Suspense fallback={children}>
          <UiSdkDemo name={name}>{children}</UiSdkDemo>
        </React.Suspense>
      ) : (
        children
      )}
    </>
  )
}

// The site layout mounts Base UI's Toaster. A demo on UI SDK calls UI SDK's
// toast manager, so the page mounts that Toaster too while UI SDK is picked.
const UiSdkToaster = React.lazy(() =>
  import("@/styles/ui-sdk-fabricator/ui/toast").then((module) => ({
    default: module.Toaster,
  }))
)

/** Mount once per docs page: UI SDK's Toaster, while ?base=ui-sdk. */
export function BaseToaster() {
  const [base, setBase] = React.useState<DocsBase>("base")

  return (
    <>
      <React.Suspense fallback={null}>
        <BaseReader onBaseChange={setBase} />
      </React.Suspense>
      {base === "ui-sdk" && (
        <React.Suspense fallback={null}>
          <UiSdkToaster />
        </React.Suspense>
      )}
    </>
  )
}

/** A full-page docs preview, framed, on the base ?base= names. */
export function BaseFramePreview({
  src,
  uiSdkSrc,
  ...props
}: React.ComponentProps<typeof FramePreview> & {
  /** The UI SDK page, when the demo has one. */
  uiSdkSrc: string | undefined
}) {
  const [base, setBase] = React.useState<DocsBase>("base")
  const isUiSdk = base === "ui-sdk"
  const frameSrc = isUiSdk && uiSdkSrc ? uiSdkSrc : src

  return (
    <>
      <React.Suspense fallback={null}>
        <BaseReader onBaseChange={setBase} />
      </React.Suspense>
      {/* A new page loads in a new frame, with its own ready state. */}
      <FramePreview key={frameSrc} src={frameSrc} {...props} />
      {isUiSdk && !uiSdkSrc && <BaseUiNote />}
    </>
  )
}

function BaseReader({
  onBaseChange,
}: {
  onBaseChange: (base: DocsBase) => void
}) {
  const [base] = useDocsBase()
  React.useEffect(() => onBaseChange(base), [base, onBaseChange])
  return null
}

function UiSdkDemo({
  name,
  children,
}: {
  name: string
  children: React.ReactNode
}) {
  const Demo = React.use(loadUiSdkDemos())[name]

  if (!Demo) {
    return (
      <>
        {children}
        <BaseUiNote />
      </>
    )
  }

  return <Demo />
}

function BaseUiNote() {
  return (
    <p className="absolute bottom-3 left-4 text-xs text-muted-foreground">
      Not on UI SDK yet. Showing Base UI.
    </p>
  )
}
