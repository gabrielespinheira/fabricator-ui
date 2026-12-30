"use client"

import * as React from "react"

import {
  deleteBoard,
  loadBoards,
  saveBoard,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-api"
import { ME } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import {
  type Board,
  type BoardCard,
  changeCard,
  createBoard,
  createId,
  finishCard,
  getUpNext,
  moveToBoard,
  restoreCard,
  sortBoards,
  toDay,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"

const TICK = 30_000

/**
 * The boards, which one is open, and everything a person does to them. A change
 * shows at once and is saved behind it; one that can't be saved is put back,
 * and `onSaveError` says so.
 */
export function useBoards({ onSaveError }: { onSaveError: () => void }) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [boards, setBoards] = React.useState<readonly Board[]>([])
  const [boardId, setBoardId] = React.useState<string | null>(null)
  const [cardId, setCardId] = React.useState<string | null>(null)
  // Zero until the boards are here, which is never on the server: its clock and
  // its day aren't the person's.
  const [now, setNow] = React.useState(0)
  const saves = React.useRef(new Map<string, number>())
  // What the last change left, for one that comes before the next render, or
  // from a toast that has been up for a while.
  const latest = React.useRef(boards)
  const store = (next: readonly Board[]) => {
    latest.current = next
    setBoards(next)
  }

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadBoards().then(
      (loaded) => {
        if (!isCurrent) return
        setNow(Date.now())
        latest.current = loaded
        setBoards(loaded)
        setStatus("ready")
      },
      () => {
        if (isCurrent) setStatus("error")
      }
    )
    return () => {
      isCurrent = false
    }
  }, [status])

  React.useEffect(() => {
    if (status !== "ready") return
    const timer = setInterval(() => setNow(Date.now()), TICK)
    return () => clearInterval(timer)
  }, [status])

  /** Saves what differs. Only the latest save of a board can put it back. */
  function commit(update: (boards: readonly Board[]) => readonly Board[]) {
    const previous = latest.current
    const next = update(previous)
    store(next)
    for (const board of next) {
      const before = previous.find(({ id }) => id === board.id)
      if (before === board) continue
      const turn = (saves.current.get(board.id) ?? 0) + 1
      saves.current.set(board.id, turn)
      saveBoard(board).catch(() => {
        if (saves.current.get(board.id) !== turn) return
        store(
          before
            ? latest.current.map((entry) =>
                entry.id === board.id ? before : entry
              )
            : latest.current.filter(({ id }) => id !== board.id)
        )
        onSaveError()
      })
    }
  }

  const change = (id: string, update: (board: Board) => Board) =>
    commit((list) =>
      list.map((board) => (board.id === id ? update(board) : board))
    )

  const updateCard = (id: string, update: (card: BoardCard) => BoardCard) =>
    commit((list) =>
      list.map((board) =>
        board.cards.some((card) => card.id === id)
          ? changeCard(board, id, update)
          : board
      )
    )

  const today = now ? toDay(new Date(now)) : ""
  const board = boards.find(({ id }) => id === boardId)

  return {
    status,
    reload: () => setStatus("loading"),
    now,
    today,
    boards: sortBoards(boards),
    upNext: today ? getUpNext(boards, ME, today) : [],
    board,
    /** The open card. It stays open while it's dragged or edited, not once it's gone. */
    card: board?.cards.find(({ id }) => id === cardId),
    openBoard: (id: string, openCardId?: string) => {
      setBoardId(id)
      setCardId(openCardId ?? null)
    },
    goHome: () => {
      setBoardId(null)
      setCardId(null)
    },
    openCard: setCardId,
    change,
    changeCard: updateCard,
    comment: (id: string, text: string) => {
      const comment = { id: createId(), personId: ME, at: Date.now(), text }
      setNow(comment.at)
      updateCard(id, (card) => ({
        ...card,
        comments: [...card.comments, comment],
      }))
    },
    /** Files a card under its board's done list, and returns how to undo it. */
    finish: (before: Board, id: string) => {
      change(before.id, (entry) => finishCard(entry, id))
      return () => change(before.id, (entry) => restoreCard(entry, before, id))
    },
    moveToBoard: (id: string, toBoardId: string) => {
      commit((list) => moveToBoard(list, id, toBoardId))
      setCardId(null)
    },
    addBoard: (name: string, backgroundId: string | null) => {
      const added = createBoard(name, backgroundId)
      commit((list) => [...list, added])
      setBoardId(added.id)
      setCardId(null)
    },
    removeBoard: (id: string) => {
      const removed = boards.find((entry) => entry.id === id)
      if (!removed) return
      setBoardId(null)
      setCardId(null)
      store(latest.current.filter((entry) => entry.id !== id))
      deleteBoard(id).catch(() => {
        store([...latest.current, removed])
        onSaveError()
      })
    },
  }
}

export type BoardsController = ReturnType<typeof useBoards>
