import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { CheckIcon, PlusIcon } from "@fabricator-ui/icons-react-native"

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

const GABS = "https://github.com/gabrielespinheira.png"
const MAX = "https://github.com/maxleiter.png"
const RABBIT = "https://github.com/evilrabbit.png"
const VERCEL = "https://github.com/vercel.png"

const SIZES = ["sm", "default", "lg"] as const

const MEMBERS = [
  { name: "Gabriel Espinheira", src: GABS },
  { name: "Max Leiter", src: MAX },
  { name: "Evil Rabbit", src: RABBIT },
  { name: "Ana Costa" },
]

function AvatarExample() {
  const [src, setSrc] = React.useState<string | undefined>(GABS)
  const [status, setStatus] = React.useState("idle")
  return (
    <ExampleWrapper>
      <Example title="Sizes" className="flex-row items-center">
        {SIZES.map((size) => (
          <Avatar key={size} size={size} src={GABS} alt="Gabriel Espinheira" />
        ))}
        {SIZES.map((size) => (
          <Avatar key={size} size={size} alt="Ana Costa" />
        ))}
      </Example>
      <Example title="Fallback" className="flex-row items-center">
        <Avatar src={MAX} alt="Max Leiter" />
        <Avatar src="https://fabricator.dev/missing.png" alt="Ana Costa" />
        <Avatar alt="Ana Costa" fallback="AnC" />
        <Avatar src="https://fabricator.dev/missing.png" />
      </Example>
      <Example title="Shape" className="flex-row items-center">
        {SIZES.map((size) => (
          <Avatar
            key={size}
            size={size}
            shape="square"
            src={VERCEL}
            alt="Vercel"
          />
        ))}
        <Avatar size="lg" shape="square" alt="Northwind Labs" />
      </Example>
      <Example title="Badge" className="flex-row items-center">
        {SIZES.map((size) => (
          <Avatar key={size} size={size} src={GABS} alt="Gabriel Espinheira">
            <AvatarBadge className="bg-success-mark" />
          </Avatar>
        ))}
        {SIZES.map((size) => (
          <Avatar key={size} size={size} shape="square" alt="Northwind Labs">
            <AvatarBadge>
              <CheckIcon />
            </AvatarBadge>
          </Avatar>
        ))}
      </Example>
      <Example title="Group">
        {SIZES.map((size) => (
          <AvatarGroup key={size}>
            <Avatar size={size} src={GABS} alt="Gabriel Espinheira" />
            <Avatar size={size} src={MAX} alt="Max Leiter" />
            <Avatar size={size} src={RABBIT} alt="Evil Rabbit" />
            <AvatarGroupCount>+3</AvatarGroupCount>
          </AvatarGroup>
        ))}
        <AvatarGroup>
          <Avatar shape="square" alt="Northwind Labs" />
          <Avatar shape="square" src={VERCEL} alt="Vercel" />
          <AvatarGroupCount>
            <PlusIcon />
          </AvatarGroupCount>
        </AvatarGroup>
      </Example>
      <Example title="Group with tooltips (long press)">
        <AvatarGroup>
          {MEMBERS.map((member) => (
            <Avatar
              key={member.name}
              src={member.src}
              alt={member.name}
              tooltip
            />
          ))}
          <AvatarGroupCount>+3</AvatarGroupCount>
        </AvatarGroup>
      </Example>
      <Example title="Custom composition">
        <Avatar size="lg">
          <AvatarImage
            src={src}
            alt="Gabriel Espinheira"
            onLoadingStatusChange={setStatus}
          />
          <AvatarFallback delay={600}>GE</AvatarFallback>
        </Avatar>
        <Text className="text-muted-foreground">Status: {status}</Text>
        <Button
          size="sm"
          variant="outline"
          onPress={() =>
            setSrc(src === GABS ? MAX : src === MAX ? undefined : GABS)
          }
        >
          Next image
        </Button>
      </Example>
    </ExampleWrapper>
  )
}

export { AvatarExample }
