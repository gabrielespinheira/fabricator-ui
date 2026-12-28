
## Sign-in

[Supabase Auth](https://supabase.com/docs/guides/auth) signs people in with an email and a password.

- Each app calls it from its `lib/auth.ts`. The pages are in `blocks/auth-01`, opened at `/auth`.
- A six-digit code confirms each address and resets a password. On this computer every email lands in the local inbox, at the address `dev` prints.
- The `auth` settings in `supabase/config.jsonc` and the emails in `supabase/templates` are for the local stack.
- Turn on row level security for every table and write policies with `auth.uid()`. The sign-in page keeps people out of pages, not out of data.

On a hosted project, set these in the dashboard under Authentication:

- Emails: put `{{ .Token }}` in "Confirm signup" and "Reset password", so they send a code.
- SMTP: add your email provider. Supabase's own sender is only for testing.
- URL Configuration: your web app's address.
