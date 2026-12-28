# Blocks and auth in project setup

Get started and the CLI install blocks as working pages, and set up sign-in against the project's backend, in new and existing apps.

## Decisions

- **One writer for blocks.** `packages/cli/src/blocks/` writes a block to `blocks/<name>/` in the app and points its imports at the component package or at the project's aliases. A thin route file per framework renders it. `add <block>` in a package app uses the same writer; `add` in a copy-in app still goes through the shadcn engine.
- **Blocks bring their own frame.** The generated `app-shell-root.tsx` steps aside on their routes.
- **Auth is the `auth-01` block plus a backend.** `--auth` with Convex installs Convex Auth v2 (`@convex-dev/auth`); with Supabase it uses Supabase Auth, through `@supabase/ssr` in Next.js.
- **Convex confirms with links, Supabase with six-digit codes.** Convex Auth v2 has no short codes. The block takes `confirmWith="code" | "link"`, and `link` for the page an emailed link opens.
- **No accounts needed to try it.** Convex prints its emails in the terminal until `RESEND_API_KEY` is set; Supabase's local stack has an inbox.
- **Signed out means `/auth`.** Next.js checks in `proxy.ts`; other apps in `AuthGate`. Data is still protected where it is read: in Convex functions and in row level security.
- **Convex in Docker checks sessions through its inner port.** The container can't reach its published address, so a self-hosted project gets `auth.config.docker.ts`, which reads the signing keys from port 3210.
- **Google and Apple stay hidden** until someone adds their keys (`providers` on the block).

## Not covered

- Auth in Astro and Laravel, and with Hono.
- Blocks on React Native, apart from `auth-01`: the others have no native version.
