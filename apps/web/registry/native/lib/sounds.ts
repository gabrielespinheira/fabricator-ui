import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from "expo-audio"
import { File, Paths } from "expo-file-system"
import * as Haptics from "expo-haptics"
import { AppState } from "react-native"

import {
  chooseSound,
  DEFAULT_SOUND_VOLUME,
  SOUND_DEFINITIONS,
} from "@/registry/fabricator/shared/lib/sound-recipes"
import {
  getGesture,
  type FeedbackName,
  type FeedbackOptions,
} from "@/registry/native/lib/feedback"
import {
  encodeWav,
  getSoundFileName,
  renderSound,
} from "@/registry/native/lib/sound-synth"
import {
  createSoundGate,
  getHaptic,
  quantizePitch,
} from "@/registry/native/lib/sounds-model"

const IMPACTS = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
}

const NOTIFICATIONS = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
}

const SAMPLE_RATE = 44100

const RECIPES = new Map(
  SOUND_DEFINITIONS.map((sound) => [sound.name, sound.partials])
)

const players = new Map<string, AudioPlayer>()
const shouldPlay = createSoundGate()

let isEnabled = true
let isHapticEnabled = true
let volume = DEFAULT_SOUND_VOLUME
let audioReady: Promise<void> | null = null

export function getSoundsEnabled() {
  return isEnabled
}

/** Turns sounds off. Haptics have their own switch, `setHapticsEnabled`. */
export function setSoundsEnabled(enabled: boolean) {
  isEnabled = enabled
}

export function getHapticsEnabled() {
  return isHapticEnabled
}

export function setHapticsEnabled(enabled: boolean) {
  isHapticEnabled = enabled
}

export function getSoundVolume() {
  return volume
}

/** Master volume, 0 to 1. */
export function setSoundVolume(next: number) {
  volume = Math.min(1, Math.max(0, next))
  for (const player of players.values()) player.volume = volume
}

// Interface sounds sit on top of whatever else is playing, and the ring switch
// silences them, as with any iPhone app's.
function prepareAudio() {
  audioReady ??= setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: "mixWithOthers",
    shouldPlayInBackground: false,
    allowsRecording: false,
  }).catch((error) => {
    audioReady = null
    throw error
  })
  return audioReady
}

/** A sound's player, rendering its file the first time it's asked for. */
function getPlayer(name: FeedbackName, pitch: number) {
  const key = `${name}@${pitch}`
  const existing = players.get(key)
  if (existing) return existing
  const partials = RECIPES.get(name)
  if (!partials) return null
  const file = new File(Paths.cache, getSoundFileName(name, partials, pitch))
  if (!file.exists) {
    file.create({ overwrite: true })
    // Before the player opens it: since expo-file-system 58, write is async.
    file.writeSync(
      encodeWav(
        renderSound(partials, { sampleRate: SAMPLE_RATE, pitch }),
        SAMPLE_RATE
      )
    )
  }
  const player = createAudioPlayer({ uri: file.uri })
  player.volume = volume
  // Back at the start before the next press: a seek takes a moment, and a play
  // issued during one is dropped.
  player.addListener("playbackStatusUpdate", (status) => {
    if (status.didJustFinish) void player.seekTo(0).catch(() => {})
  })
  players.set(key, player)
  return player
}

function canPlayAudio() {
  return isEnabled && volume > 0 && AppState.currentState === "active"
}

/** Warm one player per tick while the sound setting allows it. */
export function preloadSounds() {
  const queue = [...RECIPES.keys()]
  let canceled = false
  const next = async () => {
    const name = queue.shift()
    if (!name || !canPlayAudio()) return
    try {
      await prepareAudio()
      if (canceled || !canPlayAudio()) return
      getPlayer(name, 1)
    } catch {
      // Storage or audio may be unavailable. Retry on demand.
      return
    }
    timer = setTimeout(next, 0)
  }
  let timer = setTimeout(next, 0)
  return () => {
    canceled = true
    clearTimeout(timer)
  }
}

async function playAudio(name: FeedbackName, pitch: number) {
  await prepareAudio()
  if (!canPlayAudio()) return
  const player = getPlayer(name, pitch)
  if (!player) return
  if (player.currentTime > 0) await player.seekTo(0)
  if (canPlayAudio()) player.play()
}

async function playHaptic(name: FeedbackName) {
  const haptic = getHaptic(name)
  if (!haptic) return
  if (haptic.kind === "selection") await Haptics.selectionAsync()
  if (haptic.kind === "impact")
    await Haptics.impactAsync(IMPACTS[haptic.weight])
  if (haptic.kind === "notification") {
    await Haptics.notificationAsync(NOTIFICATIONS[haptic.type])
  }
}

type Pending = { name: FeedbackName; options: FeedbackOptions; gesture: number }
let pending: Pending | null = null

// A control, its surface and a synchronous result share a frame. Wait for
// the winner before starting either the motor or the audio player.
export function playSound(name: FeedbackName, options: FeedbackOptions = {}) {
  if ((!isEnabled && !isHapticEnabled) || AppState.currentState !== "active")
    return
  const gesture = getGesture()
  if (pending?.gesture === gesture) {
    if (
      !pending.options.explicit &&
      (options.explicit || chooseSound(pending.name, name) === name)
    ) {
      pending.name = name
      pending.options = options
    }
    return
  }
  const action = { name, options, gesture }
  pending = action
  requestAnimationFrame(() => {
    if (pending === action) pending = null
    if (
      (!canPlayAudio() && !isHapticEnabled) ||
      AppState.currentState !== "active"
    )
      return
    if (!shouldPlay(action.name, Date.now(), gesture)) return
    if (isHapticEnabled) void playHaptic(action.name).catch(() => {})
    if (canPlayAudio()) {
      void playAudio(
        action.name,
        quantizePitch(action.options.pitch ?? 1)
      ).catch(() => {})
    }
  })
}
