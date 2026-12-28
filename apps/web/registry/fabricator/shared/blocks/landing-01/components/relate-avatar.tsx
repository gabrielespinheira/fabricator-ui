import { RelateMark } from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import {
  PEOPLE,
  type PersonId,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Avatar } from "@/registry/bases/__base__/ui/avatar"

export function RelateAvatar({
  person,
  size,
}: {
  person: PersonId | "ai"
  size?: "sm" | "default" | "lg"
}) {
  if (person === "ai") {
    return (
      <Avatar
        size={size}
        alt=""
        fallback={<RelateMark className="text-primary-mark" />}
      />
    )
  }
  return <Avatar size={size} src={PEOPLE[person].image} alt="" />
}

export function getAuthorName(person: PersonId | "ai") {
  return person === "ai" ? "Relate AI" : PEOPLE[person].name
}
