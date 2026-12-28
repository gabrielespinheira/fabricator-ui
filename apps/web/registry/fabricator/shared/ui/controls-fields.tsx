"use client"

// A panel from data: each entry names a value and the control that edits it.
// For settings an app doesn't write by hand, such as a plugin's or a block's
// from a server. It draws the same controls, so the two mix in one panel.
import * as React from "react"

import {
  Control,
  ControlGroup,
  type ControlGroupProps,
  ControlSeparator,
} from "@/registry/bases/__base__/ui/control"
import {
  ControlBoolean,
  ControlCheckbox,
  ControlCombobox,
  ControlSegmented,
  ControlSelect,
  ControlSwitch,
} from "@/registry/bases/__base__/ui/control-choice"
import {
  ControlColor,
  ControlFill,
  ControlGradient,
} from "@/registry/bases/__base__/ui/control-color"
import {
  ControlFile,
  ControlImage,
} from "@/registry/bases/__base__/ui/control-file"
import {
  ControlAlignment,
  ControlCorners,
  ControlPoint,
  ControlSides,
  ControlSize,
  ControlVector,
} from "@/registry/bases/__base__/ui/control-layout"
import {
  ControlList,
  type ControlListProps,
  ControlObject,
  type ControlObjectProps,
} from "@/registry/bases/__base__/ui/control-list"
import {
  ControlEasing,
  ControlSpring,
  ControlTransition,
} from "@/registry/bases/__base__/ui/control-motion"
import {
  ControlAngle,
  ControlNumber,
  ControlRange,
  ControlSlider,
} from "@/registry/bases/__base__/ui/control-number"
import {
  ControlText,
  ControlTextarea,
  ControlValue,
} from "@/registry/bases/__base__/ui/control-text"

const FIELD_CONTROLS = {
  number: ControlNumber,
  slider: ControlSlider,
  range: ControlRange,
  angle: ControlAngle,
  vector: ControlVector,
  point: ControlPoint,
  size: ControlSize,
  sides: ControlSides,
  corners: ControlCorners,
  alignment: ControlAlignment,
  segmented: ControlSegmented,
  boolean: ControlBoolean,
  switch: ControlSwitch,
  checkbox: ControlCheckbox,
  select: ControlSelect,
  combobox: ControlCombobox,
  text: ControlText,
  textarea: ControlTextarea,
  value: ControlValue,
  color: ControlColor,
  gradient: ControlGradient,
  fill: ControlFill,
  image: ControlImage,
  file: ControlFile,
  easing: ControlEasing,
  spring: ControlSpring,
  transition: ControlTransition,
}

type FieldControls = typeof FIELD_CONTROLS

type ControlsValueField = {
  [Type in keyof FieldControls]: { type: Type; name: string } & Parameters<
    FieldControls[Type]
  >[0]
}[keyof FieldControls]

type ControlsField =
  | ControlsValueField
  | ({ type: "group"; id?: string; fields: readonly ControlsField[] } & Omit<
      ControlGroupProps,
      "children"
    >)
  | ({ type: "object"; fields: readonly ControlsField[] } & Omit<
      ControlObjectProps<unknown>,
      "children"
    >)
  | ({ type: "list"; fields: readonly ControlsField[] } & Omit<
      ControlListProps<unknown>,
      "children"
    >)
  | { type: "separator"; name?: string }
  | {
      type: "custom"
      name: string
      label?: string
      /** The control. It reads its value with `useControl({ name })`. */
      render: () => React.ReactNode
    }

function renderField(field: ControlsField, index: number) {
  switch (field.type) {
    case "separator":
      return <ControlSeparator key={index} />
    case "group": {
      const { type: _type, id, fields, ...props } = field
      return (
        <ControlGroup key={id ?? index} {...props}>
          <ControlsFields fields={fields} />
        </ControlGroup>
      )
    }
    case "object": {
      const { type: _type, fields, ...props } = field
      return (
        <ControlObject key={field.name} {...props}>
          <ControlsFields fields={fields} />
        </ControlObject>
      )
    }
    case "list": {
      const { type: _type, fields, ...props } = field
      return (
        <ControlList key={field.name} {...props}>
          <ControlsFields fields={fields} />
        </ControlList>
      )
    }
    case "custom":
      return (
        <Control key={field.name} name={field.name} label={field.label}>
          {field.render()}
        </Control>
      )
    default: {
      const { type, ...props } = field
      // Each entry's props were checked against its own control above.
      const Field = FIELD_CONTROLS[type] as React.ComponentType<typeof props>
      return <Field key={field.name} {...props} />
    }
  }
}

/** Draws a row for each field. Goes inside `Controls`. */
function ControlsFields({ fields }: { fields: readonly ControlsField[] }) {
  return fields.map(renderField)
}

export { ControlsFields, type ControlsField }
