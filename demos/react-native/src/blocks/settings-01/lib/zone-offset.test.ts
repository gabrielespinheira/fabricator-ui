import { describe, expect, it } from "vitest"

// The website's model, by path: the demo's aliases don't reach it here.
import * as shared from "../../../../../../apps/web/registry/fabricator/shared/blocks/settings-01/lib/settings-format-model"
import { formatZoneOffset, getZoneOffsetMinutes } from "./zone-offset"

const SAMPLE_NOW = "2026-11-24T14:20:00Z"

// The sample's zones (lib/settings-data).
const ZONES = [
  "Pacific/Honolulu",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Atlantic/Azores",
  "Europe/Lisbon",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Stockholm",
  "Africa/Lagos",
  "Africa/Cairo",
  "Europe/Istanbul",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
]

describe("getZoneOffsetMinutes", () => {
  it("reads the zone's clock against UTC, half hours and summer time too", () => {
    expect(getZoneOffsetMinutes("Asia/Kolkata", SAMPLE_NOW)).toBe(330)
    expect(getZoneOffsetMinutes("Europe/Lisbon", SAMPLE_NOW)).toBe(0)
    expect(getZoneOffsetMinutes("Pacific/Honolulu", SAMPLE_NOW)).toBe(-600)
    // November is summer in Auckland.
    expect(getZoneOffsetMinutes("Pacific/Auckland", SAMPLE_NOW)).toBe(780)
    expect(getZoneOffsetMinutes("Europe/Lisbon", "2026-07-01T12:00:00Z")).toBe(
      60
    )
  })

  it("crosses midnight into the zone's next or previous day", () => {
    expect(getZoneOffsetMinutes("Asia/Tokyo", "2026-11-24T20:30:00Z")).toBe(540)
    expect(
      getZoneOffsetMinutes("America/Los_Angeles", "2026-11-24T03:00:00Z")
    ).toBe(-480)
  })
})

describe("formatZoneOffset", () => {
  it("writes the sign, hours and minutes", () => {
    expect(formatZoneOffset(330)).toBe("+05:30")
    expect(formatZoneOffset(0)).toBe("+00:00")
    expect(formatZoneOffset(-600)).toBe("-10:00")
  })

  // Node has full ICU, so there the website's own reading is the reference.
  it("agrees with the website's model on every sample zone", () => {
    for (const zone of ZONES) {
      expect(formatZoneOffset(getZoneOffsetMinutes(zone, SAMPLE_NOW))).toBe(
        shared.getZoneOffset(zone, SAMPLE_NOW)
      )
    }
  })
})
