import { useAccount, useSignOut } from "./auth"

/** Who is signed in, for the App Shell's user menu, and the way out. */
export function useAccountMenu() {
  const account = useAccount()
  const signOut = useSignOut()
  const email = account?.email ?? ""
  return {
    user: { name: account?.name || email, email: account?.name ? email : "" },
    signOut: () => {
      void signOut()
        .then(() => window.location.assign("/auth"))
        .catch(console.error)
    },
  }
}
