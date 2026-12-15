"use client"

import * as React from "react"
import { XIcon } from "@fabricator-ui/icons"

import {
  Surface,
  Text,
  Button,
  Icon,
  Scroll,
  Image,
  Fade,
  Float,
  Motion,
  Resize,
} from "@/styles/base-fabricator/lib/composite"

function useTerms(extended: boolean) {
  const [open, setOpen] = React.useState(true)
  const [agreed, setAgreed] = React.useState(false)

  const panel = (
    <Surface level={5} className="size-full" padding={5} gap={3}>
      <Surface direction="row" justify="space-between" align="center">
        <Text variant="title">Usage terms</Text>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Close terms"
          onPress={() => setOpen(false)}
        >
          <Icon icon={XIcon} />
        </Button>
      </Surface>
      <Scroll tabIndex={0} aria-label="Terms" className="flex-1" fade>
        <Text as="p">
          Use the photos in Coastal study for your personal projects. Credit the
          photographer when sharing your work.
        </Text>
        {extended && (
          <Text as="p" className="mt-3">
            Please ask before distributing the original files or including them
            in a commercial collection.
          </Text>
        )}
      </Scroll>
      <Surface
        level={6}
        padding={2}
        direction="row"
        align="center"
        justify="space-between"
      >
        <Text variant="caption" className="px-2">
          12 photos
        </Text>
        <Button
          size="sm"
          onPress={() => {
            setAgreed(true)
            setOpen(false)
          }}
        >
          Agree
        </Button>
      </Surface>
    </Surface>
  )
  return { panel, open, agreed, setOpen }
}

export function CompositeDrawer({
  extended = true,
  edge = "bottom",
  strength = 0.35,
  enter = "slide",
  speed = "smooth",
}: {
  extended?: boolean
  edge?: "bottom" | "right"
  strength?: 0.35 | 0.15 | 0.65
  enter?: "slide" | "fade"
  speed?: "smooth" | "snappy" | "instant"
} = {}) {
  const { panel, open, agreed, setOpen } = useTerms(extended)
  const bottom = edge === "bottom"
  return (
    <Surface
      className="relative h-full min-h-80 w-full overflow-hidden p-3"
      align="center"
      justify="center"
    >
      <Image
        src="/media/image-compare-after.webp"
        alt="Coastal study"
        className="absolute inset-0 size-full"
      />
      {!open && (
        <Button className="relative" onPress={() => setOpen(true)}>
          {agreed ? "Agreed · Review terms" : "Open terms"}
        </Button>
      )}
      <Fade visible={open} strength={strength} onPress={() => setOpen(false)} />
      <Float
        placement={edge}
        gap={12}
        onDismiss={open ? () => setOpen(false) : undefined}
      >
        <Motion
          className={bottom ? "w-full" : "h-full"}
          speed={speed}
          visible={open}
          enter={enter}
          exit="fade"
        >
          <Resize
            key={edge}
            reverse
            axis={bottom ? "y" : "x"}
            min={190}
            max={310}
            defaultValue={bottom ? 242 : 256}
          >
            {panel}
          </Resize>
        </Motion>
      </Float>
    </Surface>
  )
}

export function CompositeDrawerResize({
  extended = true,
  edge = "bottom",
  strength = 0.35,
}: {
  extended?: boolean
  edge?: "bottom" | "right"
  strength?: 0.35 | 0.15 | 0.65
} = {}) {
  const { panel, open, agreed, setOpen } = useTerms(extended)
  const bottom = edge === "bottom"
  return (
    <Surface
      className="relative h-full min-h-80 w-full overflow-hidden p-3"
      align="center"
      justify="center"
    >
      <Image
        src="/media/image-compare-after.webp"
        alt="Coastal study"
        className="absolute inset-0 size-full"
      />
      {!open && (
        <Button className="relative" onPress={() => setOpen(true)}>
          {agreed ? "Agreed · Review terms" : "Open terms"}
        </Button>
      )}
      <Fade visible={open} strength={strength} onPress={() => setOpen(false)} />
      <Float placement={edge} gap={12}>
        {open && (
          <Resize
            key={edge}
            reverse
            axis={bottom ? "y" : "x"}
            min={190}
            max={310}
            defaultValue={bottom ? 242 : 256}
          >
            {panel}
          </Resize>
        )}
      </Float>
    </Surface>
  )
}

export function CompositeDrawerFade({
  extended = true,
  edge = "bottom",
  strength = 0.35,
}: {
  extended?: boolean
  edge?: "bottom" | "right"
  strength?: 0.35 | 0.15 | 0.65
} = {}) {
  const { panel, open, agreed, setOpen } = useTerms(extended)
  const bottom = edge === "bottom"
  return (
    <Surface
      className="relative h-full min-h-80 w-full overflow-hidden p-3"
      align="center"
      justify="center"
    >
      <Image
        src="/media/image-compare-after.webp"
        alt="Coastal study"
        className="absolute inset-0 size-full"
      />
      {!open && (
        <Button className="relative" onPress={() => setOpen(true)}>
          {agreed ? "Agreed · Review terms" : "Open terms"}
        </Button>
      )}
      <Fade visible={open} strength={strength} onPress={() => setOpen(false)} />
      <Float placement={edge} gap={12}>
        {open && (
          <Surface className={bottom ? "h-60 w-full" : "h-full w-64"}>
            {panel}
          </Surface>
        )}
      </Float>
    </Surface>
  )
}

export function CompositeDrawerFloat({
  extended = true,
  edge = "bottom",
}: {
  extended?: boolean
  edge?: "bottom" | "right"
} = {}) {
  const { panel, open, agreed, setOpen } = useTerms(extended)
  const bottom = edge === "bottom"
  return (
    <Surface
      className="relative h-full min-h-80 w-full overflow-hidden p-3"
      align="center"
      justify="center"
    >
      <Image
        src="/media/image-compare-after.webp"
        alt="Coastal study"
        className="absolute inset-0 size-full"
      />
      {!open && (
        <Button className="relative" onPress={() => setOpen(true)}>
          {agreed ? "Agreed · Review terms" : "Open terms"}
        </Button>
      )}
      <Float placement={edge} gap={12}>
        {open && (
          <Surface className={bottom ? "h-60 w-full" : "h-full w-64"}>
            {panel}
          </Surface>
        )}
      </Float>
    </Surface>
  )
}

export function CompositeDrawerContent({
  extended = true,
}: { extended?: boolean } = {}) {
  const { panel, open, agreed, setOpen } = useTerms(extended)

  return (
    <Surface
      className="relative h-full min-h-80 w-full overflow-hidden p-3"
      align="center"
      justify="center"
    >
      <Image
        src="/media/image-compare-after.webp"
        alt="Coastal study"
        className="absolute inset-0 size-full"
      />
      {!open && (
        <Button className="relative" onPress={() => setOpen(true)}>
          {agreed ? "Agreed · Review terms" : "Open terms"}
        </Button>
      )}
      {open && <Surface className="relative h-60 w-full">{panel}</Surface>}
    </Surface>
  )
}

export function CompositeDrawerSurface({
  level = 5,
}: { level?: 5 | "clear" | 0 | 3 } = {}) {
  return (
    <Surface
      level={level === "clear" ? undefined : level}
      className="h-52 w-[90%] border border-dashed"
    />
  )
}
