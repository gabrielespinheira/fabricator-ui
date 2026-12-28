// The words of a shared canvas, the tool that pins a comment and what times
// and places comments need. The web and native parts draw from here.

import { type ReactNode } from "react"

import { defineCanvasCommand } from "./canvas-command-model"
import { type CanvasApi } from "./canvas-controller"
import { type CanvasKit, defineCanvasKit } from "./canvas-kit-model"
import { type CanvasPosition } from "./canvas-model"
import { defineCanvasTool } from "./canvas-tool-model"

/** A point on the canvas, measured from a node's corner when it's on one. */
type CanvasCommentPlace = CanvasPosition & { nodeId?: string }

const CANVAS_LIVE_LABELS = {
  /** Someone who gave no name. */
  someone: "Someone",
  people: "People here",
  /** What pressing a person does. */
  goTo: (name: string) => `Go to what ${name} is looking at`,
  others: (count: number) => `${count} more`,
  offline: "Offline",
  offlineNote: "You can go on. Your changes join when you're back.",
  /** What a colleague deleted while it was selected here. */
  deleted: (name: string, what: string) => `${name} deleted ${what}.`,
  things: (count: number) => `${count} things`,

  comment: "Comment",
  comments: "Comments",
  newComment: "New comment",
  /** A pin, in words. */
  thread: (name: string, text: string) => `${name}: ${text}`,
  unread: "New",
  replies: (count: number) => (count === 1 ? "1 reply" : `${count} replies`),
  write: "Write a comment",
  reply: "Reply",
  send: "Send",
  resolve: "Resolve",
  reopen: "Reopen",
  resolved: "Resolved",
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  close: "Close",
  delete: "Delete",
  deletedComment: "Comment deleted",
  undo: "Undo",
  edited: "Edited",
  /** The menu beside a message. */
  more: "More",
  justNow: "Just now",
  minutesAgo: (count: number) => `${count} min ago`,
  hoursAgo: (count: number) => `${count} h ago`,
  noComments: "No comments",
  noCommentsNote: "Pick the comment tool, then press where it belongs.",
}

type CanvasLiveLabels = typeof CANVAS_LIVE_LABELS

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** How long ago for a day, then the date. */
function formatCommentTime(
  time: number,
  now: number,
  labels: CanvasLiveLabels = CANVAS_LIVE_LABELS
): string {
  const elapsed = now - time
  if (elapsed < MINUTE) return labels.justNow
  if (elapsed < HOUR) return labels.minutesAgo(Math.floor(elapsed / MINUTE))
  if (elapsed < 24 * HOUR) return labels.hoursAgo(Math.floor(elapsed / HOUR))
  const date = new Date(time)
  const isThisYear = date.getFullYear() === new Date(now).getFullYear()
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(isThisYear ? {} : { year: "numeric" }),
  })
}

/** Where a comment made at a point goes: on the smallest node there, or none. */
function getCommentPlace(
  api: Pick<CanvasApi, "getNodes" | "getNodeBounds">,
  point: CanvasPosition
): CanvasCommentPlace {
  let nearest: { id: string; x: number; y: number; area: number } | null = null
  for (const { id, hidden } of api.getNodes()) {
    const box = hidden ? null : api.getNodeBounds(id)
    if (!box) continue
    const isInside =
      point.x >= box.x &&
      point.y >= box.y &&
      point.x <= box.x + box.width &&
      point.y <= box.y + box.height
    const area = box.width * box.height
    // Of two the same size, the later one is on top.
    if (isInside && (!nearest || area <= nearest.area))
      nearest = { id, x: box.x, y: box.y, area }
  }
  return nearest
    ? { nodeId: nearest.id, x: point.x - nearest.x, y: point.y - nearest.y }
    : { x: point.x, y: point.y }
}

const COMMENT_TOOL = "comment"

/** The comment tool and command, which also work on a canvas one can only view. */
function createCommentKit({
  icon,
  labels,
  onComment,
}: {
  icon?: ReactNode
  labels: CanvasLiveLabels
  onComment: (place: CanvasCommentPlace) => void
}): CanvasKit {
  return defineCanvasKit({
    name: "comments",
    tools: [
      defineCanvasTool({
        id: COMMENT_TOOL,
        label: labels.comment,
        icon,
        shortcut: "shift+c",
        gesture: "place",
        mode: "any",
        commit: ({ point }, { api }) => onComment(getCommentPlace(api, point)),
      }),
    ],
    commands: [
      defineCanvasCommand({
        id: "comment",
        label: labels.comment,
        icon,
        group: "comment",
        surfaces: ["node-menu", "pane-menu"],
        mode: "any",
        run: ({ api, target }) => {
          if (target?.kind === "pane") {
            onComment(getCommentPlace(api, target.at))
            return
          }
          const id = target?.kind === "node" ? target.id : undefined
          const box = id === undefined ? null : api.getNodeBounds(id)
          // At its end corner, where a pin covers the least of it.
          if (id !== undefined && box)
            onComment({ nodeId: id, x: box.width, y: 0 })
        },
      }),
    ],
  })
}

export {
  CANVAS_LIVE_LABELS,
  COMMENT_TOOL,
  createCommentKit,
  formatCommentTime,
  getCommentPlace,
  type CanvasCommentPlace,
  type CanvasLiveLabels,
}
