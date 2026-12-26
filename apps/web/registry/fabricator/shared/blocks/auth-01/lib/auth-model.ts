// What the auth screens know, with no React and no browser: the views and how
// they lead to each other, the checks on each field, and what each refusal says.

/** What a code confirms. */
export type CodePurpose = "sign-in" | "sign-up" | "reset-password"

export type AuthProvider = "google" | "apple"

export type AuthMethod = AuthProvider | "email"

export type AuthError =
  | "wrong-password"
  | "unknown-email"
  | "email-taken"
  | "invalid-code"
  | "expired-code"
  | "weak-password"
  | "too-many-attempts"
  | "cancelled"
  | "network"
  | "unknown"

/** What an email holds: a code to type, or a link that opens the app. */
export type AuthConfirmation = "code" | "link"

/** Why a link can't be used. */
export type AuthLinkError =
  "expired-link" | "wrong-device" | "email-taken" | "unknown"

/** The emailed link that opened this page, as your auth library answers it. */
export type AuthLink = {
  purpose: "sign-up" | "reset-password"
  /** "ready" lets the person choose a password, or into the app. */
  status: "checking" | "ready" | "failed"
  error?: AuthLinkError
  /** Opens the same link in the app, for one that started there. */
  appUrl?: string
}

/**
 * `needsCode` says the server has just emailed a code or a link, and the
 * person is in once they use it. `isSignedIn` says a new password also signed
 * them in.
 */
export type AuthResult =
  | { ok: true; needsCode?: boolean; isSignedIn?: boolean }
  | { ok: false; error: AuthError }

/** Everything the screens ask of a server: map these to your auth library. */
export type AuthActions = {
  signIn: (values: { email: string; password: string }) => Promise<AuthResult>
  signUp: (values: {
    name: string
    email: string
    password: string
  }) => Promise<AuthResult>
  continueWith: (provider: AuthProvider) => Promise<AuthResult>
  /** Emails a reset code, and sends any code again. */
  sendCode: (values: {
    email: string
    purpose: CodePurpose
  }) => Promise<AuthResult>
  /** Signs the person in, unless the code is for a new password. */
  verifyCode: (values: {
    email: string
    code: string
    purpose: CodePurpose
  }) => Promise<AuthResult>
  resetPassword: (values: {
    email: string
    code: string
    password: string
  }) => Promise<AuthResult>
}

export type AuthView =
  | "sign-in"
  | "confirm-sign-in"
  | "sign-up"
  | "confirm-sign-up"
  | "forgot-password"
  | "reset-code"
  | "new-password"
  | "password-updated"

type AuthViewInfo = {
  title: string
  /** One line on a phone, about 45 characters, so nothing under it moves. */
  lead: string
  /** The way to the other screens, under the form. */
  aside?: { question: string; label: string; view: AuthView }
  /** The code this view follows. Without one sent, `entry` shows instead. */
  purpose?: CodePurpose
  /** Also needs the code to have been checked. */
  needsCode?: boolean
  entry: AuthView
  /** Its place in the password reset. */
  step?: number
}

export const CODE_LENGTH = 6

export const RESET_STEPS = 3

const TO_SIGN_IN = {
  question: "Already have an account?",
  label: "Sign in",
  view: "sign-in",
} as const

const REMEMBERED = {
  question: "Remembered it?",
  label: "Sign in",
  view: "sign-in",
} as const

