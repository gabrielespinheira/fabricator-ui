import {
  type AuthActions,
  type AuthResult,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"

// Stand-in answers, so every screen can be tried before there is a server.
// Replace this file with calls to your auth library. To see each answer:
//
// - Sign in: unconfirmed@acme.com asks for a code; unknown@, limited@ and
//   offline@acme.com are refused, and so is a password under 8 characters.
// - Sign up: taken@acme.com and offline@acme.com are refused.
// - Codes: 000000 is wrong and 111111 has expired. Any other code works.
// - New password: "expired-1" finds that the code expired meanwhile.
// - Apple is the window someone closes.

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const OK: AuthResult = { ok: true }

export const sampleAuthActions: AuthActions = {
  async signIn({ email, password }) {
    await wait(900)
    if (email === "unknown@acme.com") {
      return { ok: false, error: "unknown-email" }
    }
    if (email === "offline@acme.com") return { ok: false, error: "network" }
    if (email === "limited@acme.com") {
      return { ok: false, error: "too-many-attempts" }
    }
    if (password.length < 8) return { ok: false, error: "wrong-password" }
    return { ok: true, needsCode: email === "unconfirmed@acme.com" }
  },

  async signUp({ email }) {
    await wait(900)
    if (email === "taken@acme.com") return { ok: false, error: "email-taken" }
    if (email === "offline@acme.com") return { ok: false, error: "network" }
    return { ok: true, needsCode: true }
  },

  async continueWith(provider) {
    await wait(1600)
    return provider === "apple" ? { ok: false, error: "cancelled" } : OK
  },

  // Succeeds for any address, so a reset never reveals who has an account.
  async sendCode({ email }) {
    await wait(800)
    return email === "offline@acme.com" ? { ok: false, error: "network" } : OK
  },

  async verifyCode({ code }) {
    await wait(700)
    if (code === "000000") return { ok: false, error: "invalid-code" }
    if (code === "111111") return { ok: false, error: "expired-code" }
    return OK
  },

  async resetPassword({ password }) {
    await wait(800)
    return password === "expired-1" ? { ok: false, error: "expired-code" } : OK
  },
}
