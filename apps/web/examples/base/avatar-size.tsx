import { Avatar } from "@/styles/base-fabricator/ui/avatar"

export function AvatarSizeExample() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      <div className="flex flex-wrap items-center gap-(--density-gap-12)">
        {(["sm", "default", "lg"] as const).map((size) => (
          <Avatar
            key={size}
            size={size}
            src="https://github.com/gabrielespinheira.png"
            alt="Gabriel Espinheira"
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-(--density-gap-12)">
        {(["sm", "default", "lg"] as const).map((size) => (
          <Avatar key={size} size={size} alt="Ana Costa" />
        ))}
      </div>
    </div>
  )
}