export const AUTH_VIEWS: Record<AuthView, AuthViewInfo> = {
  "sign-in": {
    title: "Sign in to Acme",
    lead: "Welcome back. Use your work account.",
    aside: {
      question: "New to Acme?",
      label: "Create an account",
      view: "sign-up",
    },
    entry: "sign-in",
  },
  "confirm-sign-in": {
    title: "Confirm your email",
    lead: `Enter the ${CODE_LENGTH}-digit code to finish signing in.`,
    aside: {
      question: "Wrong account?",
      label: "Back to sign in",
      view: "sign-in",
    },
    purpose: "sign-in",
    entry: "sign-in",
  },
  "sign-up": {
    title: "Create your account",
    lead: "Free for 14 days. No card needed.",
    aside: TO_SIGN_IN,
    entry: "sign-up",
  },
  "confirm-sign-up": {
    title: "Confirm your email",
    lead: `Enter the ${CODE_LENGTH}-digit code we sent you.`,
    aside: TO_SIGN_IN,
    purpose: "sign-up",
    entry: "sign-up",
  },
  "forgot-password": {
    title: "Reset password",
    lead: `We'll email you a ${CODE_LENGTH}-digit code.`,
    aside: REMEMBERED,
    entry: "forgot-password",
    step: 1,
  },
  "reset-code": {
    title: "Check your email",
    lead: `Enter the ${CODE_LENGTH}-digit code we sent you.`,
    aside: REMEMBERED,
    purpose: "reset-password",
    entry: "forgot-password",
    step: 2,
  },
  "new-password": {
    title: "Set a password",
    lead: "Use one you don't use anywhere else.",
    aside: REMEMBERED,
    purpose: "reset-password",
    needsCode: true,
    entry: "forgot-password",
    step: 3,
  },
  "password-updated": {
    title: "Password updated",
    lead: "Sign in with your new password.",
    purpose: "reset-password",
    entry: "forgot-password",
  },
}

const LINK_LEADS: Partial<Record<AuthView, string>> = {
  "confirm-sign-in": "Open the link we sent you to finish.",
  "confirm-sign-up": "Open the link we sent you to finish.",
  "forgot-password": "We'll email you a link to set a new one.",
  "reset-code": "Open the link we sent you.",
}

/** The view's words, for a flow that emails codes or links. */
export function getAuthViewInfo(
  view: AuthView,
  confirmWith: AuthConfirmation
): AuthViewInfo {
  const info = AUTH_VIEWS[view]
  const lead = confirmWith === "link" ? LINK_LEADS[view] : undefined
  return lead ? { ...info, lead } : info
}

/** What the page an emailed link opens says. */
export function getAuthLinkInfo({ purpose, status, error }: AuthLink) {
  const isReset = purpose === "reset-password"
  if (status === "failed") {
    return {
      title: "This link doesn't work",
      lead: LINK_FAILURES[error ?? "unknown"],
    }
  }
  if (status === "ready" && isReset) {
    const { title, lead } = AUTH_VIEWS["new-password"]
    return { title, lead }
  }
  return isReset
    ? { title: "Set a password", lead: "Checking your link…" }
    : { title: "Confirm your email", lead: "Signing you in…" }
}

const LINK_FAILURES: Record<AuthLinkError, string> = {
  "expired-link": "It has expired, or it was already used.",
  "wrong-device": "Open it in the browser or app you started in.",
  "email-taken": "This email already has an account.",
  unknown: "Something went wrong. Open it again.",
}

export const CODE_VIEWS: Record<CodePurpose, AuthView> = {
  "sign-in": "confirm-sign-in",
  "sign-up": "confirm-sign-up",
  "reset-password": "reset-code",
}

/** The view a link names, or sign in. */
export function parseAuthView(value: string): AuthView {
  const views = Object.keys(AUTH_VIEWS) as AuthView[]
  return views.find((view) => view === value) ?? "sign-in"
}

export type SentCode = { email: string; purpose: CodePurpose }

/**
 * The view to show for the one asked for. A reload or the Back button can ask
 * for a step whose code is gone; the flow then starts where that step came from.
 */
