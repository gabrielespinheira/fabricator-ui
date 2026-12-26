// Sign-in with an email and a password, by Convex Auth. In a function of your
// own, getAuthUserId(ctx) says who is asking (account.ts has an example).
// https://docs.convex.dev/auth/convex-auth

import { setupEmailPassword } from "@convex-dev/auth/methods/email-password/server"
import { setupConvexAuth } from "@convex-dev/auth/server"
import type { FunctionArgs, FunctionReference } from "convex/server"

import { components, internal } from "./_generated/api"
import { env } from "./_generated/server"

const SITE_URL = env.SITE_URL ?? "__SITE_URL__"

const auth = setupConvexAuth({ component: components.auth })
export const { signOut, refreshSession, isAuthenticated } = auth

// Annotated, because authEmail.ts and this file are part of the same api type.
const sendEmail: FunctionReference<
  "mutation",
  "internal",
  FunctionArgs<typeof components.resend.lib.sendEmail>,
  string
> = internal.authEmail.send

export const {
  signUpWithEmailPassword,
  completeSignUpWithEmailPassword,
  signInWithEmailPassword,
  startPasswordRecovery,
  checkPasswordRecovery,
  completePasswordRecovery,
} = setupEmailPassword(auth, {
  component: components.authEmail,
  passwordComponent: components.authPassword,
  emailSender: {
    kind: "resend",
    sendEmail,
    apiKey: env.RESEND_API_KEY ?? "",
    from: env.EMAIL_FROM ?? "__APP_NAME__ <onboarding@resend.dev>",
  },
  // Convex Auth adds the code to each: /auth?link=sign-up&code=…
  urls: {
    signUp: `${SITE_URL}/auth?link=sign-up`,
    changeEmail: `${SITE_URL}/auth?link=change-email`,
    recovery: `${SITE_URL}/auth?link=reset-password`,
  },
}).attachUserCallbacks({ createUser: internal.account.createUser })
