import authEmail from "@convex-dev/auth/components/email/convex.config.js"
import authPassword from "@convex-dev/auth/components/password/convex.config.js"
import auth from "@convex-dev/auth/convex.config.js"
import resend from "@convex-dev/resend/convex.config.js"
import { defineApp } from "convex/server"
import { v } from "convex/values"

const app = defineApp({
  env: {
    /** Where your web app is served. The emailed links open it. */
    SITE_URL: v.optional(v.string()),
    /** Sends the emails. Without it they print in the terminal. */
    RESEND_API_KEY: v.optional(v.string()),
    /** Like "Acme <hello@acme.com>", at a domain Resend has verified. */
    EMAIL_FROM: v.optional(v.string()),
  },
})

app.use(auth)
app.use(authPassword)
app.use(authEmail)
app.use(resend)

export default app
