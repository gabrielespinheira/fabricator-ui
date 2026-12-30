"use client"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  completeTask,
  NORTHWIND,
  type PersonId,
  type SaasApp,
  type SaasNotify,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

export type SaasDecision = {
  id: string
  person: PersonId
  app: SaasApp
  recordId: string
  title: string
  text: string
  /** What is left to press, or what became of it. */
  action: string
  done?: string
  decide: () => void
}

/** Decisions people wait for, each settled from Home in the app it is from. */
export function useSaasDecisions(notify: SaasNotify): SaasDecision[] {
  const { state, dispatch, open } = useSaas()
  const linkedDoc = state.docs.find(({ id }) => id === NORTHWIND.doc)
  const question = linkedDoc?.comments[0]
  const mail = state.mails.find(({ id }) => id === NORTHWIND.mail)

  return [
    {
      id: "fix",
      person: "daniel",
      app: "files",
      recordId: NORTHWIND.file,
      title: "Merge the export fix",
      text: "Daniel: The fix is up. Can you look?",
      action: "Merge",
      done: state.isMerged ? "Merged" : undefined,
      decide: () => {
        dispatch({ type: "merge" })
        notify("Merged. Fix shipped updated 6 other apps", {
          label: "See Support",
          onClick: () => open("support", NORTHWIND.case),
        })
      },
    },
    {
      id: "discount",
      person: "maya",
      app: "docs",
      recordId: NORTHWIND.doc,
      title: "Agree the discount limit",
      text: "Maya: Is 10% our limit here?",
      action: "Yes, 10%",
      done: question ? undefined : "Agreed",
      decide: () => {
        if (!linkedDoc || !question) return
        dispatch({
          type: "comment-resolve",
          id: linkedDoc.id,
          commentId: question.id,
        })
        dispatch({
          type: "doc",
          id: linkedDoc.id,
          patch: {
            markdown: completeTask(
              linkedDoc.markdown,
              "Agree the discount limit"
            ),
          },
        })
        notify("Maya knows 10% is the limit, and the brief is updated")
      },
    },
    {
      id: "price",
      person: "sofia",
      app: "mail",
      recordId: NORTHWIND.mail,
      title: "Confirm Northwind’s price",
      text: "Sofia: Does it stay at $84,000?",
      action: "Confirm",
      done: mail?.replies.length ? "Answered" : undefined,
      decide: () => {
        dispatch({
          type: "mail-reply",
          id: NORTHWIND.mail,
          text: "Hi Sofia, yes, the price stays at $84,000 for 2027. Talk at 2.",
        })
        dispatch({ type: "mail-read", id: NORTHWIND.mail })
        notify("Sofia has your answer", {
          label: "See the reply",
          onClick: () => open("mail", NORTHWIND.mail),
        })
      },
    },
  ]
}
