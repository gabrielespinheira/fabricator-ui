"use client"

import * as React from "react"
import { z } from "zod"

import { CodeBlockCommand } from "@/components/code-block-command"
import { CodeCollapsibleWrapper } from "@/components/code-collapsible-wrapper"
import { CopyButton } from "@/components/copy-button"
import { getIconForLanguageExtension } from "@/components/icons"
import { Button, buttonVariants } from "@/styles/base-fabricator/ui/button"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"

// React Native code on a component page loads when the reader first asks for
// it, into a frame the size of the collapsed code, so the React half doesn't
// carry it and nothing moves when it lands.

const codeFileSchema = z.object({
  title: z.string(),
  code: z.string(),
  html: z.string(),
})

const nativeSourceSchema = z.object({
  dependencies: z.array(z.string()),
  files: z.array(codeFileSchema),
})

type CodeFile = z.infer<typeof codeFileSchema>

type Request<Data> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: Data }

function useCodeRequest<Data>(
  url: string,
  schema: z.ZodType<Data>,
  isActive: boolean
) {
  const [attempt, setAttempt] = React.useState(0)
  const [request, setRequest] = React.useState<Request<Data>>({
    status: "idle",
  })

  React.useEffect(() => {
    if (!isActive) return
    const controller = new AbortController()
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`${url} answered ${response.status}`)
        return schema.parse(await response.json())
      })
      .then(
        (data) => setRequest({ status: "ready", data }),
        () => {
          // A newer request replaced this one; its answer is the one to show.
          if (!controller.signal.aborted) setRequest({ status: "error" })
        }
      )
    return () => controller.abort()
  }, [url, schema, isActive, attempt])

  const retry = React.useCallback(() => {
    setRequest({ status: "loading" })
    setAttempt((count) => count + 1)
  }, [])

  return { request, retry }
}

function CodeFrame<Data>({
  request,
  retry,
  registryUrl,
  frameRef,
  children,
}: {
  request: Request<Data>
  retry: () => void
  registryUrl?: string
  /** The loading frame, the one a lazy loader watches for. */
  frameRef?: React.Ref<HTMLOutputElement>
  children: (data: Data) => React.ReactNode
}) {
  if (request.status === "ready") return children(request.data)

  if (request.status === "error") {
    return (
      <div
        role="alert"
        className="mt-2 flex h-64 flex-col items-center justify-center gap-3 rounded-xl bg-muted px-6 text-center text-[14px]"
      >
        <p className="text-muted-foreground">
          The code didn&apos;t load. Check your connection and try again.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={retry}>
            Try again
          </Button>
          {registryUrl && (
            <a
              href={registryUrl}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Registry JSON
            </a>
          )}
        </div>
      </div>
    )
  }

  return (
    <output ref={frameRef} aria-label="Loading the code" className="block pt-2">
      <Skeleton className="h-64 w-full rounded-xl" />
    </output>
  )
}

function CodeFigure({ file }: { file: CodeFile }) {
  return (
    <CodeCollapsibleWrapper>
      <figure data-rehype-pretty-code-figure="" className="[&>pre]:max-h-96">
        <figcaption
          data-rehype-pretty-code-title=""
          className="flex items-center gap-2 text-code-foreground [&_svg]:size-4 [&_svg]:text-code-foreground [&_svg]:opacity-70"
          data-language="tsx"
        >
          {getIconForLanguageExtension("tsx")}
          {file.title}
        </figcaption>
        <CopyButton value={file.code} />
        <div data-not-typeset dangerouslySetInnerHTML={{ __html: file.html }} />
      </figure>
    </CodeCollapsibleWrapper>
  )
}

/** The Manual tab: the component's dependencies and source. It mounts when the tab opens. */
export function NativeComponentSource({ name }: { name: string }) {
  const { request, retry } = useCodeRequest(
    `/api/native-source/${name}`,
    nativeSourceSchema,
    true
  )
  return (
    <CodeFrame
      request={request}
      retry={retry}
      registryUrl={`/r/fabricator/native/${name}.json`}
    >
      {({ dependencies, files }) => (
        <div className="flex flex-col gap-4 pt-2">
          {dependencies.length > 0 && (
            <CodeBlockCommand
              __npm__={`npm install ${dependencies.join(" ")}`}
              __yarn__={`yarn add ${dependencies.join(" ")}`}
              __pnpm__={`pnpm add ${dependencies.join(" ")}`}
              __bun__={`bun add ${dependencies.join(" ")}`}
            />
          )}
          {files.map((file) => (
            <CodeFigure key={file.title} file={file} />
          ))}
        </div>
      )}
    </CodeFrame>
  )
}

/**
 * The component's React Native example. The half it sits in is hidden until
 * the reader picks React Native, so it loads when it first comes into view.
 */
export function NativeExampleSource({ name }: { name: string }) {
  const [isVisible, setIsVisible] = React.useState(false)
  const frameRef = React.useRef<HTMLOutputElement>(null)
  const { request, retry } = useCodeRequest(
    `/api/native-example/${name}`,
    codeFileSchema,
    isVisible
  )

  React.useEffect(() => {
    const frame = frameRef.current
    if (!frame || isVisible) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setIsVisible(true)
      },
      { rootMargin: "400px" }
    )
    observer.observe(frame)
    return () => observer.disconnect()
  }, [isVisible])

  return (
    <CodeFrame request={request} retry={retry} frameRef={frameRef}>
      {(file) => (
        <div className="pt-2">
          <CodeFigure file={file} />
        </div>
      )}
    </CodeFrame>
  )
}
