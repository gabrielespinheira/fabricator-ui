import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/styles/base-fabricator/ui/avatar"

export function AvatarShapeExample() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-24)">
      <div className="flex flex-wrap items-center gap-(--density-gap-12)">
        <Avatar
          size="sm"
          shape="square"
          src="https://github.com/vercel.png"
          alt="Vercel"
        />
        <Avatar
          shape="square"
          src="https://github.com/vercel.png"
          alt="Vercel"
        />
        <Avatar
          size="lg"
          shape="square"
          src="https://github.com/vercel.png"
          alt="Vercel"
        />
        <Avatar size="lg" shape="square" alt="Northwind Labs" />
      </div>
      <AvatarGroup>
        <Avatar shape="square" alt="Northwind Labs" tooltip />
        <Avatar
          shape="square"
          src="https://github.com/vercel.png"
          alt="Vercel"
          tooltip
        />
        <Avatar shape="square" alt="Acme Studio" tooltip />
        <AvatarGroupCount>+2</AvatarGroupCount>
      </AvatarGroup>
    </div>
  )
}
