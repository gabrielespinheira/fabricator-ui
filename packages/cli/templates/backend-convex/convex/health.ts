import { query } from "./_generated/server"

/** Whether the backend answers. The apps' home pages show it. */
export const check = query({
  args: {},
  handler: () => true,
})
