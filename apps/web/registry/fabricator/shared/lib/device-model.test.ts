import { describe, expect, it } from "vitest"

import {
  DEVICE_VARIANTS,
  getDeviceAddress,
  getDeviceStyle,
  getHandheldGeometry,
  getHandheldSpec,
  getOpenTab,
  getTabTargetIndex,
  getWindowScale,
  isHandheldVariant,
  WINDOW_REFERENCE_WIDTH,
  type HandheldVariant,
} from "./device-model"

const HANDHELDS: HandheldVariant[] = ["iphone", "ipad", "android"]

describe("isHandheldVariant", () => {
  it("tells phones and tablets from windows", () => {
    expect(DEVICE_VARIANTS.filter(isHandheldVariant)).toEqual(HANDHELDS)
  })
})

describe("getHandheldSpec", () => {
  it("draws phones upright and the tablet on its side", () => {
    expect(getHandheldSpec("iphone").aspectRatio).toBeLessThan(1)
    expect(getHandheldSpec("android").aspectRatio).toBeLessThan(1)
    expect(getHandheldSpec("ipad").aspectRatio).toBeGreaterThan(1)
  })

  it("keeps the camera inside the body and centred on its width", () => {
    for (const variant of HANDHELDS) {
      const { camera, bezel } = getHandheldSpec(variant)
      expect(camera.width).toBeLessThan(1 - bezel * 2)
      expect(camera.top).toBeGreaterThan(0)
    }
  })

  it("puts the tablet's camera in its bezel and the phones' on the screen", () => {
    const tablet = getHandheldSpec("ipad")
    expect(tablet.camera.top + tablet.camera.height).toBeLessThan(tablet.bezel)
    for (const variant of ["iphone", "android"] as const) {
      const phone = getHandheldSpec(variant)
      expect(phone.camera.top).toBeGreaterThan(phone.bezel)
    }
  })

  it("centres Android's camera on the status bar, level with the clock", () => {
    const { bezel, camera, statusBar } = getHandheldSpec("android")
    expect(camera.top + camera.height / 2).toBeCloseTo(
      bezel + statusBar.height / 2
    )
  })

  it("places every side button within its edge", () => {
    for (const variant of HANDHELDS) {
      for (const button of getHandheldSpec(variant).buttons) {
        expect(button.offset).toBeGreaterThan(0)
        expect(button.offset + button.length).toBeLessThan(1)
      }
    }
  })
})

describe("getHandheldGeometry", () => {
  it("scales every measure with the body's width", () => {
    const small = getHandheldGeometry("iphone", 200)
    const large = getHandheldGeometry("iphone", 400)
    expect(large.radius).toBeCloseTo(small.radius * 2)
    expect(large.camera.width).toBeCloseTo(small.camera.width * 2)
    expect(large.height).toBeCloseTo(small.height * 2)
  })

  it("makes the screen's corner concentric with the body's", () => {
    for (const variant of HANDHELDS) {
      const geometry = getHandheldGeometry(variant, 300)
      expect(geometry.screenRadius).toBeCloseTo(
        geometry.radius - geometry.bezel
      )
    }
  })

  it("derives the height from the aspect ratio", () => {
    const geometry = getHandheldGeometry("ipad", 700)
    expect(geometry.height).toBeCloseTo(
      700 / getHandheldSpec("ipad").aspectRatio
    )
  })

  it("clears the status bar and the home indicator inside the screen", () => {
    for (const variant of HANDHELDS) {
      const geometry = getHandheldGeometry(variant, 300)
      expect(geometry.insetTop).toBe(geometry.statusBar.height)
      expect(geometry.insetBottom).toBeGreaterThan(
        geometry.homeIndicator.bottom + geometry.homeIndicator.height
      )
    }
  })
})

