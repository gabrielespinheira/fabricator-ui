"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  PlusIcon,
  ShareIcon,
  ShoppingBagIcon,
  StarIcon,
} from "lucide-react"

import {
  BottomNav,
  BottomNavAction,
  BottomNavGroup,
  BottomNavSpacer,
} from "@/styles/base-fabricator/ui/bottom-nav"

export function BottomNavActionsExample() {
  const [isLiked, setIsLiked] = React.useState(false)
  const [count, setCount] = React.useState(1)
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-24)">
      <BottomNav aria-label="Recipe actions">
        <BottomNavAction icon={<ArrowLeftIcon />} label="Back" />
        <BottomNavSpacer />
        <BottomNavGroup>
          <BottomNavAction
            icon={
              <StarIcon
                data-icon-style="outline"
                className={isLiked ? "fill-current" : undefined}
              />
            }
            label="Favourite"
            aria-pressed={isLiked}
            onClick={() => setIsLiked((value) => !value)}
          />
          <BottomNavAction icon={<ShareIcon />} label="Share" />
          <BottomNavAction icon={<PlusIcon />} label="Add to list" />
        </BottomNavGroup>
      </BottomNav>
      <BottomNav aria-label="Basket">
        <BottomNavGroup>
          <BottomNavAction
            label="Remove one"
            showLabel
            disabled={count === 0}
            onClick={() => setCount((value) => Math.max(value - 1, 0))}
          />
          <BottomNavAction
            label="Add one"
            showLabel
            onClick={() => setCount((value) => value + 1)}
          />
        </BottomNavGroup>
        <BottomNavSpacer />
        <BottomNavAction
          icon={<ShoppingBagIcon />}
          label="Basket"
          badge={count}
          prominent
        />
      </BottomNav>
    </div>
  )
}
