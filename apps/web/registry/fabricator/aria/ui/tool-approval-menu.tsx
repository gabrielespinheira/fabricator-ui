"use client"

// Tool Approval's part that differs by base: the scope menu on the Always
// allow split button. Tool Approval describes the scopes as data; this file
// draws the menu with the base's own parts.
import * as React from "react"

import { Button } from "@/registry/bases/aria/ui/button"
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/registry/bases/aria/ui/dropdown-menu"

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
    <DropdownMenuTrigger>
      <Button
        variant="secondary"
        size="icon-sm"
        aria-label={label}
        isDisabled={disabled}
        data-slot="tool-approval-scope-trigger"
      >
        {children}
      </Button>
      <DropdownMenu placement="bottom end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Always allow</DropdownMenuLabel>
          {scopes.map((scope) => (
            <DropdownMenuItem
              key={scope.id}
              onAction={() => onSelect(scope.id)}
            >
              {scope.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenu>
    </DropdownMenuTrigger>
  )
}

export { ToolApprovalScopeMenu, type ToolApprovalScope }
