"use client"

import {
  ControlBoolean,
  ControlColor,
  ControlGroup,
  ControlNumber,
  Controls,
  ControlsActions,
  ControlsBody,
  ControlsCopy,
  ControlSegmented,
  ControlSelect,
  ControlsEmpty,
  ControlsFooter,
  ControlsHeader,
  ControlSlider,
  ControlsReset,
  ControlsSearch,
  ControlsTabs,
  ControlsTabsPanel,
  ControlsTitle,
  ControlSwitch,
  ControlText,
} from "@/styles/base-fabricator/ui/controls"

const defaults = {
  title: "Fabricator UI",
  accent: "#2563eb",
  columns: 3,
  gap: 24,
  hasGrid: false,
  font: "Inter",
  scale: 1.2,
  isTight: true,
  trigger: "Scroll",
  distance: 40,
  stagger: 0.08,
  isRepeated: false,
  format: "PNG",
  quality: 90,
  isTransparent: true,
}

export default function ControlsPanel() {
  return (
    <Controls
      defaultValues={defaults}
      className="h-120 w-full max-w-80 rounded-lg border bg-card"
    >
      <ControlsHeader>
        <ControlsTitle>Section settings</ControlsTitle>
        <ControlsActions>
          <ControlsReset>Reset</ControlsReset>
        </ControlsActions>
      </ControlsHeader>
      <ControlsTabs
        defaultValue="design"
        items={[
          { value: "design", label: "Design" },
          { value: "animate", label: "Animate" },
          { value: "export", label: "Export" },
        ]}
      >
        <ControlsTabsPanel value="design">
          <ControlsSearch placeholder="Search settings" />
          <ControlsBody>
            <ControlGroup title="Content" collapsible>
              <ControlText name="title" label="Title" />
              <ControlColor name="accent" label="Accent" />
            </ControlGroup>
            <ControlGroup title="Grid" collapsible>
              <ControlNumber
                name="columns"
                label="Columns"
                min={1}
                max={12}
                steppers="split"
              />
              <ControlNumber name="gap" label="Gap" min={0} max={96} slider />
              <ControlSwitch
                name="hasGrid"
                label="Guides"
                keywords={["lines", "overlay"]}
              />
            </ControlGroup>
            <ControlGroup title="Type" collapsible>
              <ControlSelect
                name="font"
                label="Font"
                options={["Inter", "Geist", "Newsreader", "JetBrains Mono"]}
              />
              <ControlSlider
                name="scale"
                label="Scale"
                min={1}
                max={1.6}
                step={0.05}
              />
              <ControlBoolean name="isTight" label="Tight headings" />
            </ControlGroup>
            <ControlsEmpty />
          </ControlsBody>
        </ControlsTabsPanel>
        <ControlsTabsPanel value="animate">
          <ControlSegmented
            name="trigger"
            label="Trigger"
            options={["Load", "Scroll", "Hover"]}
          />
          <ControlNumber
            name="distance"
            label="Distance"
            min={0}
            max={200}
            unit="px"
            when={{ trigger: ["Load", "Scroll"] }}
          />
          <ControlNumber
            name="stagger"
            label="Stagger"
            min={0}
            max={1}
            step={0.01}
            unit="s"
          />
          <ControlSwitch
            name="isRepeated"
            label="Repeat"
            when={{ trigger: "Scroll" }}
          />
        </ControlsTabsPanel>
        <ControlsTabsPanel value="export">
          <ControlSegmented
            name="format"
            label="Format"
            options={["PNG", "JPG", "SVG"]}
          />
          <ControlSlider
            name="quality"
            label="Quality"
            min={10}
            max={100}
            when={{ format: ["PNG", "JPG"] }}
          />
          <ControlSwitch
            name="isTransparent"
            label="Transparent"
            when={{ format: ["PNG", "SVG"] }}
          />
        </ControlsTabsPanel>
      </ControlsTabs>
      <ControlsFooter>
        <ControlsCopy />
      </ControlsFooter>
    </Controls>
  )
}
