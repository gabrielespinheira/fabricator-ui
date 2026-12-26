import { BotFace } from "@/styles/base-fabricator/ui/bot-face"

export function BotFaceEyes() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-(--density-gap-24)">
      <BotFace eyes="slant" color="violet" aria-label="Slanted eyes" />
      <BotFace eyes="dots" shape="pill" color="teal" aria-label="Dot eyes" />
      <BotFace
        eyes="square"
        shape="hexagon"
        color="orange"
        aria-label="Square eyes"
      />
      <BotFace eyes="pill" shape="circle" color="blue" aria-label="Pill eyes" />
      <BotFace
        eyes="round"
        shape="flower"
        color="pink"
        aria-label="Round eyes"
      />
    </div>
  )
}
