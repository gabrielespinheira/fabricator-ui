import { describe, expect, it } from "vitest"

import {
  countUnreadMessages,
  formatUnreadCount,
  getSeenMessageId,
  getPlaceShift,
  getUnreadLabel,
  shouldLoadEarlier,
  shouldReleaseReplySpace,
} from "@/registry/fabricator/shared/lib/message-scroller-controls-model"

describe("getSeenMessageId", () => {
  it("takes the newest message while the reader is at the end", () => {
    expect(
      getSeenMessageId({
        messageIds: ["a", "b", "c"],
        seenId: "a",
        atEnd: true,
      })
    ).toBe("c")
  })

  it("keeps the last message seen while the reader is away from the end", () => {
    expect(
      getSeenMessageId({
        messageIds: ["a", "b", "c"],
        seenId: "a",
        atEnd: false,
      })
    ).toBe("a")
  })

  it("starts from the newest message when the seen one is gone", () => {
    expect(
      getSeenMessageId({ messageIds: ["x", "y"], seenId: "a", atEnd: false })
    ).toBe("y")
  })

  it("has nothing seen in an empty conversation", () => {
    expect(
      getSeenMessageId({ messageIds: [], seenId: "a", atEnd: false })
    ).toBeUndefined()
  })
})

describe("countUnreadMessages", () => {
  it("counts the messages after the last one seen", () => {
    expect(countUnreadMessages(["a", "b", "c", "d"], "b")).toBe(2)
  })

  it("does not count older messages loaded above the seen one", () => {
    expect(countUnreadMessages(["old-1", "old-2", "a", "b"], "b")).toBe(0)
  })

  it("is zero when nothing was seen", () => {
    expect(countUnreadMessages(["a"], undefined)).toBe(0)
  })
})

describe("formatUnreadCount", () => {
  it("shows the number up to 99", () => {
    expect(formatUnreadCount(1)).toBe("1")
    expect(formatUnreadCount(99)).toBe("99")
  })

  it("caps longer counts", () => {
    expect(formatUnreadCount(100)).toBe("99+")
  })
})

describe("getUnreadLabel", () => {
  it("names the direction alone without new messages", () => {
    expect(getUnreadLabel("end", 0)).toBe("Scroll to end")
    expect(getUnreadLabel("start", 4)).toBe("Scroll to start")
  })

  it("adds the count to the end button", () => {
    expect(getUnreadLabel("end", 1)).toBe("Scroll to end, 1 new message")
    expect(getUnreadLabel("end", 3)).toBe("Scroll to end, 3 new messages")
  })
})

describe("shouldLoadEarlier", () => {
  const ready = {
    isNear: true,
    hasMore: true,
    loading: false,
    isPositioning: false,
  }

  it("loads when the start comes near and more history exists", () => {
    expect(shouldLoadEarlier(ready)).toBe(true)
  })

  it("waits while a load runs or the history has ended", () => {
    expect(shouldLoadEarlier({ ...ready, loading: true })).toBe(false)
    expect(shouldLoadEarlier({ ...ready, hasMore: false })).toBe(false)
  })

  it("waits until the scroller has taken its opening position", () => {
    expect(shouldLoadEarlier({ ...ready, isPositioning: true })).toBe(false)
  })

  it("does nothing while the start is far away", () => {
    expect(shouldLoadEarlier({ ...ready, isNear: false })).toBe(false)
  })
})

describe("shouldReleaseReplySpace", () => {
  const settled = {
    wasBusy: true,
    isBusy: false,
    spaceHeight: 180,
    distanceFromEnd: 0,
    threshold: 8,
  }

  it("releases the space held for a reply once it finishes at the end", () => {
    expect(shouldReleaseReplySpace(settled)).toBe(true)
  })

  it("holds it while the reply is still coming", () => {
    expect(
      shouldReleaseReplySpace({ ...settled, wasBusy: true, isBusy: true })
    ).toBe(false)
  })

  it("does nothing when no reply just finished", () => {
    expect(shouldReleaseReplySpace({ ...settled, wasBusy: false })).toBe(false)
  })

  it("does nothing when no space is held", () => {
    expect(shouldReleaseReplySpace({ ...settled, spaceHeight: 0 })).toBe(false)
  })

  it("leaves a reader who scrolled away where they are", () => {
    expect(shouldReleaseReplySpace({ ...settled, distanceFromEnd: 240 })).toBe(
      false
    )
  })

  it("counts the end within the threshold", () => {
    expect(shouldReleaseReplySpace({ ...settled, distanceFromEnd: 8 })).toBe(
      true
    )
  })
})

describe("getPlaceShift", () => {
  const place = {
    nativeAnchoring: false,
    wasAtEnd: false,
    recordedTop: 40,
  }

  it("moves the view by how far the reader's row moved", () => {
    expect(getPlaceShift({ ...place, top: -160 })).toBe(-200)
    expect(getPlaceShift({ ...place, top: 140 })).toBe(100)
  })

  it("leaves sub-pixel moves alone", () => {
    expect(getPlaceShift({ ...place, top: 40.3 })).toBe(0)
  })

  it("leaves the view to the browser and to following", () => {
    expect(getPlaceShift({ ...place, top: -160, nativeAnchoring: true })).toBe(
      0
    )
    expect(getPlaceShift({ ...place, top: -160, wasAtEnd: true })).toBe(0)
  })
})
