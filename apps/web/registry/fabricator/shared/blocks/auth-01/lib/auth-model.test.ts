import { afterEach, describe, expect, it, vi } from "vitest"

import {
  AUTH_VIEWS,
  type AuthView,
  CODE_VIEWS,
  formatCountdown,
  getAuthFailure,
  getAuthLinkInfo,
  getAuthViewInfo,
  getCodeError,
  getConfirmPasswordError,
  getEmailError,
  getInbox,
  getNewPasswordError,
  getPasswordHint,
  getProviderMessage,
  normalizeCode,
  parseAuthView,
  resolveAuthView,
  settleAuth,
} from "@/registry/fabricator/shared/blocks/auth-01/lib/auth-model"

describe("parseAuthView", () => {
  it("opens the view a link names, and sign in for anything else", () => {
    expect(parseAuthView("sign-up")).toBe("sign-up")
    expect(parseAuthView("")).toBe("sign-in")
    expect(parseAuthView("access_token=abc")).toBe("sign-in")
    expect(parseAuthView("toString")).toBe("sign-in")
  })
})

describe("resolveAuthView", () => {
  const email = "ada@acme.com"

  it("sends a step whose code is gone back to where it started", () => {
    const entries: [AuthView, AuthView][] = [
      ["confirm-sign-in", "sign-in"],
      ["confirm-sign-up", "sign-up"],
      ["reset-code", "forgot-password"],
      ["new-password", "forgot-password"],
      ["password-updated", "forgot-password"],
    ]
    for (const [view, entry] of entries) {
      expect(resolveAuthView(view, {})).toBe(entry)
    }
  })

  it("shows a code's own view once it is sent", () => {
    for (const purpose of ["sign-in", "sign-up", "reset-password"] as const) {
      const view = CODE_VIEWS[purpose]
      expect(resolveAuthView(view, { sent: { email, purpose } })).toBe(view)
    }
  })

  it("never takes a sign-up code for a password reset", () => {
    const sent = { email, purpose: "sign-up" } as const
    expect(resolveAuthView("new-password", { sent, code: "123456" })).toBe(
      "forgot-password"
    )
  })

  it("asks for a new password only after the code was checked", () => {
    const sent = { email, purpose: "reset-password" } as const
    expect(resolveAuthView("new-password", { sent })).toBe("forgot-password")
    expect(resolveAuthView("new-password", { sent, code: "123456" })).toBe(
      "new-password"
    )
  })

  it("starts every flow at a view that needs nothing", () => {
    for (const { entry } of Object.values(AUTH_VIEWS)) {
      expect(resolveAuthView(entry, {})).toBe(entry)
    }
  })
})

describe("getEmailError", () => {
  it("asks for an address, then for a valid one", () => {
    expect(getEmailError("")).toBe("Enter your email address.")
    expect(getEmailError("ada@")).toBe(
      "Enter an email address like ada@acme.com."
    )
    expect(getEmailError(" ada@acme.com ")).toBeUndefined()
  })
})

describe("getNewPasswordError", () => {
  it("follows the password rules", () => {
    expect(getNewPasswordError("")).toBe("Choose a password.")
    expect(getNewPasswordError("longenough")).toBe(
      "Use 8+ characters, with a number or symbol."
    )
    expect(getNewPasswordError("longenough!")).toBeUndefined()
  })

  it("asks for the length the server wants", () => {
    expect(getPasswordHint(10)).toBe("10+ characters, 1 number or symbol")
    expect(getNewPasswordError("ninechar1", 10)).toBe(
      "Use 10+ characters, with a number or symbol."
    )
  })
})

describe("getConfirmPasswordError", () => {
  it("wants the same password, to the letter", () => {
    expect(getConfirmPasswordError("longenough!", "")).toBe(
      "Enter your password again."
    )
    expect(getConfirmPasswordError("longenough!", "Longenough!")).toBe(
      "The passwords don't match."
    )
    expect(getConfirmPasswordError("longenough!", "longenough! ")).toBe(
      "The passwords don't match."
    )
    expect(
      getConfirmPasswordError("longenough!", "longenough!")
    ).toBeUndefined()
  })
})

describe("the code", () => {
  it("keeps the digits of a code pasted the way emails write it", () => {
    expect(normalizeCode("482 913")).toBe("482913")
    expect(normalizeCode("Your code is 482-913.\n")).toBe("482913")
  })

  it("wants all six digits", () => {
    expect(getCodeError("12345")).toBe("Enter all 6 digits of the code.")
    expect(getCodeError("123456")).toBeUndefined()
  })

  it("counts down in minutes and two-digit seconds", () => {
    expect(formatCountdown(30)).toBe("0:30")
    expect(formatCountdown(65)).toBe("1:05")
  })
})

describe("getAuthFailure", () => {
  it("puts an address that can't be used on its field, with the way on", () => {
    expect(getAuthFailure("unknown-email")).toMatchObject({
      place: "email",
      link: { view: "sign-up" },
    })
    expect(getAuthFailure("email-taken")).toMatchObject({
      place: "email",
      link: { view: "sign-in" },
    })
  })

  it("lets people ask for a new code the moment theirs expires", () => {
    expect(getAuthFailure("expired-code").canResendNow).toBe(true)
    expect(getAuthFailure("invalid-code").canResendNow).toBeUndefined()
  })
})

describe("getProviderMessage", () => {
  it("names the provider", () => {
    expect(getProviderMessage("apple", "cancelled")).toBe(
      "Apple was closed before it finished."
    )
    expect(getProviderMessage("google", "network")).toBe(
      "We couldn't reach Google. Check your connection."
    )
  })
})

describe("settleAuth", () => {
  afterEach(() => vi.restoreAllMocks())

  it("turns a call that throws into a refusal, and logs it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const error = new Error("offline")
    expect(await settleAuth(() => Promise.reject(error))).toEqual({
      ok: false,
      error: "unknown",
    })
    expect(log).toHaveBeenCalledWith(error)
  })
})

describe("getInbox", () => {
  it("knows the inbox of a personal address", () => {
    expect(getInbox(" Ada@Outlook.com")?.name).toBe("Outlook")
  })

  it("doesn't guess where a company keeps its mail", () => {
    expect(getInbox("ada@acme.com")).toBeNull()
    expect(getInbox("ada@gmail.com.evil.io")).toBeNull()
  })
})

describe("confirming with a link", () => {
  it("says what the email holds", () => {
    expect(getAuthViewInfo("confirm-sign-up", "link").lead).not.toBe(
      getAuthViewInfo("confirm-sign-up", "code").lead
    )
    expect(getAuthViewInfo("sign-in", "link")).toEqual(AUTH_VIEWS["sign-in"])
  })

  it("asks for a password once a reset link is checked", () => {
    const link = { purpose: "reset-password", status: "ready" } as const
    expect(getAuthLinkInfo(link).title).toBe(AUTH_VIEWS["new-password"].title)
  })

  it("explains each link that doesn't work", () => {
    const leads = (
      ["expired-link", "wrong-device", "email-taken"] as const
    ).map(
      (error) =>
        getAuthLinkInfo({ purpose: "sign-up", status: "failed", error }).lead
    )
    expect(new Set(leads).size).toBe(3)
  })
})

describe("minPasswordLength", () => {
  it("follows the backend's own rule", () => {
    expect(getNewPasswordError("abcdefghi1", 10)).toBeUndefined()
    expect(getNewPasswordError("abcdefgh1", 10)).toContain("10")
  })
})
