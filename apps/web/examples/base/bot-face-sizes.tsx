import { BotFace } from "@/styles/base-fabricator/ui/bot-face"

export function BotFaceSizes() {
  return (
    <div className="flex flex-wrap items-end justify-center gap-(--density-gap-24)">
      <BotFace size="sm" color="violet" aria-label="Small assistant" />
      <BotFace color="info" shape="circle" aria-label="Default assistant" />
      <BotFace
        size="lg"
        color="success"
        shape="flower"
        aria-label="Large assistant"
      />
      <BotFace
        size="xl"
        color="amber"
        shape="blob"
        aria-label="Extra large assistant"
      />
    </div>
  )
}
