import {
  Avatar,
  AvatarBadge,
  AvatarGroup,
  AvatarGroupCount,
} from "@/styles/base-fabricator/ui/avatar"

export default function AvatarDemo() {
  return (
    <div className="flex flex-row flex-wrap items-center gap-6 md:gap-12">
      <Avatar
        src="https://github.com/gabrielespinheira.png"
        alt="Gabriel Espinheira"
        tooltip
      />
      <Avatar src="https://github.com/evilrabbit.png" alt="Evil Rabbit">
        <AvatarBadge className="bg-success" />
      </Avatar>
      <AvatarGroup>
        <Avatar
          src="https://github.com/gabrielespinheira.png"
          alt="Gabriel Espinheira"
          tooltip
        />
        <Avatar
          src="https://github.com/maxleiter.png"
          alt="Max Leiter"
          tooltip
        />
        <Avatar
          src="https://github.com/evilrabbit.png"
          alt="Evil Rabbit"
          tooltip
        />
        <Avatar alt="Ana Costa" tooltip />
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
    </div>
  )
}
