"use client"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/styles/base-fabricator/ui/drawer"

const OVERLAYS = [
  {
    overlay: "fade",
    label: "Fade",
    description:
      "The page dims as the drawer slides in, and clears as you swipe it away.",
  },
  {
    overlay: "static",
    label: "Static",
    description: "The page dims at once and stays dim until the drawer closes.",
  },
  {
    overlay: "none",
    label: "No overlay",
    description: "The page stays as it is. Press outside to close the drawer.",
  },
] as const

export function DrawerOverlay() {
  return (
    <div className="flex flex-wrap justify-center gap-(--density-gap-8)">
      {OVERLAYS.map(({ overlay, label, description }) => (
        <Drawer key={overlay} overlay={overlay} showSwipeHandle>
          <DrawerTrigger render={<Button variant="outline" />}>
            {label}
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{label}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            <DrawerFooter>
              <DrawerClose render={<Button />}>Close</DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ))}
    </div>
  )
}
