"use client"

import * as React from "react"
import { GlobeIcon, MonitorIcon, SmartphoneIcon } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"

const platforms = [
  { label: "Web", value: "web", icon: GlobeIcon },
  { label: "Phone", value: "phone", icon: SmartphoneIcon },
  { label: "Desktop", value: "desktop", icon: MonitorIcon },
]

export function SelectIcons() {
  const [value, setValue] = React.useState("web")
  const current = platforms.find((platform) => platform.value === value)

  return (
    <Select
      items={platforms}
      value={value}
      onValueChange={(next) => {
        if (next) setValue(next)
      }}
    >
      <SelectTrigger aria-label="Platform" className="w-full max-w-48">
        <SelectValue>
          {() =>
            current ? (
              <>
                <current.icon />
                {current.label}
              </>
            ) : null
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {platforms.map((platform) => (
            <SelectItem key={platform.value} value={platform.value}>
              <platform.icon />
              {platform.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
