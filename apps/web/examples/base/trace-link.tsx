import { ShieldCheckIcon } from "lucide-react"

import {
  Trace,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/styles/base-fabricator/ui/trace"

export function TraceLink() {
  return (
    <Trace aria-label="Checks" className="w-full max-w-md">
      <TraceLine status="success" render={<a href="#checks" />}>
        <TraceIcon>
          <ShieldCheckIcon />
        </TraceIcon>
        <TraceTitle>Type check</TraceTitle>
        <TraceDescription>0 errors</TraceDescription>
      </TraceLine>
      <TraceLine
        status="error"
        render={
          <a
            href="https://fabricator.sharphaw.com/docs/components/trace"
            target="_blank"
            rel="noreferrer"
          />
        }
      >
        <TraceIcon />
        <TraceTitle>End-to-end tests</TraceTitle>
        <TraceDescription>3 failed · Open the run</TraceDescription>
      </TraceLine>
      <TraceLine status="running" render={<button type="button" />}>
        <TraceIcon />
        <TraceTitle>Visual review</TraceTitle>
        <TraceDescription>Click to follow</TraceDescription>
      </TraceLine>
    </Trace>
  )
}
