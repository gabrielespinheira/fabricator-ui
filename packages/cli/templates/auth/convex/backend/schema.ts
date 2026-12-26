import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

// Your tables go here: https://docs.convex.dev/database/schemas
export default defineSchema({
  // One row per account. Convex Auth keeps the addresses and the passwords.
  users: defineTable({ name: v.optional(v.string()) }),
})
