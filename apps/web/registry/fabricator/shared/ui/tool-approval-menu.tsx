"use client"

// Tool Approval's part that differs by base: the menu joined to Allow once,
// with the ways to always allow. Tool Approval describes the scopes as data;
// this file draws the menu with the base's own parts.
import * as React from "react"

import {
  getToolApprovalScopeLabel,
  type ToolApprovalScope,
} from "@/registry/bases/__base__/lib/tool-approval-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"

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
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
            data-slot="tool-approval-scope-trigger"
          />
        }
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto">
        <DropdownMenuGroup>
          {scopes.map((scope) => (
            <DropdownMenuItem key={scope.id} onClick={() => onSelect(scope.id)}>
              {getToolApprovalScopeLabel(scope)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { ToolApprovalScopeMenu, type ToolApprovalScope }