describe("getDeviceStyle", () => {
  it("writes a handheld's measures as shares of its width", () => {
    const style = getDeviceStyle("iphone")
    const spec = getHandheldSpec("iphone")
    const read = (name: `--device-${string}`) => {
      const value = style[name]
      expect(value).toMatch(/^[\d.]+cqw$/)
      return Number.parseFloat(value ?? "")
    }
    expect(read("--device-radius")).toBeCloseTo(spec.radius * 100)
    expect(read("--device-bezel")).toBeCloseTo(spec.bezel * 100)
    expect(read("--device-screen-radius")).toBeCloseTo(
      (spec.radius - spec.bezel) * 100
    )
    expect(style["--device-aspect"]).toBe(`${spec.aspectRatio}`)
  })

  it("rounds away floating point noise", () => {
    for (const value of Object.values(getDeviceStyle("android"))) {
      expect(value).not.toMatch(/\d{6,}/)
    }
  })

  it("writes nothing for a window", () => {
    expect(getDeviceStyle("safari")).toEqual({})
    expect(getDeviceStyle("windows")).toEqual({})
  })
})

describe("getDeviceAddress", () => {
  it("splits an address into its host and the rest", () => {
    expect(getDeviceAddress("acme.com/dashboard?tab=1")).toEqual({
      host: "acme.com",
      path: "/dashboard?tab=1",
    })
  })

  it("drops the scheme and www, as browsers do", () => {
    expect(getDeviceAddress("https://www.acme.com/")).toEqual({
      host: "acme.com",
      path: "",
    })
    expect(getDeviceAddress("http://localhost:3000/app")).toEqual({
      host: "localhost:3000",
      path: "/app",
    })
  })

  it("trims spaces and reads an empty address as none", () => {
    expect(getDeviceAddress("  acme.com  ")).toEqual({
      host: "acme.com",
      path: "",
    })
    expect(getDeviceAddress("   ")).toBeUndefined()
    expect(getDeviceAddress(undefined)).toBeUndefined()
  })
})

describe("getWindowScale", () => {
  it("draws the chrome at real size from the reference width up", () => {
    expect(getWindowScale(WINDOW_REFERENCE_WIDTH)).toBe(1)
    expect(getWindowScale(2560)).toBe(1)
  })

  it("scales the chrome with a narrower window", () => {
    expect(getWindowScale(WINDOW_REFERENCE_WIDTH * 0.9)).toBeCloseTo(0.9)
  })

  it("keeps window chrome compact at gallery and phone widths", () => {
    expect(getWindowScale(768)).toBeCloseTo(0.6)
    expect(getWindowScale(320)).toBe(0.5)
    expect(getWindowScale(96)).toBe(0.5)
  })

  it("scales again when the frame is too narrow for the smallest toolbar", () => {
    expect(getWindowScale(48)).toBe(0.25)
    expect(getWindowScale(0)).toBe(0)
  })
})

describe("getOpenTab", () => {
  const tabs = [{ value: "mail" }, { value: "calendar" }]

  it("finds the tab with the value", () => {
    expect(getOpenTab(tabs, "calendar")).toBe(tabs[1])
  })

  it("falls back to the first tab for an unknown or missing value", () => {
    expect(getOpenTab(tabs, "files")).toBe(tabs[0])
    expect(getOpenTab(tabs, undefined)).toBe(tabs[0])
    expect(getOpenTab([], "mail")).toBeUndefined()
  })
})

describe("getTabTargetIndex", () => {
  it("moves along the strip with the arrow keys and wraps at the ends", () => {
    expect(getTabTargetIndex("ArrowRight", 0, 3)).toBe(1)
    expect(getTabTargetIndex("ArrowRight", 2, 3)).toBe(0)
    expect(getTabTargetIndex("ArrowLeft", 0, 3)).toBe(2)
  })

  it("jumps to the ends with Home and End", () => {
    expect(getTabTargetIndex("Home", 2, 3)).toBe(0)
    expect(getTabTargetIndex("End", 0, 3)).toBe(2)
  })

  it("ignores other keys and an empty strip", () => {
    expect(getTabTargetIndex("Enter", 0, 3)).toBeUndefined()
    expect(getTabTargetIndex("ArrowRight", 0, 0)).toBeUndefined()
  })
})
