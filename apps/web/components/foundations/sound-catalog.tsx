import { DemoFrame } from "@/components/foundations/demo-frame"
import { SoundPreview } from "@/components/foundations/sound-demos"
import { renderSound } from "@/registry/native/lib/sound-synth"
import { getAudioPeaks } from "@/styles/base-fabricator/lib/audio-player-model"
import {
  SOUND_DEFINITIONS,
  type SoundPartial,
} from "@/styles/base-fabricator/lib/sound-recipes"
import { SOUNDS, type SoundName } from "@/styles/base-fabricator/lib/sounds"

// Keep both sides of each interaction on the same row, including when
// tabbing through the catalogue. The public sound order stays unchanged.
const unpaired = new Set<SoundName>(["pick", "alert", "notch"])

// Render the same recipes as the native player at build time. Send only the
// bar heights to the browser. Compress the peaks so a soft tail stays visible.
function waveform(partials: SoundPartial[]) {
  const samples = renderSound(partials, { sampleRate: 44100 })
  const peaks = getAudioPeaks(
    samples.map((sample) => Math.sqrt(Math.abs(sample))),
    24
  )
  const max = Math.max(0.01, ...peaks)
  return peaks.map((value) => Math.round((13 * value) / max))
}

export function SoundCatalog() {
  const previews = SOUNDS.map((sound, index) => ({
    sound,
    bars: waveform(SOUND_DEFINITIONS[index].partials),
  }))
  const groups = Object.groupBy(previews, ({ sound }) => sound.category)
  return (
    <DemoFrame
      className="@container flex-col items-stretch gap-6 p-3 sm:p-5"
      data-sound="none"
    >
      {Object.entries(groups).map(([category, items]) => (
        <section key={category} className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold text-foreground">{category}</h3>
          <div className="grid gap-2 @min-[41rem]:grid-cols-2">
            {items
              .sort(
                (a, b) =>
                  Number(unpaired.has(a.sound.name)) -
                  Number(unpaired.has(b.sound.name))
              )
              .map(({ sound, bars }) => (
                <SoundPreview key={sound.name} sound={sound} bars={bars} />
              ))}
          </div>
        </section>
      ))}
    </DemoFrame>
  )
}
