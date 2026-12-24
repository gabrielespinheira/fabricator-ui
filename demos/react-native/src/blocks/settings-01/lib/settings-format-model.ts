// The shared format model, with time zones sorted in a way Hermes can. The
// website reads each zone's offset from Intl's "longOffset" time zone name
// through formatToParts; on iOS Hermes that doesn't come back as "GMT+05:30",
// so every offset read as NaN and the list came out in no order (Cairo,
// Lagos, Chicago…). Here the offset is the zone's wall clock against UTC,
// from the plain date and time Intl formats everywhere; everything else is
// the shared model's.
import {
  formatTimeIn,
  getZoneCity,
  type ZoneOption,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-format-model"

import { formatZoneOffset, getZoneOffsetMinutes } from "./zone-offset"

export { getZoneOffsetMinutes } from "./zone-offset"

export {
  formatAmount,
  formatLongDate,
  formatTimeIn,
  getZoneCity,
  isNumberStyle,
  NUMBER_STYLES,
  type NumberStyle,
  type ZoneOption,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-format-model"

/** "+05:30", for a list that sorts by distance from UTC. */
export function getZoneOffset(timeZone: string, iso: string) {
  return formatZoneOffset(getZoneOffsetMinutes(timeZone, iso))
}

export function getZoneOptions(
  zones: readonly string[],
  iso: string
): ZoneOption[] {
  const minutes = new Map(
    zones.map((zone) => [zone, getZoneOffsetMinutes(zone, iso)])
  )
  return zones
    .toSorted(
      (a, b) =>
        (minutes.get(a) ?? 0) - (minutes.get(b) ?? 0) || a.localeCompare(b)
    )
    .map((zone) => ({
      value: zone,
      label: getZoneCity(zone),
      detail: formatTimeIn(zone, iso),
    }))
}
