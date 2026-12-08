"use client"

// Tool Approval's part that differs by base: the scope menu on the Always
// allow split button. Tool Approval describes the scopes as data; this file
// draws the menu with the base's own parts.
import * as React from "react"

import { Button } from "@/registry/bases/radix/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/registry/bases/radix/ui/dropdown-menu"

type ToolApprovalScope = { id: string; label: string }

type ToolApprovalScopeMenuProps = {
  scopes: readonly ToolApprovalScope[]
  /** Names the trigger. */
  label: string
  disabled?: boolean
  onSelect: (scope: string) => void
  children: React.ReactNode
}

function ToolApprovalScopeMenu({
  scopes,
  label,
  disabled,
  onSelect,
  children,
}: ToolApprovalScopeMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          size="icon-sm"
          aria-label={label}
          disabled={disabled}
          data-slot="tool-approval-scope-trigger"
        >
          {children}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Always allow</DropdownMenuLabel>
          {scopes.map((scope) => (
            <DropdownMenuItem
              key={scope.id}
              onSelect={() => onSelect(scope.id)}
            >
              {scope.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { ToolApprovalScopeMenu, type ToolApprovalScope }
