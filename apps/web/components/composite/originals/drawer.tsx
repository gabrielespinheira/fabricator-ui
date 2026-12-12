"use client"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerTitle,
  DrawerHeader,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from "@/styles/base-fabricator/ui/drawer"
export function OriginalDrawer() {
  return (
    <div className="relative grid size-full place-items-center overflow-hidden rounded-xl">
      <img
        src="/media/image-compare-after.webp"
        className="absolute inset-0 size-full object-cover"
        alt="Coastal study"
      />
      <Drawer>
        <DrawerTrigger render={<Button className="relative" />}>
          Open terms
        </DrawerTrigger>
        <DrawerContent className="mx-auto max-w-lg">
          <DrawerHeader>
            <DrawerTitle>Usage terms</DrawerTitle>
            <DrawerDescription>
              Use the photos in Coastal study for your personal projects. Credit
              the photographer when sharing your work.
            </DrawerDescription>
          </DrawerHeader>
          <p className="px-5 text-sm">
            Please ask before distributing the original files or including them
            in a commercial collection.
          </p>
          <DrawerFooter className="flex-row items-center justify-between">
            <span>12 photos</span>
            <DrawerClose render={<Button />}>Agree</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
