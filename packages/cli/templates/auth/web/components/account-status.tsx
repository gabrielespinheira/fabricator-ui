"use client"

import { Button } from "__UI__/button"
import { useState } from "react"

import { useAccount, useSignOut } from "../lib/auth"

/** Who is signed in, and the way out. */
export function AccountStatus() {
  const account = useAccount()
  const signOut = useSignOut()
  const [isLeaving, setLeaving] = useState(false)

  if (!account) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground">
        Signed in as {account.name || account.email}
      </span>
      <Button
        variant="outline"
        size="sm"
        loading={isLeaving}
        onClick={async () => {
          setLeaving(true)
          try {
            await signOut()
            window.location.assign("/auth")
          } catch (error) {
            console.error(error)
            setLeaving(false)
          }
        }}
      >
        Sign out
      </Button>
    </div>
  )
}
