import { Avatar, AvatarBadge } from "@/styles/base-fabricator/ui/avatar"

export function AvatarWithBadge() {
  return (
    <div className="flex flex-wrap items-center gap-6">
      {(["sm", "default", "lg"] as const).map((size) => (
        <div key={size} className="flex items-center gap-3">
          <Avatar
            size={size}
            src="https://github.com/gabrielespinheira.png"
            alt="Gabriel Espinheira"
          >
            <AvatarBadge className="bg-success" />
          </Avatar>
          <Avatar size={size} shape="square" alt="Northwind Labs">
            <AvatarBadge className="bg-success" />
          </Avatar>
        </div>
      ))}
    </div>
  )
}
