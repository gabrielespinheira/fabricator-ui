import { beforeEach, afterEach, expect, it, vi } from "vitest"

const { play, impact, selection, create, mode } = vi.hoisted(() => ({
  play: vi.fn(),
  impact: vi.fn(async () => {}),
  selection: vi.fn(async () => {}),
  create: vi.fn(),
  mode: vi.fn(async () => {}),
}))
vi.mock("expo-audio", () => ({
  createAudioPlayer: create,
  setAudioModeAsync: mode,
}))
vi.mock("expo-file-system", () => ({
  Paths: { cache: "" },
  File: class {
    exists = true
  },
}))
vi.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: {},
  NotificationFeedbackType: {},
  impactAsync: impact,
  selectionAsync: selection,
}))
vi.mock("react-native", () => ({ AppState: { currentState: "active" } }))
const adapter = "./sounds"
beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.useFakeTimers()
  create.mockReturnValue({ addListener: vi.fn(), play, currentTime: 0 })
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 16))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it("lets a surface replace the press before either layer fires", async () => {
  const { playSound } = await import(adapter)
  playSound("press")
  playSound("open")
  await vi.advanceTimersByTimeAsync(20)
  expect(play).toHaveBeenCalledTimes(1)
  expect(impact).not.toHaveBeenCalled()
})
it("honors pending mute and allows selection haptics alone", async () => {
  const { playSound, setSoundsEnabled, preloadSounds } = await import(adapter)
  playSound("note")
  setSoundsEnabled(false)
  preloadSounds()
  await vi.advanceTimersByTimeAsync(20)
  expect(mode).not.toHaveBeenCalled()
  expect(create).not.toHaveBeenCalled()
  expect(selection).toHaveBeenCalledTimes(1)
})
it("keeps actions usable if a player cannot be opened", async () => {
  const { playSound } = await import(adapter)
  create.mockImplementationOnce(() => {
    throw new Error("unavailable")
  })
  playSound("tap")
  await vi.advanceTimersByTimeAsync(20)
  expect(impact).toHaveBeenCalledTimes(1)
  expect(play).not.toHaveBeenCalled()
})

it("does not load audio after mode setup fails or the app mutes", async () => {
  const { playSound, setSoundsEnabled } = await import(adapter)
  mode.mockRejectedValueOnce(new Error("not available"))
  playSound("open")
  await vi.advanceTimersByTimeAsync(50)
  expect(create).not.toHaveBeenCalled()
  playSound("close")
  vi.advanceTimersByTime(20)
  setSoundsEnabled(false)
  await vi.advanceTimersByTimeAsync(20)
  expect(create).not.toHaveBeenCalled()
})

it("preserves separate gestures within one frame", async () => {
  const { playSound } = await import(adapter)
  const { markGesture } = await import("./feedback")
  playSound("note")
  markGesture()
  playSound("tap")
  await vi.advanceTimersByTimeAsync(20)
  expect(play).toHaveBeenCalledTimes(2)
  expect(selection).toHaveBeenCalledTimes(1)
  expect(impact).toHaveBeenCalledTimes(1)
})
