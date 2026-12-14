"use client"

import { Avatar, AvatarGroup } from "@/registry/bases/base/ui/avatar"
import { Button } from "@/registry/bases/base/ui/button"
import { Card, CardContent } from "@/registry/bases/base/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/base/ui/empty"

export function NoTeamMembers() {
  return (
    <Card>
      <CardContent>
        <Empty className="h-56 border">
          <EmptyHeader>
            <EmptyMedia>
              <AvatarGroup>
                <Avatar
                  size="lg"
                  src="https://github.com/gabrielespinheira.png"
                  alt="Gabriel Espinheira"
                />
                <Avatar
                  size="lg"
                  src="https://github.com/maxleiter.png"
                  alt="Max Leiter"
                />
                <Avatar
                  size="lg"
                  src="https://github.com/evilrabbit.png"
                  alt="Evil Rabbit"
                />
              </AvatarGroup>
            </EmptyMedia>
            <EmptyTitle>No Team Members</EmptyTitle>
            <EmptyDescription>
              Invite your team to collaborate on this project.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm">Invite Members</Button>
          </EmptyContent>
        </Empty>
      </CardContent>
    </Card>
  )
}
