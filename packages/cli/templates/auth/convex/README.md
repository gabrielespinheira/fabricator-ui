
## Sign-in

[Convex Auth](https://docs.convex.dev/auth/convex-auth) signs people in with an email and a password.

- `convex/auth.ts` sets it up, and `convex/account.ts` holds who is signed in. `getAuthUserId(ctx)` gives you the person in any function: check it wherever you read or write their data.
- Each app calls it from its `lib/auth.ts`. The pages are in `blocks/auth-01`, opened at `/auth`.
- A link confirms each address and resets a password. Until you set `RESEND_API_KEY` the emails print in the terminal that runs `dev`, so copy the link from there.

To send real emails, get a key from [Resend](https://resend.com), verify your domain and set both variables in this folder:

```bash
npx convex env set RESEND_API_KEY re_…
npx convex env set EMAIL_FROM "__APP_NAME__ <hello@example.com>"
```

On a deployment, also set `SITE_URL` to your web app's address: the emailed links open it.
