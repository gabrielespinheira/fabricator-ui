import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/styles/base-fabricator/ui/avatar"

export function AvatarGroupCountExample() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-24)">
      {(["sm", "default", "lg"] as const).map((size) => (
        <AvatarGroup key={size}>
          <Avatar
            size={size}
            src="https://github.com/gabrielespinheira.png"
            alt="Gabriel Espinheira"
          />
          <Avatar
            size={size}
            src="https://github.com/maxleiter.png"
            alt="Max Leiter"
          />
          <Avatar
            size={size}
            src="https://github.com/evilrabbit.png"
            alt="Evil Rabbit"
          />
          <AvatarGroupCount>+3</AvatarGroupCount>
        </AvatarGroup>
      ))}
    </div>
  )
}
