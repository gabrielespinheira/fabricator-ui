"use client"

// Field wiring: a Field shares ids with the parts inside it, so its label
// names the control and its description and error are read after the name
// (field-control-model). Controls, descriptions and errors register while
// mounted; the label points at the control only when exactly one control
// registered, so a label around a checkbox or a group keeps its own wiring.
import * as React from "react"

import {
  getFieldControlProps,
  type FieldControlAriaProps,
} from "@/registry/bases/__base__/lib/field-control-model"

type FieldPart = "description" | "error"

type FieldControlContextValue = {
  labelFor: string | undefined
  descriptionId: string | undefined
  errorId: string | undefined
  isInvalid: boolean
  registerControl: (id: string) => () => void
  registerPart: (part: FieldPart, id: string) => () => void
}

const FieldControlContext =
  React.createContext<FieldControlContextValue | null>(null)

function useFieldControlRoot(isInvalid: boolean): FieldControlContextValue {
  const [controls, setControls] = React.useState<readonly string[]>([])
  const [descriptionId, setDescriptionId] = React.useState<string>()
  const [errorId, setErrorId] = React.useState<string>()

  const registerControl = React.useCallback((id: string) => {
    setControls((current) => [...current, id])
    return () =>
      setControls((current) => {
        const index = current.indexOf(id)
        return index === -1
          ? current
          : current.filter((_, position) => position !== index)
      })
  }, [])

  const registerPart = React.useCallback((part: FieldPart, id: string) => {
    const set = part === "description" ? setDescriptionId : setErrorId
    set(id)
    return () => set((current) => (current === id ? undefined : current))
  }, [])

  const labelFor = controls.length === 1 ? controls[0] : undefined
  return React.useMemo(
    () => ({
      labelFor,
      descriptionId,
      errorId,
      isInvalid,
      registerControl,
      registerPart,
    }),
    [labelFor, descriptionId, errorId, isInvalid, registerControl, registerPart]
  )
}

/**
 * The id, aria-describedby and aria-invalid a control takes from its Field.
 * Each control gets its own id, so two controls in one Field never share one.
 */
function useFieldControl(own: FieldControlAriaProps): FieldControlAriaProps {
  const field = React.useContext(FieldControlContext)
  const controlId = React.useId()
  const props = getFieldControlProps(field && { ...field, controlId }, own)
  const register = field?.registerControl
  const id = props.id
  React.useLayoutEffect(() => {
    if (!register || !id) return
    return register(id)
  }, [register, id])
  return props
}

/** The id of a Field's description or error, registered while it shows. */
function useFieldPart(part: FieldPart, ownId: string | undefined) {
  const generatedId = React.useId()
  const id = ownId ?? generatedId
  const register = React.useContext(FieldControlContext)?.registerPart
  React.useLayoutEffect(() => {
    if (!register) return
    return register(part, id)
  }, [register, part, id])
  return id
}

/** The control a Field's label points at, when it has exactly one. */
function useFieldLabelFor() {
  return React.useContext(FieldControlContext)?.labelFor
}

export {
  FieldControlContext,
  useFieldControl,
  useFieldControlRoot,
  useFieldLabelFor,
  useFieldPart,
}
