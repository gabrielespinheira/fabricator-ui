import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/styles/base-fabricator/ui/avatar"

const MEMBERS = [
  {
    name: "Gabriel Espinheira",
    src: "https://github.com/gabrielespinheira.png",
  },
  { name: "Max Leiter", src: "https://github.com/maxleiter.png" },
  { name: "Evil Rabbit", src: "https://github.com/evilrabbit.png" },
  { name: "Ana Costa" },
]

export function AvatarGroupTooltipExample() {
  return (
    <AvatarGroup>
      {MEMBERS.map((member) => (
        <Avatar key={member.name} src={member.src} alt={member.name} tooltip />
      ))}
      <AvatarGroupCount>+3</AvatarGroupCount>
    </AvatarGroup>
  )
}
