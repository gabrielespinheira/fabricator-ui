"use client"

// The words and the locale properties are written with: the app's root, or a
// list's own. One object per language, read once per value drawn.
import {
  DEFAULT_LOCALE,
  getProvidedLabels,
  useLocaleScope,
} from "@/registry/bases/__base__/lib/locale"
import {
  PROPERTY_LABELS,
  type PropertyFormat,
  type PropertyLabels,
} from "@/registry/bases/__base__/lib/property-labels"

const formats = new WeakMap<
  PropertyLabels,
  Map<string, Required<PropertyFormat>>
>()

function usePropertyFormat(): Required<PropertyFormat> {
  const { locale = DEFAULT_LOCALE, sets } = useLocaleScope()
  const labels = getProvidedLabels(PROPERTY_LABELS, sets)
  let known = formats.get(labels)
  if (!known) {
    known = new Map()
    formats.set(labels, known)
  }
  let format = known.get(locale)
  if (!format) {
    format = { locale, labels }
    known.set(locale, format)
  }
  return format
}

export { usePropertyFormat }
