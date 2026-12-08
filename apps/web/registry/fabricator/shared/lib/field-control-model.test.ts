import { describe, expect, it } from "vitest"

import { getFieldControlProps } from "./field-control-model"

describe("getFieldControlProps", () => {
  const field = {
    controlId: "field-control",
    descriptionId: "field-description",
    errorId: undefined,
    isInvalid: false,
  }

  it("ties the control to its field's description", () => {
    expect(getFieldControlProps(field, {})).toEqual({
      id: "field-control",
      "aria-describedby": "field-description",
      "aria-invalid": undefined,
    })
  })

  it("reads the error first, then the description, while invalid", () => {
    expect(
      getFieldControlProps(
        { ...field, errorId: "field-error", isInvalid: true },
        {}
      )
    ).toEqual({
      id: "field-control",
      "aria-describedby": "field-error field-description",
      "aria-invalid": true,
    })
  })

  it("lets the author's own props win", () => {
    expect(
      getFieldControlProps(
        { ...field, errorId: "field-error", isInvalid: true },
        {
          id: "email",
          "aria-describedby": "hint",
          "aria-invalid": false,
        }
      )
    ).toEqual({
      id: "email",
      "aria-describedby": "hint",
      "aria-invalid": false,
    })
  })

  it("adds nothing outside a field", () => {
    expect(getFieldControlProps(null, { id: "email" })).toEqual({
      id: "email",
      "aria-describedby": undefined,
      "aria-invalid": undefined,
    })
  })
})
