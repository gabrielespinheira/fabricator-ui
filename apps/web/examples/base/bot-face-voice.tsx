"use client"

import * as React from "react"
import { MicIcon, SquareIcon } from "lucide-react"
import { getAudioContext, useMicrophone } from "voice-glow"

import { BotFace } from "@/styles/base-fabricator/ui/bot-face"
import { Button } from "@/styles/base-fabricator/ui/button"

/** A getter for how loud a stream is now, 0 to 1. */
function useLoudness(stream: MediaStream | null) {
  const analyser = React.useRef<AnalyserNode | null>(null)
  React.useEffect(() => {
    const context = stream ? getAudioContext() : null
    if (!stream || !context) return
    const source = context.createMediaStreamSource(stream)
    analyser.current = context.createAnalyser()
    source.connect(analyser.current)
    return () => {
      source.disconnect()
      analyser.current = null
    }
  }, [stream])
  return () => {
    if (!analyser.current) return 0
    const samples = new Float32Array(analyser.current.fftSize)
    analyser.current.getFloatTimeDomainData(samples)
    const power = samples.reduce((sum, value) => sum + value * value, 0)
    return Math.min(1, Math.sqrt(power / samples.length) * 8)
  }
}

export function BotFaceVoice() {
  const microphone = useMicrophone()
  const loudness = useLoudness(microphone.stream)
  const isLive = microphone.state === "live"

  return (
    <div className="flex flex-col items-center gap-(--density-gap-24) py-4">
      <BotFace
        state={isLive ? "listening" : "idle"}
        voiceLevel={loudness}
        shape="circle"
        color="blue"
        eyes="pill"
        size="lg"
      />
      <p role="status" className="type-sm text-muted-foreground">
        {isLive
          ? "Listening"
          : microphone.state === "denied"
            ? "The microphone is blocked in this browser"
            : "It moves with your voice"}
      </p>
      <Button
        variant={isLive ? "outline" : "default"}
        onClick={() => (isLive ? microphone.stop() : void microphone.start())}
      >
        {isLive ? <SquareIcon /> : <MicIcon />}
        {isLive ? "Stop" : "Talk to it"}
      </Button>
    </div>
  )
}
