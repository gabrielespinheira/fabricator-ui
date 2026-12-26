"use client"

import * as React from "react"
import { AppleIcon, GoogleIcon } from "@fabricator-ui/icons/brands"

import { AuthAlert } from "@/registry/bases/__base__/blocks/auth-01/components/auth-alert"
import {
  type AuthMethod,
  type AuthProvider,
  type AuthResult,
  getProviderMessage,
  PROVIDER_NAMES,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"

const ICONS = { google: GoogleIcon, apple: AppleIcon } as const

type Failure = { provider: AuthProvider; message: string }

export function AuthProviders({
  providers,
  pending,
  lastUsed,
  onSelect,
}: {
  providers: readonly AuthProvider[]
  /** The method under way; the others wait for it. */
  pending?: AuthMethod
  /** Marked, so people come back the way they came last time. */
  lastUsed?: AuthProvider
  onSelect: (provider: AuthProvider) => Promise<AuthResult>
}) {
  const [failure, setFailure] = React.useState<Failure>()
  const rowRef = React.useRef<HTMLDivElement>(null)

  // Disabling the buttons dropped the focus; a failure gives it back.
  React.useEffect(() => {
    if (!failure) return
    rowRef.current
      ?.querySelector<HTMLElement>(`[data-provider="${failure.provider}"]`)
      ?.focus()
  }, [failure])

  const select = async (provider: AuthProvider) => {
    setFailure(undefined)
    const result = await onSelect(provider)
    if (result.ok) return
    setFailure({
      provider,
      message: getProviderMessage(provider, result.error),
    })
  }

  if (providers.length === 0) return null

  return (
    <div className="flex flex-col gap-(--density-gap-20)">
      {failure && <AuthAlert>{failure.message}</AuthAlert>}
      <fieldset
        disabled={pending !== undefined}
        aria-label="Continue with"
        className="contents"
      >
        <div ref={rowRef} className="flex gap-(--density-8)">
          {providers.map((id) => {
            const Icon = ICONS[id]
            const name = PROVIDER_NAMES[id]
            return (
              <Button
                key={id}
                type="button"
                variant="outline"
                className="relative min-w-0 flex-1"
                loading={pending === id}
                data-provider={id}
                onClick={() => void select(id)}
              >
                <Icon color="brand" data-icon="inline-start" />
                {providers.length === 1 ? `Continue with ${name}` : name}
                {lastUsed === id && (
                  // Set into the edge, so the names stay centred in equal
                  // buttons.
                  <span className="absolute top-0 right-(--density-10) -translate-y-1/2 bg-surface-0 px-(--density-4) text-(length:--density-text-12) leading-4 font-normal text-muted-foreground sm:bg-card">
                    Last used
                  </span>
                )}
              </Button>
            )
          })}
        </div>
      </fieldset>
      <p className="flex items-center gap-(--density-12) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        or use your email
      </p>
    </div>
  )
}
