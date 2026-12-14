import {
  Example,
  ExampleWrapper,
} from "@/registry/bases/base/components/example"
import {
  Avatar,
  AvatarBadge,
  AvatarGroup,
  AvatarGroupCount,
} from "@/registry/bases/base/ui/avatar"
import { Button } from "@/registry/bases/base/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/base/ui/empty"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export default function AvatarExample() {
  return (
    <ExampleWrapper>
      <AvatarSizes />
      <AvatarWithBadge />
      <AvatarWithBadgeIcon />
      <AvatarGroupExample />
      <AvatarGroupWithCount />
      <AvatarGroupWithIconCount />
      <AvatarInEmpty />
    </ExampleWrapper>
  )
}

function AvatarSizes() {
  return (
    <Example title="Sizes">
      <div className="flex flex-wrap items-center gap-2">
        <Avatar
          size="sm"
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar
          size="lg"
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Avatar size="sm" alt="Ana Costa" />
        <Avatar alt="Ana Costa" />
        <Avatar size="lg" alt="Ana Costa" />
      </div>
    </Example>
  )
}

function AvatarWithBadge() {
  return (
    <Example title="Badge">
      <div className="flex flex-wrap items-center gap-2">
        <Avatar
          size="sm"
          src="https://github.com/jorgezreik.png"
          alt="Jorge Zreik"
        >
          <AvatarBadge />
        </Avatar>
        <Avatar src="https://github.com/jorgezreik.png" alt="Jorge Zreik">
          <AvatarBadge />
        </Avatar>
        <Avatar
          size="lg"
          src="https://github.com/jorgezreik.png"
          alt="Jorge Zreik"
        >
          <AvatarBadge />
        </Avatar>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Avatar size="sm" alt="Jorge Zreik">
          <AvatarBadge />
        </Avatar>
        <Avatar alt="Jorge Zreik">
          <AvatarBadge />
        </Avatar>
        <Avatar size="lg" alt="Jorge Zreik">
          <AvatarBadge />
        </Avatar>
      </div>
    </Example>
  )
}

function AvatarWithBadgeIcon() {
  return (
    <Example title="Badge with Icon">
      <div className="flex flex-wrap items-center gap-2">
        <Avatar
          size="sm"
          src="https://github.com/pranathip.png"
          alt="Pranathi Peri"
        >
          <AvatarBadge>
            <IconPlaceholder
              lucide="PlusIcon"
              tabler="IconPlus"
              hugeicons="PlusSignIcon"
              phosphor="PlusIcon"
              remixicon="RiAddLine"
            />
          </AvatarBadge>
        </Avatar>
        <Avatar src="https://github.com/pranathip.png" alt="Pranathi Peri">
          <AvatarBadge>
            <IconPlaceholder
              lucide="PlusIcon"
              tabler="IconPlus"
              hugeicons="PlusSignIcon"
              phosphor="PlusIcon"
              remixicon="RiAddLine"
            />
          </AvatarBadge>
        </Avatar>
        <Avatar
          size="lg"
          src="https://github.com/pranathip.png"
          alt="Pranathi Peri"
        >
          <AvatarBadge>
            <IconPlaceholder
              lucide="PlusIcon"
              tabler="IconPlus"
              hugeicons="PlusSignIcon"
              phosphor="PlusIcon"
              remixicon="RiAddLine"
            />
          </AvatarBadge>
        </Avatar>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Avatar size="sm" alt="Pranathi Peri">
          <AvatarBadge>
            <IconPlaceholder
              lucide="CheckIcon"
              tabler="IconCheck"
              hugeicons="Tick02Icon"
              phosphor="CheckIcon"
              remixicon="RiCheckLine"
            />
          </AvatarBadge>
        </Avatar>
        <Avatar alt="Pranathi Peri">
          <AvatarBadge>
            <IconPlaceholder
              lucide="CheckIcon"
              tabler="IconCheck"
              hugeicons="Tick02Icon"
              phosphor="CheckIcon"
              remixicon="RiCheckLine"
            />
          </AvatarBadge>
        </Avatar>
        <Avatar size="lg" alt="Pranathi Peri">
          <AvatarBadge>
            <IconPlaceholder
              lucide="CheckIcon"
              tabler="IconCheck"
              hugeicons="Tick02Icon"
              phosphor="CheckIcon"
              remixicon="RiCheckLine"
            />
          </AvatarBadge>
        </Avatar>
      </div>
    </Example>
  )
}

function AvatarGroupExample() {
  return (
    <Example title="Group">
      <AvatarGroup>
        <Avatar
          size="sm"
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar
          size="sm"
          src="https://github.com/maxleiter.png"
          alt="Max Leiter"
        />
        <Avatar
          size="sm"
          src="https://github.com/evilrabbit.png"
          alt="Evil Rabbit"
        />
      </AvatarGroup>
      <AvatarGroup>
        <Avatar
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar src="https://github.com/maxleiter.png" alt="Max Leiter" />
        <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
      </AvatarGroup>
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
    </Example>
  )
}

function AvatarGroupWithCount() {
  return (
    <Example title="Group with Count">
      <AvatarGroup>
        <Avatar
          size="sm"
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar
          size="sm"
          src="https://github.com/maxleiter.png"
          alt="Max Leiter"
        />
        <Avatar
          size="sm"
          src="https://github.com/evilrabbit.png"
          alt="Evil Rabbit"
        />
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
      <AvatarGroup>
        <Avatar
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar src="https://github.com/maxleiter.png" alt="Max Leiter" />
        <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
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
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
    </Example>
  )
}

function AvatarGroupWithIconCount() {
  return (
    <Example title="Group with Icon Count">
      <AvatarGroup>
        <Avatar
          size="sm"
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar
          size="sm"
          src="https://github.com/maxleiter.png"
          alt="Max Leiter"
        />
        <Avatar
          size="sm"
          src="https://github.com/evilrabbit.png"
          alt="Evil Rabbit"
        />
        <AvatarGroupCount>
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        </AvatarGroupCount>
      </AvatarGroup>
      <AvatarGroup>
        <Avatar
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
        />
        <Avatar src="https://github.com/maxleiter.png" alt="Max Leiter" />
        <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit" />
        <AvatarGroupCount>
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        </AvatarGroupCount>
      </AvatarGroup>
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
        <AvatarGroupCount>
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        </AvatarGroupCount>
      </AvatarGroup>
    </Example>
  )
}

function AvatarInEmpty() {
  return (
    <Example title="In Empty">
      <Empty className="w-full flex-none border">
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
              <AvatarGroupCount>
                <IconPlaceholder
                  lucide="PlusIcon"
                  tabler="IconPlus"
                  hugeicons="PlusSignIcon"
                  phosphor="PlusIcon"
                  remixicon="RiAddLine"
                />
              </AvatarGroupCount>
            </AvatarGroup>
          </EmptyMedia>
          <EmptyTitle>No Team Members</EmptyTitle>
          <EmptyDescription>
            Invite your team to collaborate on this project.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button>
            <IconPlaceholder
              lucide="PlusIcon"
              tabler="IconPlus"
              hugeicons="PlusSignIcon"
              phosphor="PlusIcon"
              remixicon="RiAddLine"
            />
            Invite Members
          </Button>
        </EmptyContent>
      </Empty>
    </Example>
  )
}
