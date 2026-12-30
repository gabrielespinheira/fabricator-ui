"use client"

import * as React from "react"

import {
  deleteComment,
  loadComments,
  postComment,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-api"
import { ME } from "@/registry/bases/__base__/blocks/video-01/lib/video-data"
import {
  sortComments,
  type VideoComment,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"

export type VideoCommentOrder = "top" | "newest"

/** A video's comments. One that can't be posted or deleted is put back. */
export function useVideoComments(
  videoId: string,
  { onSaveError }: { onSaveError: () => void }
) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [comments, setComments] = React.useState<readonly VideoComment[]>([])
  const [order, setOrder] = React.useState<VideoCommentOrder>("top")

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadComments(videoId).then(
      (loaded) => {
        if (!isCurrent) return
        setComments(loaded)
        setStatus("ready")
      },
      () => {
        if (isCurrent) setStatus("error")
      }
    )
    return () => {
      isCurrent = false
    }
  }, [status, videoId])

  const put = (comment: VideoComment) =>
    setComments((current) => [...current, comment])
  const take = (id: string) =>
    setComments((current) => current.filter((comment) => comment.id !== id))

  function post(comment: VideoComment) {
    put(comment)
    postComment(comment).catch(() => {
      take(comment.id)
      onSaveError()
    })
  }

  return {
    status,
    reload: () => setStatus("loading"),
    comments: sortComments(comments, order),
    order,
    setOrder,
    add: (text: string) => {
      const at = Date.now()
      post({
        id: `mine-${at}`,
        videoId,
        person: ME,
        at,
        text,
        likes: 0,
        isMine: true,
      })
    },
    /** Deletes one, and returns how to undo it. */
    remove: (comment: VideoComment) => {
      take(comment.id)
      deleteComment(comment.id).catch(() => {
        put(comment)
        onSaveError()
      })
      return () => post(comment)
    },
  }
}
