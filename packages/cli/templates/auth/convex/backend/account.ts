import { getAuthUserId } from "@convex-dev/auth/server"
import { v } from "convex/values"

import { components } from "./_generated/api"
import { internalMutation, mutation, query } from "./_generated/server"

/** Convex Auth calls this once an address is confirmed. */
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("emailPassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: (ctx) => ctx.db.insert("users", {}),
})

/** Who is signed in, or null. */
export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await ctx.db.get("users", userId))
    if (!user) return null
    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId }
    )
    return { name: user.name, email: email ?? undefined }
  },
})

export const setName = mutation({
  args: { name: v.string() },
  returns: v.null(),
  handler: async (ctx, { name }) => {
    const userId = await getAuthUserId(ctx)
    if (!userId) throw new Error("Sign in first.")
    await ctx.db.patch("users", userId, { name: name.trim().slice(0, 100) })
    return null
  },
})
