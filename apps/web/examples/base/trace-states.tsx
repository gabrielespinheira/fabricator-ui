import { DatabaseIcon } from "lucide-react"

import {
  Trace,
  TraceDescription,
  TraceDuration,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/styles/base-fabricator/ui/trace"

export function TraceStates() {
  return (
    <Trace aria-label="Migration" className="w-full max-w-md">
      <TraceLine status="pending">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Waiting to back up the database</TraceTitle>
      </TraceLine>
      <TraceLine status="running">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Migrating 2 tables</TraceTitle>
        <TraceDescription>orders, invoices</TraceDescription>
        <TraceDuration startedAt={Date.now() - 4200} />
      </TraceLine>
      <TraceLine status="success">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Backed up the database</TraceTitle>
        <TraceDescription>2.4 GB</TraceDescription>
        <TraceDuration startedAt={0} endedAt={38_000} />
      </TraceLine>
      <TraceLine status="warning">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Rebuilt indexes</TraceTitle>
        <TraceDescription>1 index was slow</TraceDescription>
        <TraceDuration startedAt={0} endedAt={12_400} />
      </TraceLine>
      <TraceLine status="error">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Seeding failed</TraceTitle>
        <TraceDescription>Duplicate key in plans</TraceDescription>
        <TraceDuration startedAt={0} endedAt={2_100} />
      </TraceLine>
      <TraceLine status="cancelled">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Vacuum</TraceTitle>
        <TraceDescription>Stopped</TraceDescription>
      </TraceLine>
      <TraceLine status="skipped">
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Warm the cache</TraceTitle>
        <TraceDescription>Skipped on staging</TraceDescription>
      </TraceLine>
      <TraceLine>
        <TraceIcon>
          <DatabaseIcon />
        </TraceIcon>
        <TraceTitle>Migration notes</TraceTitle>
      </TraceLine>
    </Trace>
  )
}
