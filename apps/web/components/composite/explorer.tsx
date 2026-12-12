"use client"
import * as React from "react"
import Link from "next/link"
import { ArrowUpRightIcon } from "@fabricator-ui/icons"
import { useQueryState } from "nuqs"

import {
  compositeSections,
  getCompositePath,
  getCompositeTitle,
  resolveLesson,
} from "@/lib/composite"
import { drawerSteps, lessons } from "@/lib/composite-lessons"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

import { Playground } from "./playground"

function Walkthrough({ source }: { source: string }) {
  const [step, setStep] = React.useState<(typeof drawerSteps)[number]>(
    drawerSteps[5]
  )
  return (
    <section aria-label="Build a drawer" className="mt-6">
      <Tabs
        value={step.title}
        onValueChange={(value) => {
          const selected = drawerSteps.find((item) => item.title === value)
          if (selected) setStep(selected)
        }}
      >
        <TabsList aria-label="Construction step">
          {drawerSteps.map((item, index) => (
            <TabsTrigger key={item.title} value={item.title}>
              {index + 1}. {item.title}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <p className="mt-3 text-sm/6 text-muted-foreground" aria-live="polite">
        {step.help}
      </p>
      <Playground id="drawer" source={source} step={step.title} />
    </section>
  )
}

type Props = { sources: Record<string, string> }
export function Examples(props: Props) {
  const [value] = useQueryState("example")
  return <Example {...props} value={value} />
}

export function Example({
  sources,
  value = null,
}: Props & { value?: string | null }) {
  const section = compositeSections[2]
  const active = resolveLesson(section, value)
  const lesson = lessons[active]
  return (
    <div>
      <nav aria-label="Examples" className="my-6 flex flex-wrap gap-2">
        {section.items.map((id) => (
          <Button
            key={id}
            variant={active === id ? "default" : "secondary"}
            size="sm"
            nativeButton={false}
            render={
              <Link
                href={"/composite?example=" + id + "#examples"}
                prefetch={false}
                aria-current={active === id ? "true" : undefined}
              />
            }
          >
            {getCompositeTitle(id)}
          </Button>
        ))}
      </nav>
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-xl font-medium">{getCompositeTitle(active)}</h3>
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={getCompositePath(active)} />}
        >
          Reference <ArrowUpRightIcon />
        </Button>
      </div>
      <p className="mt-2 max-w-2xl text-sm/6 text-muted-foreground">
        {lesson.help}
      </p>
      {active === "drawer" ? (
        <Walkthrough source={sources.drawer} />
      ) : (
        <Playground key={active} id={active} source={sources[active]} />
      )}
      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
        {lesson.parts.map((part) => (
          <a key={part} className="hover:underline" href={"#" + part}>
            {getCompositeTitle(part)}
          </a>
        ))}
        <Link
          href={"/docs/components/" + lesson.original}
          className="ms-auto text-foreground hover:underline"
        >
          Original component ↗
        </Link>
      </div>
    </div>
  )
}
