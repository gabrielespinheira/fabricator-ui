"use client"

import { useSiteSetting } from "@/lib/site-settings"
import { TYPEFACE_FAMILIES } from "@/lib/site-typefaces"
import { TYPEFACE_OPTIONS } from "@/registry/fabricator/typeface"

import { LookChoices, LookField } from "./look-choices"

/** The four typefaces, each previewed in its own face. */
export const FONT_CHOICES = TYPEFACE_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: (
    <span
      aria-hidden="true"
      className="text-[22px] leading-none font-semibold"
      style={{ fontFamily: TYPEFACE_FAMILIES[value] }}
    >
      Ag
    </span>
  ),
}))

/** The typeface every heading and text style uses. */
export function FontField() {
  const [font, setFont] = useSiteSetting("font")

  return (
    <LookField label="Font">
      <LookChoices
        label="Font"
        className="grid-cols-2 sm:grid-cols-4"
        value={font}
        onValueChange={setFont}
        options={FONT_CHOICES}
      />
    </LookField>
  )
}
