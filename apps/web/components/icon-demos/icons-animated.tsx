"use client"

import {
  BellIcon,
  CopyIcon,
  HeartIcon,
  LockIcon,
  SettingsIcon,
  TrashIcon,
  UploadIcon,
} from "@fabricator-ui/icons/animated"

import { Button } from "@/styles/base-fabricator/ui/button"

const ICONS = [BellIcon, HeartIcon, SettingsIcon, CopyIcon, LockIcon]

/** Hover an icon by itself, or a button: the icon inside plays with it. */
export function IconsAnimated() {
  return (
    <div className="not-prose flex flex-wrap items-center justify-center gap-6 rounded-xl bg-surface-2 p-8 text-foreground shadow-surface-2">
      <div className="flex items-center gap-4">
        {ICONS.map((Icon, index) => (
          <Icon key={index} />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline">
          <UploadIcon data-icon="inline-start" />
          Upload
        </Button>
        <Button variant="outline">
          <TrashIcon data-icon="inline-start" />
          Delete
        </Button>
      </div>
    </div>
  )
}
