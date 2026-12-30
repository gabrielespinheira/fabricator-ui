"use client"

import * as React from "react"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  createId,
  ME,
  type PersonId,
  type SaasChat,
  type SaasChatMessage,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

const ANSWERS = ["Perfect, thank you 🙌", "Got it 👍", "On it", "Sounds good"]

/**
 * Sends a message and plays the other side of the chat: they start to type,
 * then answer. Replace the timers with your messages' subscription.
 */
export function useSaasChat(chat: SaasChat | undefined) {
  const { dispatch } = useSaas()
  const [typing, setTyping] = React.useState<{ id: string; by: PersonId }>()
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>())
  const answers = React.useRef(0)

  React.useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const wait = (delay: number, then: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      then()
    }, delay)
    timers.current.add(timer)
  }

  const send = (
    message: Pick<SaasChatMessage, "text" | "link" | "replyTo">
  ) => {
    if (!chat) return
    const { id } = chat
    const by =
      chat.messages.findLast(
        ({ author }) => author !== ME && author !== "assist"
      )?.author ??
      chat.memberIds[0] ??
      ME
    dispatch({
      type: "chat-message",
      id,
      message: {
        id: createId("message"),
        author: ME,
        time: "Now",
        receipt: "sent",
        ...message,
      },
    })
    wait(700, () => setTyping({ id, by }))
    wait(2300, () => {
      setTyping(undefined)
      dispatch({
        type: "chat-message",
        id,
        message: {
          id: createId("message"),
          author: by,
          time: "Now",
          text: ANSWERS[answers.current++ % ANSWERS.length],
        },
      })
    })
  }

  return { send, typingId: typing?.id === chat?.id ? typing?.by : undefined }
}
