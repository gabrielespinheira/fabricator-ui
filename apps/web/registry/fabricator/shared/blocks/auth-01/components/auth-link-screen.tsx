"use client"

import * as React from "react"

import {
  AuthFrame,
  AuthHeading,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthNewPasswordForm } from "@/registry/bases/__base__/blocks/auth-01/components/auth-new-password-form"
import {
  type AuthFailure,
  type AuthLink,
  getAuthLinkInfo,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

/** What an emailed link opens: a new password, or the way in. */
export function AuthLinkScreen({
  link,
  isPending,
  minPasswordLength,
  onSubmit,
}: {
  link: AuthLink
  isPending: boolean
  minPasswordLength?: number
  /** Resolves to a refusal to show here, if there is one. */
  onSubmit: (password: string) => Promise<AuthFailure | undefined>
}) {
  const { title, lead } = getAuthLinkInfo(link)
  const { purpose, status, appUrl } = link
  const isReset = purpose === "reset-password"

  return (
    <AuthFrame>
      <AuthHeading
        title={title}
        aside={
          status === "failed" || (status === "ready" && isReset) ? undefined : (
            <Spinner className="shrink-0 self-center" />
          )
        }
      >
        <span role="status">{lead}</span>
      </AuthHeading>
      {status === "ready" && isReset && (
        <AuthNewPasswordForm
          isPending={isPending}
          minPasswordLength={minPasswordLength}
          onSubmit={onSubmit}
        />
      )}
      {status === "failed" && (
        <div className="flex flex-col gap-(--density-8)">
          {appUrl && (
            <a
              href={appUrl}
              data-slot="button"
              className={buttonVariants({ className: "w-full" })}
            >
              Open the app
            </a>
          )}
          {/* "?" drops the link's own query, so the page starts afresh. */}
          <a
            href={isReset ? "?#forgot-password" : "?#sign-up"}
            data-slot="button"
            className={buttonVariants({
              variant: appUrl ? "outline" : "default",
              className: "w-full",
            })}
          >
            {isReset ? "Send a new link" : "Sign up again"}
          </a>
          <a
            href="?#sign-in"
            data-slot="button"
            className={buttonVariants({
              variant: "outline",
              className: "w-full",
            })}
          >
            Sign in
          </a>
        </div>
      )}
    </AuthFrame>
  )
}
