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

export function DrawerInset() {
  return (
    <div className="flex flex-wrap justify-center gap-(--density-gap-8)">
      <Drawer showSwipeHandle>
        <DrawerTrigger render={<Button variant="outline" />}>
          Floating
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Floating</DrawerTitle>
            <DrawerDescription>
              8px from the edges, with a corner on every side.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <DrawerClose render={<Button />}>Close</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
      <Drawer showSwipeHandle>
        <DrawerTrigger render={<Button variant="outline" />}>
          Edge to edge
        </DrawerTrigger>
        <DrawerContent className="[--drawer-inset:0px]">
          <DrawerHeader>
            <DrawerTitle>Edge to edge</DrawerTitle>
            <DrawerDescription>
              Set the inset to 0 to attach the drawer to the screen edge.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <DrawerClose render={<Button />}>Close</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
