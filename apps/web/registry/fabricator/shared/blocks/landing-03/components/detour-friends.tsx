"use client"

import * as React from "react"

import {
  DetourHeading,
  DetourSection,
} from "@/registry/bases/__base__/blocks/landing-03/components/detour-section"
import { DINNERS } from "@/registry/bases/__base__/blocks/landing-03/lib/detour-data"
import { Avatar, AvatarGroup } from "@/registry/bases/__base__/ui/avatar"
import { Card, CardContent } from "@/registry/bases/__base__/ui/card"

const PEOPLE = 4

/** Three friends, three opinions: the visitor's vote settles it. */
export function DetourFriends() {
  const [vote, setVote] = React.useState<string | null>(null)
  const winner = DINNERS.find(({ id }) => id === vote)

  return (
    <DetourSection id="friends">
      <DetourHeading id="friends" title="Four friends, one dinner">
        Everyone votes from a link, nobody makes an account, and the group chat
        gets its evening back.
      </DetourHeading>
      <div className="relative mt-12 flex flex-col lg:block">
        <img
          src="/media/landing/dinner.webp"
          alt="Four friends laughing over dinner at a small table in the street"
          width={1400}
          height={933}
          loading="lazy"
          decoding="async"
          className="aspect-[3/2] w-full rounded-(--radius-card) object-cover lg:aspect-[16/9.500]"
        />
        <Card className="z-1 mx-3 -mt-16 lg:absolute lg:end-8 lg:bottom-8 lg:m-0 lg:w-[23rem]">
          <CardContent className="flex flex-col gap-(--density-gap-16)">
            <div>
              <h3
                id="vote-title"
                className="text-[22px] leading-tight font-semibold tracking-[-0.03em]"
              >
                {winner ? `${winner.name} it is` : "It’s a tie. You decide."}
              </h3>
              <p role="status" className="mt-1 text-muted-foreground">
                {winner
                  ? "Table for four at 20:30, added to Saturday."
                  : "Marta, Joel and Inês have voted."}
              </p>
            </div>
            <div
              role="group"
              aria-labelledby="vote-title"
              className="flex flex-col gap-(--density-gap-8)"
            >
              {DINNERS.map(({ id, name, text, votes }) => {
                const isMine = vote === id
                const voters = isMine ? [...votes, "You"] : votes
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isMine}
                    onClick={() => setVote(isMine ? null : id)}
                    className="relative isolate flex cursor-pointer items-center gap-(--density-12) overflow-hidden rounded-(--radius-control) bg-muted p-(--density-12) text-start outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:text-primary-foreground"
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        scale: `${isMine ? 1 : votes.length / PEOPLE} 1`,
                      }}
                      data-mine={isMine || undefined}
                      className="absolute inset-0 -z-10 origin-left bg-foreground/6 transition-[scale,background-color] duration-settle ease-settle data-mine:bg-primary rtl:origin-right"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold tracking-[-0.015em]">
                        {name}
                      </span>
                      <span className="block opacity-80">{text}</span>
                    </span>
                    <AvatarGroup>
                      {voters.map((voter) => (
                        <Avatar key={voter} alt={voter} fallback={voter[0]} />
                      ))}
                    </AvatarGroup>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </DetourSection>
  )
}
