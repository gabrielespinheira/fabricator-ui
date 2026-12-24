"use client"

import {
  BoldIcon,
  ItalicIcon,
  MonitorIcon,
  SmartphoneIcon,
  TabletIcon,
  UnderlineIcon,
} from "@/lib/site-icons"
import {
  ControlAlignment,
  ControlBoolean,
  ControlCheckbox,
  ControlCombobox,
  Controls,
  ControlSegmented,
  ControlSelect,
  ControlSwitch,
} from "@/styles/base-fabricator/ui/controls"

const devices = [
  { value: "desktop", label: "Desktop", icon: <MonitorIcon /> },
  { value: "tablet", label: "Tablet", icon: <TabletIcon /> },
  { value: "phone", label: "Phone", icon: <SmartphoneIcon /> },
]

const marks = [
  { value: "bold", label: "Bold", icon: <BoldIcon /> },
  { value: "italic", label: "Italic", icon: <ItalicIcon /> },
  { value: "underline", label: "Underline", icon: <UnderlineIcon /> },
]

const loaders = [
  { label: "Eager", options: ["Immediately", "On idle"] },
  { label: "Lazy", options: ["When visible", "On hover"] },
]

const timeZones = [
  "Auckland",
  "Berlin",
  "Chicago",
  "Dubai",
  "Lisbon",
  "London",
  "New York",
  "São Paulo",
  "Singapore",
  "Tokyo",
]

const defaults = {
  direction: "Row",
  device: "desktop",
  marks: ["bold"],
  isVisible: true,
  isLooped: true,
  isClipped: false,
  load: "When visible",
  timeZone: "Lisbon",
  alignment: { x: "center", y: "center" } as const,
}

export default function ControlsChoices() {
  return (
    <Controls
      defaultValues={defaults}
      className="w-full max-w-80 rounded-lg border bg-card"
    >
      <ControlSegmented
        name="direction"
        label="Segments"
        options={["Row", "Column", "Grid"]}
      />
      <ControlSegmented name="device" label="Icons" options={devices} />
      <ControlSegmented name="marks" label="Several" options={marks} multiple />
      <ControlBoolean name="isVisible" label="Boolean" />
      <ControlSwitch name="isLooped" label="Switch" />
      <ControlCheckbox name="isClipped" label="Checkbox" />
      <ControlSelect name="load" label="Select" options={loaders} />
      <ControlCombobox
        name="timeZone"
        label="Combobox"
        options={timeZones}
        searchPlaceholder="Search cities"
      />
      <ControlAlignment name="alignment" label="Alignment" />
    </Controls>
  )
}
