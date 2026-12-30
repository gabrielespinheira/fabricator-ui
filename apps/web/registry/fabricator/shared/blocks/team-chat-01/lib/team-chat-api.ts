import {
  ROOMS,
  SAMPLE_ARRIVALS,
  SAMPLE_REPLIES,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  type Room,
  type TeamMessage,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"

// The one file to replace. It answers like a server would, from the sample in
// lib/team-chat-data: point these two functions at yours, and the loading,
// sending and failed states follow.

export type TeamChatEvent =
  | { type: "message"; roomId: string; threadId?: string; message: TeamMessage }
  | { type: "typing"; roomId: string; threadId?: string; personId: string }

export type TeamChatConnection = {
  /** Resolves once the server has the message, and rejects when it can't. */
  send: (
    message: TeamMessage,
    to: { roomId: string; threadId?: string }
  ) => Promise<void>
  close: () => void
}

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

/** Every room the person is in, with its latest messages. */
export async function loadRooms(): Promise<Room[]> {
  await wait(600)
  return ROOMS
}

/** The live feed. In the sample, someone reads what you send and answers. */
export function connectTeamChat(
  onEvent: (event: TeamChatEvent) => void,
  clock: () => number
): TeamChatConnection {
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const turns: Record<string, number> = {}
  let count = 0

  const later = (delay: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      run()
    }, delay)
    timers.add(timer)
  }

  const receive = (
    { authorId, text }: { authorId: string; text: string },
    to: { roomId: string; threadId?: string }
  ) => {
    count += 1
    const id = `sample-${count}`
    onEvent({
      type: "message",
      ...to,
      message: { id, authorId, text, sentAt: clock() },
    })
  }

  for (const { after, roomId, ...message } of SAMPLE_ARRIVALS) {
    later(after, () => receive(message, { roomId }))
  }

  return {
    async send(_message, to) {
      await wait(450)
      const key = to.threadId ? "thread" : to.roomId
      const replies = SAMPLE_REPLIES[key] ?? []
      const turn = turns[key] ?? 0
      turns[key] = turn + 1
      const reply = replies[turn % replies.length]
      if (!reply) return
      later(1200, () =>
        onEvent({ type: "typing", ...to, personId: reply.authorId })
      )
      later(3200, () => receive(reply, to))
    },
    close() {
      for (const timer of timers) clearTimeout(timer)
    },
  }
}
