import { Avatar } from "@/styles/base-fabricator/ui/avatar"

export function AvatarFallbackExample() {
  return (
    <div className="flex flex-wrap items-center gap-(--density-gap-16)">
      <Avatar src="https://github.com/maxleiter.png" alt="Max Leiter" />
      <Avatar src="/avatars/missing.png" alt="Ana Costa" />
      <Avatar alt="Ana Costa" fallback="AnC" />
      <Avatar src="/avatars/missing.png" />
    </div>
  )
}
