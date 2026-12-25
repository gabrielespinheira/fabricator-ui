/**
 * Rigs written for one icon each: the common UI set, where a story is worth
 * telling by hand. Parts take outline shapes by number; `bun run
 * motion:parts <name>` lists them. The motion language and the rig format
 * are in packages/icons-core/CONTRIBUTING.md (Animated icons).
 */
import type { RigSpec } from "../spec"
import { actions } from "./actions"
import { arrows } from "./arrows"
import { commerce } from "./commerce"
import { controls } from "./controls"
import { data } from "./data"
import { devices } from "./devices"
import { media } from "./media"
import { objects } from "./objects"
import { people } from "./people"
import { places } from "./places"
import { status } from "./status"
import { weather } from "./weather"

/** Each group, by name: an icon has one hero rig, in one group. */
export const heroGroups: Record<string, Record<string, RigSpec>> = {
  actions,
  arrows,
  status,
  objects,
  controls,
  devices,
  commerce,
  media,
  weather,
  people,
  places,
  data,
}

export const heroes: Record<string, RigSpec> = Object.assign(
  {},
  ...Object.values(heroGroups)
)
