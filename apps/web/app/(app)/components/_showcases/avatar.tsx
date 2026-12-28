import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/styles/base-fabricator/ui/avatar"

const PEOPLE = [
  { name: "Gabriel Espinheira", handle: "gabrielespinheira", initials: "GE" },
  { name: "Max Leiter", handle: "maxleiter", initials: "ML" },
  { name: "Evil Rabbit", handle: "evilrabbit", initials: "ER" },
]

export function AvatarShowcase() {
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="flex items-end gap-4">
        {(["sm", "default", "lg"] as const).map((size) => (
          <Avatar key={size} size={size}>
            <AvatarImage
              src="https://github.com/gabrielespinheira.png"
              alt="Gabriel Espinheira"
            />
            <AvatarFallback>GE</AvatarFallback>
          </Avatar>
        ))}
        <Avatar size="lg">
          <AvatarFallback>AC</AvatarFallback>
          <AvatarBadge className="bg-success-mark" />
        </Avatar>
      </div>
      <AvatarGroup>
        {PEOPLE.map((person) => (
          <Avatar key={person.handle} tooltip={person.name}>
            <AvatarImage
              src={`https://github.com/${person.handle}.png`}
              alt=""
            />
            <AvatarFallback>{person.initials}</AvatarFallback>
          </Avatar>
        ))}
        <AvatarGroupCount>+8</AvatarGroupCount>
      </AvatarGroup>
    </div>
  )
}