export function resolveAuthView(
  view: AuthView,
  { sent, code }: { sent?: SentCode; code?: string }
): AuthView {
  const { purpose, needsCode, entry } = AUTH_VIEWS[view]
  if (purpose && sent?.purpose !== purpose) return entry
  if (needsCode && !code) return entry
  return view
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function getEmailError(email: string) {
  const value = email.trim()
  if (!value) return "Enter your email address."
  if (!EMAIL.test(value)) return "Enter an email address like ada@acme.com."
  return undefined
}

export function getNameError(name: string) {
  return name.trim() ? undefined : "Enter your name."
}

/** The shortest password; match it to your server's. */
export const MIN_PASSWORD_LENGTH = 8

export function getPasswordHint(minLength = MIN_PASSWORD_LENGTH) {
  return `${minLength}+ characters, 1 number or symbol`
}

export function getNewPasswordError(
  password: string,
  minLength = MIN_PASSWORD_LENGTH
) {
  if (!password) return "Choose a password."
  const hasNumberOrSymbol = /[\d\W_]/.test(password.replace(/\s/g, ""))
  if (password.length < minLength || !hasNumberOrSymbol) {
    return `Use ${minLength}+ characters, with a number or symbol.`
  }
  return undefined
}

export function getConfirmPasswordError(
  password: string,
  confirmation: string
) {
  if (!confirmation) return "Enter your password again."
  return confirmation === password ? undefined : "The passwords don't match."
}

/** The digits of a pasted code, however the email wrote it. */
export function normalizeCode(pasted: string) {
  return pasted.replace(/\D/g, "").slice(0, CODE_LENGTH)
}

export function getCodeError(code: string) {
  return code.length === CODE_LENGTH
    ? undefined
    : `Enter all ${CODE_LENGTH} digits of the code.`
}

/** Where a refusal is said: at the field it belongs to, or above the button. */
export type AuthFailure = {
  place: "email" | "code" | "form"
  message: string
  /** The screen that solves it. */
  link?: { label: string; view: AuthView }
  /** Waiting for another code has no point: this one is dead. */
  canResendNow?: boolean
}

const FAILURES: Record<AuthError, AuthFailure> = {
  "wrong-password": {
    place: "form",
    message: "That email and password don't match.",
  },
  "unknown-email": {
    place: "email",
    message: "No account uses this email.",
    link: { label: "Create an account", view: "sign-up" },
  },
  "email-taken": {
    place: "email",
    message: "This email already has an account.",
    link: { label: "Sign in", view: "sign-in" },
  },
  "invalid-code": {
    place: "code",
    message: "That code doesn't match. Check the newest email.",
  },
  "expired-code": {
    place: "code",
    message: "That code has expired. Resend to get a new one.",
    canResendNow: true,
  },
  "weak-password": {
    place: "form",
    message: "That password can't be used. Choose another one.",
  },
  "too-many-attempts": {
    place: "form",
    message: "Too many attempts. Try again in a few minutes.",
  },
  cancelled: {
    place: "form",
    message: "That was closed before it finished.",
  },
  network: {
    place: "form",
    message: "Can't reach the server. Check your connection.",
  },
  unknown: {
    place: "form",
    message: "Something went wrong. Try again.",
  },
}

export function getAuthFailure(error: AuthError) {
  return FAILURES[error]
}

export const PROVIDER_NAMES: Record<AuthProvider, string> = {
  google: "Google",
  apple: "Apple",
}

export function getProviderMessage(provider: AuthProvider, error: AuthError) {
  const name = PROVIDER_NAMES[provider]
  if (error === "cancelled") return `${name} was closed before it finished.`
  if (error === "network") {
    return `We couldn't reach ${name}. Check your connection.`
  }
  return getAuthFailure(error).message
}

/** The answer of an action, with one that throws told apart from silence. */
export async function settleAuth(
  action: () => Promise<AuthResult>
): Promise<AuthResult> {
  try {
    return await action()
  } catch (error) {
    console.error(error)
    return { ok: false, error: "unknown" }
  }
}

const GMAIL = { name: "Gmail", href: "https://mail.google.com" }
const OUTLOOK = { name: "Outlook", href: "https://outlook.live.com/mail" }

const INBOXES = new Map([
  ["gmail.com", GMAIL],
  ["googlemail.com", GMAIL],
  ["outlook.com", OUTLOOK],
  ["hotmail.com", OUTLOOK],
  ["live.com", OUTLOOK],
  ["icloud.com", { name: "iCloud Mail", href: "https://www.icloud.com/mail" }],
  ["yahoo.com", { name: "Yahoo Mail", href: "https://mail.yahoo.com" }],
  ["proton.me", { name: "Proton Mail", href: "https://mail.proton.me" }],
])

/** The web inbox of a personal address; a company's mail could be anywhere. */
export function getInbox(email: string) {
  const domain = email.trim().toLowerCase().split("@").at(-1) ?? ""
  return INBOXES.get(domain) ?? null
}

export function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`
}
