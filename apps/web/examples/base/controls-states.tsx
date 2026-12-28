"use client"

import * as React from "react"

import {
  ControlColor,
  ControlNumber,
  Controls,
  ControlSegmented,
  ControlSwitch,
  ControlText,
  ControlValue,
} from "@/styles/base-fabricator/ui/controls"

const defaults = {
  slug: "winter sale",
  width: 320,
  color: "#0f766e",
  align: "Left",
  isPublic: true,
  views: 1284,
}

const states = ["Editable", "Read only", "Disabled", "Loading"]

export default function ControlsStates() {
  const [state, setState] = React.useState("Editable")
  return (
    <div className="flex w-full max-w-80 flex-col gap-(--density-gap-16)">
      <div className="flex control-sm">
        <ControlSegmented
          aria-label="State"
          options={states}
          value={state}
          onValueChange={setState}
        />
      </div>
      <Controls
        defaultValues={defaults}
        readOnly={state === "Read only"}
        disabled={state === "Disabled"}
        loading={state === "Loading"}
        className="rounded-lg border bg-card"
      >
        <ControlText
          name="slug"
          label="Address"
          prefix="/"
          error="Use letters, numbers and dashes."
        />
        <ControlNumber
          name="width"
          label="Width"
          min={120}
          unit="px"
          description="Never wider than its page."
        />
        <ControlColor name="color" label="Color" />
        <ControlSegmented
          name="align"
          label="Align"
          options={["Left", "Center"]}
        />
        <ControlSwitch name="isPublic" label="Public" />
        <ControlValue
          name="views"
          label="Views"
          history={[4, 6, 5, 9, 8, 12, 11, 16, 15, 21]}
          format={(value) => Number(value).toLocaleString("en")}
        />
      </Controls>
    </div>
  )
}
