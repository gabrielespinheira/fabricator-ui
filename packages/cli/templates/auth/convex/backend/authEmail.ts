import { v } from "convex/values"

import { components } from "./_generated/api"
import { env, internalMutation } from "./_generated/server"

/**
 * Convex Auth's emails. Without RESEND_API_KEY they print in the terminal and
 * the dashboard's logs, so sign-up works before you have a Resend account.
 */
export const send = internalMutation({
  args: {
    options: v.object({
      apiKey: v.string(),
      testMode: v.boolean(),
      initialBackoffMs: v.number(),
      retryAttempts: v.number(),
    }),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    html: v.optional(v.string()),
    text: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, email): Promise<string> => {
    if (env.RESEND_API_KEY) {
      return await ctx.runMutation(components.resend.lib.sendEmail, email)
    }
    // A link in a log opens the account, so only until the app has an address.
    if (env.SITE_URL?.startsWith("https:")) {
      throw new Error("Set RESEND_API_KEY to send emails: https://resend.com")
    }
    console.log(
      `Email to ${email.to.join(", ")}: ${email.subject}\n\n${email.text}`
    )
    return "printed"
  },
})
