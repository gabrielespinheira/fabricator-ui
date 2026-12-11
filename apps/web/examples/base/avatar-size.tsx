import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/styles/base-fabricator/ui/avatar"

export function AvatarSizeExample() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Avatar size="sm">
        <AvatarImage
          src="https://github.com/gabrielespinheira.png"
          alt="@gabrielespinheira"
        />
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>
      <Avatar>
        <AvatarImage
          src="https://github.com/gabrielespinheira.png"
          alt="@gabrielespinheira"
        />
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>
      <Avatar size="lg">
        <AvatarImage
          src="https://github.com/gabrielespinheira.png"
          alt="@gabrielespinheira"
        />
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>
    </div>
  )
}
