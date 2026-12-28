import { BadgeCheckIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"

export function ItemDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-24)">
      <Item variant="outline">
        <ItemContent>
          <ItemTitle>Basic Item</ItemTitle>
          <ItemDescription>
            A simple item with title and description.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button variant="outline" size="sm">
            Action
          </Button>
        </ItemActions>
      </Item>
      <Item variant="outline" size="sm" render={<a href="#" />}>
        <ItemMedia>
          <BadgeCheckIcon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Your profile has been verified.</ItemTitle>
        </ItemContent>
        <ItemActions>
          <ChevronRightIcon className="size-(--density-icon-14) [stroke-width:var(--density-icon-stroke-14)] text-muted-foreground rtl:rotate-180" />
        </ItemActions>
      </Item>
    </div>
  )
}
